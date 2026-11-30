import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import { auth } from '@/auth'
import { isAdmin } from '@/lib/requireAdmin'
import Order from '@/models/order.model'
import { Shipment, SHIPMENT_FINAL } from '@/models/delivery.models'
import { createShipment, ShipError } from '@/lib/shipping'

export const dynamic = 'force-dynamic'

/* GET ?view=active|issues|delivered|all */
export async function GET(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  const view = req.nextUrl.searchParams.get('view') || 'active'
  const q: Record<string, unknown> = {}
  if (view === 'active') Object.assign(q, { active: true, status: { $nin: SHIPMENT_FINAL } })
  if (view === 'issues') q.status = { $in: ['failed_attempt', 'rto', 'lost'] }
  if (view === 'delivered') q.status = { $in: ['delivered', 'rto_delivered'] }
  const list = await Shipment.find(q).sort({ updatedAt: -1 }).limit(200).lean()
  const orders = await Order.find({ _id: { $in: list.map((s) => s.order) } }, 'address.fullName address.mobile address.city address.pincode totalAmount paymentMethod isPaid status').lean<
    { _id: mongoose.Types.ObjectId; address?: { fullName?: string; mobile?: string; city?: string; pincode?: string }; totalAmount: number; paymentMethod: string; isPaid: boolean; status: string }[]
  >()
  const byId = new Map(orders.map((o) => [String(o._id), o]))
  return NextResponse.json({
    shipments: list.map((s) => {
      const o = byId.get(String(s.order))
      return {
        ...s,
        _id: String(s._id),
        order: String(s.order),
        orderCode: String(s.order).slice(-6).toUpperCase(),
        customer: o?.address?.fullName ?? '',
        mobile: o?.address?.mobile ?? '',
        city: o?.address?.city ?? '',
        pincode: o?.address?.pincode ?? '',
        orderStatus: o?.status ?? '',
        total: o?.totalAmount ?? 0,
      }
    }),
  })
}

/* POST { orderId, partnerId, courierId?, pkg?, schedulePickup?, manual? } — hand an order to a courier */
export async function POST(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const b = await req.json().catch(() => ({}))
  try {
    const session = await auth()
    const { shipment, warnings } = await createShipment({
      orderId: String(b.orderId ?? ''),
      partnerId: String(b.partnerId ?? ''),
      courierId: Number(b.courierId) || undefined,
      pkg: b.pkg,
      schedulePickup: b.schedulePickup,
      manual: b.manual,
      by: session?.user?.email ?? undefined,
    })
    return NextResponse.json(
      {
        message: warnings.length
          ? `Booked with ${shipment.partnerName}, but: ${warnings.join(' · ')}`
          : `Shipped with ${shipment.courierName || shipment.partnerName}${shipment.awb ? ` · AWB ${shipment.awb}` : ''}`,
        warnings,
        shipment,
      },
      { status: 201 },
    )
  } catch (e) {
    const msg = e instanceof ShipError ? e.message : 'Could not create the shipment'
    if (!(e instanceof ShipError)) console.error('[create shipment]', e)
    return NextResponse.json({ message: msg }, { status: 400 })
  }
}
