import { NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { auth } from '@/auth'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import Order from '@/models/order.model'
import User from '@/models/user.models'
import Grocery from '@/models/grocery.models'
import { ReturnRequest } from '@/models/finance.models'
import { Shipment, SHIPMENT_LABEL, type ShipmentStatus } from '@/models/delivery.models'

export const dynamic = 'force-dynamic'

type AdminNotification = {
  id: string
  kind: 'order' | 'return' | 'stock' | 'delivery'
  msg: string
  time: string
  tone: 'brand' | 'amber' | 'red' | 'green'
  href: string
}

// orders the admin still has to accept (cash orders, or online orders that are paid)
const waitingFilter = { status: 'pending', $or: [{ paymentMethod: 'cod' }, { isPaid: true }] }

/*
 * GET — everything that needs the admin's attention + when they last opened the bell.
 * Also returns the orders still waiting to be accepted (drives the ringing).
 */
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  const session = await auth()
  const since = new Date(Date.now() - 14 * 86_400_000)

  const [me, waiting, recentOrders, returns, lowStock, problems] = await Promise.all([
    User.findOne({ email: session?.user?.email }, 'notificationsSeenAt').lean<{ notificationsSeenAt?: Date | null }>(),
    Order.find(waitingFilter, '_id totalAmount paymentMethod address.fullName createdAt').sort({ createdAt: 1 }).limit(50).lean<
      { _id: mongoose.Types.ObjectId; totalAmount: number; paymentMethod: string; address?: { fullName?: string }; createdAt: Date }[]
    >(),
    Order.find({ createdAt: { $gte: since }, $or: [{ paymentMethod: 'cod' }, { isPaid: true }] }, '_id totalAmount paymentMethod createdAt status')
      .sort({ createdAt: -1 })
      .limit(15)
      .lean<{ _id: mongoose.Types.ObjectId; totalAmount: number; paymentMethod: string; createdAt: Date; status: string }[]>(),
    ReturnRequest.find({ status: 'requested' }, '_id order refundAmount createdAt').sort({ createdAt: -1 }).limit(10).lean(),
    Grocery.find({ stock: { $lte: 5 } }, '_id name stock updatedAt').sort({ stock: 1 }).limit(10).lean<{ _id: unknown; name: string; stock: number; updatedAt?: Date }[]>(),
    Shipment.find({ status: { $in: ['failed_attempt', 'rto', 'lost'] }, updatedAt: { $gte: since } }, '_id order status awb updatedAt').sort({ updatedAt: -1 }).limit(10).lean(),
  ])

  const items: AdminNotification[] = []
  for (const o of recentOrders) {
    const code = String(o._id).slice(-6).toUpperCase()
    items.push({
      id: `o-${o._id}`,
      kind: 'order',
      msg: `${o.status === 'pending' ? 'New order' : 'Order'} #${code} — ₹${Math.round(o.totalAmount).toLocaleString('en-IN')} · ${o.paymentMethod === 'cod' ? 'COD' : 'paid online'}${o.status === 'pending' ? ' · waiting for you' : ''}`,
      time: new Date(o.createdAt).toISOString(),
      tone: o.status === 'pending' ? 'brand' : 'green',
      href: `/admin/manage-orders?q=${code}`,
    })
  }
  for (const r of returns) {
    items.push({
      id: `r-${r._id}`,
      kind: 'return',
      msg: `Return requested on order #${String(r.order).slice(-6).toUpperCase()} — ₹${Math.round(r.refundAmount).toLocaleString('en-IN')}`,
      time: new Date(r.createdAt).toISOString(),
      tone: 'amber',
      href: '/admin/payments?tab=returns',
    })
  }
  for (const g of lowStock) {
    items.push({
      id: `s-${g._id}-${g.stock}`, // a new stock level is a new notification
      kind: 'stock',
      msg: g.stock <= 0 ? `Out of stock: ${g.name}` : `Low stock: ${g.name} — ${g.stock} left`,
      time: new Date(g.updatedAt ?? Date.now()).toISOString(),
      tone: g.stock <= 0 ? 'red' : 'amber',
      href: '/admin/manage-orders/stock-orders',
    })
  }
  for (const s of problems) {
    items.push({
      id: `d-${s._id}-${s.status}`,
      kind: 'delivery',
      msg: `${SHIPMENT_LABEL[s.status as ShipmentStatus]}: order #${String(s.order).slice(-6).toUpperCase()}${s.awb ? ` (AWB ${s.awb})` : ''}`,
      time: new Date(s.updatedAt).toISOString(),
      tone: 'red',
      href: '/admin/delivery/tracking?view=issues',
    })
  }
  items.sort((a, b) => b.time.localeCompare(a.time))

  return NextResponse.json({
    items: items.slice(0, 30),
    seenAt: me?.notificationsSeenAt ? new Date(me.notificationsSeenAt).toISOString() : null,
    waiting: waiting.map((o) => ({
      orderId: String(o._id),
      code: String(o._id).slice(-6).toUpperCase(),
      total: o.totalAmount,
      payment: o.paymentMethod === 'online' ? 'online' : 'cod',
      customer: String(o.address?.fullName || '').split(' ')[0],
      createdAt: new Date(o.createdAt).toISOString(),
    })),
  })
}

/* PATCH — the admin opened the bell: everything up to now is read (saved per admin, survives reloads) */
export async function PATCH() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  const session = await auth()
  const now = new Date()
  await User.updateOne({ email: session?.user?.email }, { notificationsSeenAt: now })
  return NextResponse.json({ seenAt: now.toISOString() })
}
