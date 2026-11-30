import { UNITS, type IVariant } from '@/models/grocery.models'
import { safeImage } from '@/lib/safeUrl'

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024
export const MAX_VARIANTS = 20

const round2 = (n: number) => Math.round(n * 100) / 100
const fmtQty = (n: number) => (Number.isInteger(n) ? String(n) : String(round2(n)))

export type VariantDraft = Omit<IVariant, 'image' | 'video'> & {
  image?: string // kept existing URL
  video?: string
  imageFile?: File
  videoFile?: File
}

export function checkImageFile(file: unknown, label: string): string | null {
  if (!(file instanceof File) || file.size === 0) return `${label} is required`
  if (!file.type.startsWith('image/')) return `${label} must be an image`
  if (file.size > MAX_IMAGE_BYTES) return `${label} must be under 10 MB`
  return null
}

/**
 * Validate variant rows sent from an admin form.
 * Row: { quantity, unit, sellingPrice, mrp?, stock, image?, video? } — image/video are existing URLs to keep.
 * Files: variantImage_<i>, variantVideo_<i> replace them.
 */
export function parseVariantRows(raw: unknown, form: FormData): { ok: true; rows: VariantDraft[] } | { ok: false; message: string } {
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, message: 'Add at least one pack size' }
  if (raw.length > MAX_VARIANTS) return { ok: false, message: `A product can have at most ${MAX_VARIANTS} pack sizes` }

  const seen = new Set<string>()
  const rows: VariantDraft[] = []

  for (let i = 0; i < raw.length; i++) {
    const v = (raw[i] ?? {}) as Record<string, unknown>
    const row = `Pack ${i + 1}`
    const quantity = Number(v.quantity)
    const unit = String(v.unit ?? '')
    const price = Number(v.sellingPrice)
    const mrp = v.mrp === '' || v.mrp == null ? undefined : Number(v.mrp)
    const stock = Number(v.stock)

    if (!Number.isFinite(quantity) || quantity <= 0) return { ok: false, message: `${row}: enter a size greater than 0` }
    if (!(UNITS as readonly string[]).includes(unit)) return { ok: false, message: `${row}: choose a unit` }
    if (!Number.isFinite(price) || price <= 0) return { ok: false, message: `${row}: enter a selling price greater than 0` }
    if (mrp !== undefined && (!Number.isFinite(mrp) || mrp <= 0)) return { ok: false, message: `${row}: MRP must be greater than 0` }
    if (mrp !== undefined && mrp < price) return { ok: false, message: `${row}: MRP can't be lower than the selling price` }
    if (!Number.isInteger(stock) || stock < 0) return { ok: false, message: `${row}: stock must be a whole number (0 or more)` }

    const label = `${fmtQty(quantity)} ${unit}`
    if (seen.has(label)) return { ok: false, message: `${row}: "${label}" is listed twice` }
    seen.add(label)

    const imageFile = form.get(`variantImage_${i}`)
    if (imageFile != null && imageFile !== '') {
      const err = checkImageFile(imageFile, `${row} photo`)
      if (err) return { ok: false, message: err }
    }
    const videoFile = form.get(`variantVideo_${i}`)
    if (videoFile != null && videoFile !== '') {
      if (!(videoFile instanceof File) || !videoFile.type.startsWith('video/')) return { ok: false, message: `${row} video must be a video file` }
      if (videoFile.size > MAX_VIDEO_BYTES) return { ok: false, message: `${row} video must be under 50 MB` }
    }

    rows.push({
      label,
      quantity,
      unit,
      price: round2(price),
      originalPrice: mrp && mrp > price ? round2(mrp) : undefined,
      discount: mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0,
      stock,
      image: safeImage(v.image) || undefined,
      video: safeImage(v.video) || undefined,
      imageFile: imageFile instanceof File && imageFile.size > 0 ? imageFile : undefined,
      videoFile: videoFile instanceof File && videoFile.size > 0 ? videoFile : undefined,
    })
  }
  return { ok: true, rows }
}

/**
 * Delivery charge option from the product form: field `deliveryCharge` = JSON { enabled, fee }.
 * fee empty/null = use the default fee from Finance → Settings.
 */
export function parseDeliveryCharge(form: FormData): { ok: true; value: { enabled: boolean; fee: number | null } | undefined } | { ok: false; message: string } {
  const raw = form.get("deliveryCharge")
  if (raw == null || raw === "") return { ok: true, value: undefined }
  let v: { enabled?: unknown; fee?: unknown }
  try { v = JSON.parse(String(raw)) } catch { return { ok: false, message: "Invalid delivery charge" } }
  const enabled = v?.enabled !== false
  if (v?.fee === "" || v?.fee == null) return { ok: true, value: { enabled, fee: null } }
  const fee = Number(v.fee)
  if (!Number.isFinite(fee) || fee < 0 || fee > 1000) return { ok: false, message: "Delivery charge must be between ₹0 and ₹1000" }
  return { ok: true, value: { enabled, fee: Math.round(fee * 100) / 100 } }
}
