import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db'
import { deliveryQuote, priceItems } from '@/lib/orderPricing'

/* POST { items: [{ grocery, variant?, quantity }] } → delivery fee for this cart (same rule the order uses) */
export async function POST(req: NextRequest) {
  try {
    await connectDB()
    const body = await req.json().catch(() => ({}))
    const priced = await priceItems(body.items)
    if (!priced.ok) return NextResponse.json({ message: priced.message }, { status: priced.status })
    const q = await deliveryQuote(priced.delivery, priced.subtotal)
    return NextResponse.json({ subtotal: priced.subtotal, deliveryFee: q.fee, freeAbove: q.freeAbove, charged: q.charged })
  } catch (e) {
    console.error('[checkout quote]', e)
    return NextResponse.json({ message: 'Could not work out delivery' }, { status: 500 })
  }
}
