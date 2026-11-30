import { NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import Order from '@/models/order.model'
import { estimateWeightKg } from '@/lib/shipping'

export const dynamic = 'force-dynamic'

/* GET — orders that are ready to hand to a courier (accepted, paid if online, not shipped yet) */
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  const orders = await Order.find({
    status: { $in: ['pending', 'confirmed', 'packed', 'shipped'] },
    $and: [
      { $or: [{ shipment: null }, { shipment: { $exists: false } }] },
      { $or: [{ paymentMethod: 'cod' }, { isPaid: true }] },
      { $or: [{ assignment: null }, { assignment: { $exists: false } }] }, // not with our own riders
    ],
  })
    .sort({ createdAt: 1 })
    .limit(200)
    .lean<
      {
        _id: mongoose.Types.ObjectId
        items: { name: string; unit: string; variant?: string; quantity: number }[]
        totalAmount: number
        paymentMethod: string
        isPaid: boolean
        status: string
        address: { fullName: string; mobile: string; city?: string; state?: string; pincode?: string; fullAddress: string }
        createdAt: Date
      }[]
    >()

  return NextResponse.json({
    orders: orders.map((o) => ({
      _id: String(o._id),
      code: String(o._id).slice(-6).toUpperCase(),
      status: o.status,
      total: o.totalAmount,
      cod: o.paymentMethod === 'cod' && !o.isPaid,
      items: o.items.map((i) => `${i.name} (${i.variant || i.unit}) × ${i.quantity}`),
      itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
      weightKg: estimateWeightKg(o.items),
      customer: o.address?.fullName,
      mobile: o.address?.mobile,
      city: o.address?.city,
      state: o.address?.state,
      pincode: o.address?.pincode,
      address: o.address?.fullAddress,
      addressOk: /^\d{6}$/.test(String(o.address?.pincode ?? '')) && !!o.address?.city && !!o.address?.state,
      createdAt: o.createdAt,
    })),
  })
}
