import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import Order from '@/models/order.model'
import User from '@/models/user.models'
import { isAdmin } from '@/lib/requireAdmin'
import { r2 } from '@/lib/finance'

export const dynamic = 'force-dynamic'

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/*
 * GET — every order as a payment row.
 *   ?filter=all|paid|pending|online|cod|refunded|cancelled   ?q=search   ?page=1
 */
export async function GET(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  try {
    await connectDB()
    const sp = req.nextUrl.searchParams
    const filter = sp.get('filter') || 'all'
    const q = (sp.get('q') || '').trim().slice(0, 60)
    const page = Math.max(1, Number(sp.get('page')) || 1)
    const limit = 30

    const query: Record<string, unknown> = {}
    if (filter === 'paid') Object.assign(query, { isPaid: true, status: { $ne: 'cancelled' } })
    if (filter === 'pending') Object.assign(query, { isPaid: false, status: { $ne: 'cancelled' } })
    if (filter === 'online') query.paymentMethod = 'online'
    if (filter === 'cod') query.paymentMethod = 'cod'
    if (filter === 'refunded') query.refundedAmount = { $gt: 0 }
    if (filter === 'cancelled') query.status = 'cancelled'

    if (q) {
      const re = new RegExp(escapeRe(q), 'i')
      const or: Record<string, unknown>[] = [
        { 'address.fullName': re },
        { 'address.mobile': re },
        { invoiceNo: re },
        { razorpayPaymentId: re },
      ]
      if (mongoose.Types.ObjectId.isValid(q)) or.push({ _id: q })
      // short order code (#A1B2C3) = last 6 characters of the id
      if (/^#?[0-9a-f]{4,24}$/i.test(q)) {
        or.push({ $expr: { $regexMatch: { input: { $toString: '$_id' }, regex: `${escapeRe(q.replace('#', ''))}$`, options: 'i' } } })
      }
      query.$or = or
    }

    const [rows, total] = await Promise.all([
      Order.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<
          {
            _id: mongoose.Types.ObjectId
            userId: string
            items: { name: string; price: number; quantity: number; unit: string; image?: string }[]
            totalAmount: number
            subtotal?: number
            deliveryFee?: number
            discount?: number
            couponCode?: string
            paymentMethod: 'cod' | 'online'
            isPaid: boolean
            paidAt?: Date
            status: string
            invoiceNo?: string
            refundedAmount?: number
            refundStatus?: string
            returnStatus?: string | null
            razorpayPaymentId?: string
            razorpayOrderId?: string
            address?: { fullName?: string; mobile?: string; fullAddress?: string; city?: string; state?: string; pincode?: string }
            createdAt: Date
          }[]
        >(),
      Order.countDocuments(query),
    ])

    // emails in one query (not one per order)
    const ids = [...new Set(rows.map((r) => r.userId).filter((id) => mongoose.Types.ObjectId.isValid(String(id))))]
    const users = await User.find({ _id: { $in: ids } }, 'email').lean<{ _id: unknown; email: string }[]>()
    const emailOf = new Map(users.map((u) => [String(u._id), u.email]))

    const transactions = rows.map((o) => {
      const items = r2(o.subtotal ?? o.items.reduce((n, i) => n + i.price * i.quantity, 0))
      const payment =
        o.status === 'cancelled'
          ? o.isPaid
            ? 'refunded'
            : 'cancelled'
          : (o.refundedAmount ?? 0) > 0
            ? o.refundStatus === 'full'
              ? 'refunded'
              : 'partially refunded'
            : o.isPaid
              ? 'paid'
              : o.paymentMethod === 'cod'
                ? 'cod pending'
                : 'awaiting payment'
      return {
        _id: String(o._id),
        code: String(o._id).slice(-6).toUpperCase(),
        invoiceNo: o.invoiceNo || null,
        customer: o.address?.fullName || 'Customer',
        mobile: o.address?.mobile || '',
        email: emailOf.get(String(o.userId)) || '',
        address: [o.address?.fullAddress, o.address?.city, o.address?.state, o.address?.pincode].filter(Boolean).join(', '),
        items: o.items,
        itemsTotal: items,
        discount: r2(o.discount ?? 0),
        couponCode: o.couponCode || null,
        deliveryFee: o.deliveryFee != null ? r2(o.deliveryFee) : Math.max(0, r2(o.totalAmount - items + (o.discount ?? 0))),
        total: r2(o.totalAmount),
        method: o.paymentMethod,
        isPaid: o.isPaid,
        paidAt: o.paidAt || null,
        orderStatus: o.status,
        payment,
        refunded: r2(o.refundedAmount ?? 0),
        returnStatus: o.returnStatus || null,
        txnId: o.razorpayPaymentId || null,
        createdAt: o.createdAt,
      }
    })

    return NextResponse.json({ transactions, total, page, pages: Math.max(1, Math.ceil(total / limit)) })
  } catch (e) {
    console.error('[finance transactions]', e)
    return NextResponse.json({ message: 'Could not load transactions' }, { status: 500 })
  }
}
