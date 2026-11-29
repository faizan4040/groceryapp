import { auth } from "@/auth"
import connectDB from "@/lib/db"
import { NextRequest, NextResponse } from "next/server"
import Category from "@/models/category.model"
import { safeImage } from "@/lib/safeUrl"

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> } 
) {
  try {
    await connectDB()

    const session = await auth()
    if (session?.user?.role !== "admin") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 403 })
    }

    const { id } = await params  // ← await it

    if (!id) {
      return NextResponse.json({ message: "ID required" }, { status: 400 })
    }

    const deleted = await Category.findByIdAndDelete(id)

    if (!deleted) {
      return NextResponse.json({ message: "Category not found" }, { status: 404 })
    }

    return NextResponse.json({ message: "Deleted" }, { status: 200 })
  } catch (error) {
    return NextResponse.json({ message: "Server Error" }, { status: 500 })
  }
}

/* PATCH — update a category's name, icon image or order (admin only) */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB()
    const session = await auth()
    if (session?.user?.role !== "admin") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 403 })
    }
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const update: Record<string, unknown> = {}
    if (typeof body.name === "string" && body.name.trim()) update.name = body.name.trim()
    if ("image" in body) update.image = safeImage(body.image)
    if (Number.isFinite(Number(body.order))) update.order = Number(body.order)

    const category = await Category.findByIdAndUpdate(id, update, { new: true }).select("name _id image order")
    if (!category) return NextResponse.json({ message: "Category not found" }, { status: 404 })
    return NextResponse.json({ category }, { status: 200 })
  } catch (error: unknown) {
    const dup = (error as { code?: number })?.code === 11000
    return NextResponse.json({ message: dup ? "A category with that name already exists" : "Server Error" }, { status: dup ? 409 : 500 })
  }
}
