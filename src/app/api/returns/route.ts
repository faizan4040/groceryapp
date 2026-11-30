import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { auth } from '@/auth'
import connectDB from '@/lib/db'
import Order from '@/models/order.model'
import User from '@/models/user.models'
import { ReturnRequest } from '@/models/finance.models'
import { getSettings, r2 } from '@/lib/finance'
import emitEventHandler from '@/lib/emitEventHandler'
import { RETURN_REASONS } from '@/lib/returnReasons'


async function me() {
  const session = await auth()
  if (!session?.user?.email) return null
  await connectDB()
  return User.findOne({ email: session.user.email }, '_id').lean<{ _id: mongoose.Types.ObjectId }>()
}

/* GET — the signed-in customer's return requests (optionally ?orderId=) */
export async function GET(req: NextRequest) {
  const user = await me()
  if (!user) return NextResponse.json({ message: 'Please login' }, { status: 401 })
  const orderId = req.nextUrl.searchParams.get('orderId')
  const filter: Record<string, unknown> = { userId: String(user._id) }
  if (orderId && mongoose.Types.ObjectId.isValid(orderId)) filter.order = orderId
  const [list, settings] = await Promise.all([ReturnRequest.find(filter).sort({ createdAt: -1 }).lean(), getSettings()])
  return NextResponse.json({ returns: list, reasons: RETURN_REASONS, windowDays: settings.returnWindowDays })
}

/* POST { orderId, items: [{ index, quantity }], reason, details? } — ask to return delivered items */
export async function POST(req: NextRequest) {
  try {
    const user = await me()
    if (!user) return NextResponse.json({ message: 'Please login to request a return' }, { status: 401 })

    const b = await req.json().catch(() => ({}))
    const orderId = String(b.orderId ?? '')
    if (!mongoose.Types.ObjectId.isValid(orderId)) return NextResponse.json({ message: 'Invalid order' }, { status: 400 })
    const reason = String(b.reason ?? '').trim()
    if (!RETURN_REASONS.includes(reason)) return NextResponse.json({ message: 'Choose a reason for the return' }, { status: 400 })
    const details = String(b.details ?? '').trim().slice(0, 500)
    if (reason === 'Other' && details.length < 5) return NextResponse.json({ message: 'Tell us a little about the problem' }, { status: 400 })

    const order = await Order.findOne({ _id: orderId, userId: String(user._id) })
    if (!order) return NextResponse.json({ message: 'Order not found' }, { status: 404 })
    if (order.status !== 'delivered') return NextResponse.json({ message: 'Only delivered orders can be returned' }, { status: 400 })

    const s = await getSettings()
    const deliveredAt =
      [...(order.statusHistory ?? [])].reverse().find((h: { status: string }) => h.status === 'delivered')?.at ?? order.updatedAt
    const days = (Date.now() - new Date(deliveredAt).getTime()) / 86_400_000
    if (days > s.returnWindowDays) {
      return NextResponse.json({ message: `Returns are accepted within ${s.returnWindowDays} days of delivery` }, { status: 400 })
    }

    // how much of each line has already been returned (or is being returned)
    const previous = await ReturnRequest.find({ order: order._id, status: { $ne: 'rejected' } }, 'items').lean<{ items: { index: number; quantity: number }[] }[]>()
    const taken = new Map<number, number>()
    previous.forEach((r) => r.items.forEach((i) => taken.set(i.index, (taken.get(i.index) ?? 0) + i.quantity)))

    if (!Array.isArray(b.items) || b.items.length === 0) return NextResponse.json({ message: 'Choose at least one item to return' }, { status: 400 })
    const items = []
    for (const raw of b.items as { index?: unknown; quantity?: unknown }[]) {
      const index = Number(raw.index)
      const qty = Math.floor(Number(raw.quantity))
      const line = order.items[index]
      if (!line || !Number.isInteger(index)) return NextResponse.json({ message: 'Invalid item' }, { status: 400 })
      if (!(qty >= 1)) continue
      const left = line.quantity - (taken.get(index) ?? 0)
      if (qty > left) {
        return NextResponse.json({ message: left > 0 ? `You can return at most ${left} of ${line.name}` : `${line.name} is already being returned` }, { status: 400 })
      }
      items.push({ index, grocery: String(line.grocery), name: line.name, variant: line.variant || '', unit: line.unit, price: line.price, quantity: qty, image: line.image })
    }
    if (items.length === 0) return NextResponse.json({ message: 'Choose at least one item to return' }, { status: 400 })

    // refund = item price minus its share of any coupon discount (delivery is not refunded)
    const itemsTotal = order.subtotal ?? order.items.reduce((n: number, i: { price: number; quantity: number }) => n + i.price * i.quantity, 0)
    const share = itemsTotal > 0 ? 1 - (order.discount ?? 0) / itemsTotal : 1
    const value = items.reduce((n, i) => n + i.price * i.quantity, 0)
    const left = r2(order.totalAmount - (order.refundedAmount ?? 0))
    const refundAmount = Math.min(r2(value * share), left)

    const rr = await ReturnRequest.create({
      order: order._id,
      userId: String(user._id),
      items,
      reason,
      details,
      status: 'requested',
      refundAmount,
      history: [{ status: 'requested', at: new Date(), note: reason }],
    })
    order.returnStatus = 'requested'
    await order.save()

    await emitEventHandler(
      'return-request',
      { returnId: String(rr._id), orderId: String(order._id), code: String(order._id).slice(-6).toUpperCase(), amount: refundAmount },
      'admins',
    )

    return NextResponse.json({ message: 'Return requested — we’ll review it shortly', returnRequest: rr }, { status: 201 })
  } catch (e) {
    console.error('[return request]', e)
    return NextResponse.json({ message: 'Could not submit the return. Please try again.' }, { status: 500 })
  }
}
