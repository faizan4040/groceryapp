import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import Order from '@/models/order.model'
import User from '@/models/user.models'
import { ReturnRequest } from '@/models/finance.models'

export const dynamic = 'force-dynamic'

/* GET ?status=open|all|requested|approved|picked_up|received|refunded|rejected */
export async function GET(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  const status = req.nextUrl.searchParams.get('status') || 'open'
  const filter: Record<string, unknown> = {}
  if (status === 'open') filter.status = { $in: ['requested', 'approved', 'picked_up', 'received'] }
  else if (status !== 'all') filter.status = status

  const list = await ReturnRequest.find(filter).sort({ createdAt: -1 }).limit(200).lean<
    { _id: mongoose.Types.ObjectId; order: mongoose.Types.ObjectId; userId: string }[]
  >()
  const orders = await Order.find(
    { _id: { $in: list.map((r) => r.order) } },
    'paymentMethod isPaid totalAmount refundedAmount invoiceNo address.fullName address.mobile razorpayPaymentId',
  ).lean<{ _id: mongoose.Types.ObjectId; paymentMethod: string; isPaid: boolean; totalAmount: number; refundedAmount?: number; invoiceNo?: string; razorpayPaymentId?: string; address?: { fullName?: string; mobile?: string } }[]>()
  const users = await User.find({ _id: { $in: list.map((r) => r.userId).filter((id) => mongoose.Types.ObjectId.isValid(id)) } }, 'email').lean<{ _id: unknown; email: string }[]>()
  const oMap = new Map(orders.map((o) => [String(o._id), o]))
  const uMap = new Map(users.map((u) => [String(u._id), u.email]))

  const returns = list.map((r) => {
    const o = oMap.get(String(r.order))
    return {
      ...r,
      orderCode: String(r.order).slice(-6).toUpperCase(),
      customer: o?.address?.fullName || 'Customer',
      mobile: o?.address?.mobile || '',
      email: uMap.get(r.userId) || '',
      paymentMethod: o?.paymentMethod || 'cod',
      orderTotal: o?.totalAmount ?? 0,
      alreadyRefunded: o?.refundedAmount ?? 0,
      invoiceNo: o?.invoiceNo || null,
      canAutoRefund: o?.paymentMethod === 'online' && !!o?.razorpayPaymentId,
    }
  })
  return NextResponse.json({ returns })
}
