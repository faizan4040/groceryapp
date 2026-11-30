import { NextRequest, NextResponse } from "next/server"
import mongoose from "mongoose"
import connectDB from "@/lib/db"
import Grocery, { type IVariant } from "@/models/grocery.models"
import { isAdmin } from "@/lib/requireAdmin"
import { uploadOnCloudinary } from "@/lib/cloudinary"
import { checkImageFile, parseDeliveryCharge, parseVariantRows } from "@/lib/variantInput"

type Ctx = { params: Promise<{ id: string }> }

/**
 * POST multipart — full product edit (admin only).
 *   name, category, description?, tags? (comma separated)
 *   image?                         new main photo (otherwise kept)
 *   variants                       JSON rows: { quantity, unit, sellingPrice, mrp?, stock, image?, video? }
 *                                  image/video = existing URL to keep ("" removes it)
 *   variantImage_<i>, variantVideo_<i>   new files for that row
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    if (!(await isAdmin())) return NextResponse.json({ message: "Unauthorized" }, { status: 403 })
    const { id } = await params
    if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ message: "Invalid product" }, { status: 400 })

    await connectDB()
    const product = await Grocery.findById(id)
    if (!product) return NextResponse.json({ message: "Product not found" }, { status: 404 })

    const form = await req.formData()
    const name = String(form.get("name") ?? "").trim()
    const category = String(form.get("category") ?? "").trim()
    const description = String(form.get("description") ?? "").trim().slice(0, 600)
    const tags = String(form.get("tags") ?? "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8)
    if (!name || !category) return NextResponse.json({ message: "Name and category are required" }, { status: 400 })

    const newMain = form.get("image")
    if (newMain != null && newMain !== "") {
      const err = checkImageFile(newMain, "Main photo")
      if (err) return NextResponse.json({ message: err }, { status: 400 })
    }

    let raw: unknown
    try { raw = JSON.parse(String(form.get("variants") ?? "[]")) } catch { return NextResponse.json({ message: "Invalid pack sizes" }, { status: 400 }) }
    const parsed = parseVariantRows(raw, form)
    if (!parsed.ok) return NextResponse.json({ message: parsed.message }, { status: 400 })
    const delivery = parseDeliveryCharge(form)
    if (!delivery.ok) return NextResponse.json({ message: delivery.message }, { status: 400 })

    /* uploads in parallel */
    const [mainUrl, imageUrls, videoUrls] = await Promise.all([
      newMain instanceof File && newMain.size > 0 ? uploadOnCloudinary(newMain) : Promise.resolve(null),
      Promise.all(parsed.rows.map((r) => (r.imageFile ? uploadOnCloudinary(r.imageFile) : Promise.resolve(null)))),
      Promise.all(parsed.rows.map((r) => (r.videoFile ? uploadOnCloudinary(r.videoFile) : Promise.resolve(null)))),
    ])
    if (newMain instanceof File && newMain.size > 0 && !mainUrl) throw new Error("Main photo upload failed")
    if (parsed.rows.some((r, i) => (r.imageFile && !imageUrls[i]) || (r.videoFile && !videoUrls[i]))) throw new Error("A pack photo or video failed to upload")

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const variants: IVariant[] = parsed.rows.map(({ imageFile, videoFile, ...r }, i) => {
      const image = (imageUrls[i] as string | null) || r.image
      const video = (videoUrls[i] as string | null) || r.video
      return { ...r, ...(image ? { image } : {}), ...(video ? { video } : {}) } as IVariant
    })
    const def = variants[0]
    const main = (mainUrl as string | null) || product.image

    product.name = name
    product.category = category
    product.description = description || undefined
    product.tags = tags.length ? tags : undefined
    product.image = main
    product.images = Array.from(new Set([main, ...variants.map((v) => v.image).filter(Boolean)])) as string[]
    product.variants = variants
    // top-level fields mirror the default (first) pack so cards and older pages stay correct
    product.unit = def.unit as typeof product.unit
    product.price = def.price
    product.originalPrice = def.originalPrice ?? undefined
    product.discount = def.discount ?? 0
    product.stock = variants.reduce((n, v) => n + (v.stock ?? 0), 0)
    if (delivery.value) product.deliveryCharge = delivery.value
    await product.save()

    return NextResponse.json({ message: "Product updated", product })
  } catch (error: unknown) {
    console.error("[edit product]", error)
    return NextResponse.json({ message: error instanceof Error ? error.message : "Could not save the product" }, { status: 500 })
  }
}
