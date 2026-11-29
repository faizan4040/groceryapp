import { NextResponse } from 'next/server'
import { evaluateCoupon } from '@/lib/coupons'

/* POST { code, cartTotal } → coupon discount for this cart (used by checkout) */
export async function POST(req: Request) {
  try {
    const { code, cartTotal } = await req.json()
    const r = await evaluateCoupon(code, Math.max(0, Number(cartTotal) || 0))
    if (!r.ok) return NextResponse.json({ message: r.message }, { status: r.status })
    return NextResponse.json({
      valid: true,
      coupon: { code: r.code, discountType: r.discountType, discountValue: r.discountValue, discountAmount: r.discountAmount },
    })
  } catch {
    return NextResponse.json({ message: 'Server error' }, { status: 500 })
  }
}
