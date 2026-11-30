import connectDB from '@/lib/db'
import Coupon from '@/models/coupons.model'

export type CouponResult =
  | { ok: true; code: string; discountType: 'percentage' | 'fixed'; discountValue: number; discountAmount: number }
  | { ok: false; status: number; message: string }

type CouponDoc = {
  code: string
  discountType: 'percentage' | 'fixed'
  discountValue: number
  expiryDate: Date
  usageLimit: number | null
  usedCount: number
  minPurchase: number
  isActive: boolean
}

/** Single source of truth for "is this code valid for this subtotal, and how much does it take off?" */
export async function evaluateCoupon(rawCode: unknown, subtotal: number): Promise<CouponResult> {
  const code = typeof rawCode === 'string' ? rawCode.toUpperCase().trim() : ''
  if (!code) return { ok: false, status: 400, message: 'Coupon code is required' }

  await connectDB()
  const c = await Coupon.findOne({ code }).lean<CouponDoc>()
  if (!c) return { ok: false, status: 404, message: 'Invalid coupon code' }
  if (!c.isActive) return { ok: false, status: 400, message: 'This coupon is no longer active' }
  if (new Date() > new Date(c.expiryDate)) return { ok: false, status: 400, message: 'This coupon has expired' }
  if (c.usageLimit != null && c.usageLimit > 0 && c.usedCount >= c.usageLimit) return { ok: false, status: 400, message: 'Coupon usage limit reached' }
  if (c.minPurchase > 0 && subtotal < c.minPurchase) return { ok: false, status: 400, message: `Minimum purchase of ₹${c.minPurchase} required` }

  const raw = c.discountType === 'percentage' ? (subtotal * c.discountValue) / 100 : c.discountValue
  const discountAmount = Math.round(Math.max(0, Math.min(raw, subtotal)) * 100) / 100
  return { ok: true, code: c.code, discountType: c.discountType, discountValue: c.discountValue, discountAmount }
}

/**
 * Count one use. Done atomically with the limit check so two simultaneous orders
 * can't both take the last remaining use. Returns false if the coupon is no longer usable.
 */
export async function redeemCoupon(code: string): Promise<boolean> {
  await connectDB()
  const res = await Coupon.updateOne(
    {
      code,
      isActive: true,
      expiryDate: { $gte: new Date() },
      // null or 0 = unlimited (older coupons saved an empty limit as 0)
      $or: [{ usageLimit: null }, { usageLimit: { $lte: 0 } }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }],
    },
    { $inc: { usedCount: 1 } },
  )
  return res.modifiedCount === 1
}

/** Codes customers can currently use (active, not expired, not used up) with a short summary. */
export async function getUsableCoupons(): Promise<{ code: string; summary: string }[]> {
  try {
    await connectDB()
    const list = await Coupon.find({ isActive: true, expiryDate: { $gte: new Date() } }).lean<CouponDoc[]>()
    return list
      .filter((c) => c.usageLimit == null || c.usageLimit <= 0 || c.usedCount < c.usageLimit)
      .map((c) => ({
        code: c.code,
        summary: `${c.discountType === 'percentage' ? `${c.discountValue}% off` : `₹${c.discountValue} off`}${c.minPurchase > 0 ? ` · min ₹${c.minPurchase}` : ''}`,
      }))
  } catch (err) {
    console.error('[getUsableCoupons]', err)
    return []
  }
}

export type CouponOffer = { code: string; discountType: 'percentage' | 'fixed'; discountValue: number; minPurchase: number; summary: string }

/** Live coupons with their terms, so the product page can show "you save ₹X with CODE". */
export async function getCouponOffers(): Promise<CouponOffer[]> {
  try {
    await connectDB()
    const list = await Coupon.find({ isActive: true, expiryDate: { $gte: new Date() } }).lean<CouponDoc[]>()
    return list
      .filter((c) => c.usageLimit == null || c.usageLimit <= 0 || c.usedCount < c.usageLimit)
      .map((c) => ({
        code: c.code,
        discountType: c.discountType,
        discountValue: c.discountValue,
        minPurchase: c.minPurchase || 0,
        summary: `${c.discountType === 'percentage' ? `${c.discountValue}% off` : `₹${c.discountValue} off`}${c.minPurchase > 0 ? ` on orders above ₹${c.minPurchase}` : ''}`,
      }))
  } catch (err) {
    console.error('[getCouponOffers]', err)
    return []
  }
}
