import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import Order from '@/models/order.model'
import Grocery from '@/models/grocery.models'

export const dynamic = 'force-dynamic'

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/* GET ?q= — products and orders for the admin header search */
export async function GET(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const q = (req.nextUrl.searchParams.get('q') || '').trim().replace(/^#/, '').slice(0, 60)
  if (q.length < 2) return NextResponse.json({ products: [], orders: [] })
  await connectDB()
  const re = new RegExp(esc(q), 'i')

  const orderOr: Record<string, unknown>[] = [{ 'address.fullName': re }, { 'address.mobile': re }, { invoiceNo: re }, { 'courier.awb': re }]
  if (/^[0-9a-f]{4,24}$/i.test(q)) {
    orderOr.push({ $expr: { $regexMatch: { input: { $toString: '$_id' }, regex: `${esc(q)}$`, options: 'i' } } })
  }

  const [products, orders] = await Promise.all([
    Grocery.find({ $or: [{ name: re }, { category: re }] }, '_id name image category stock').limit(6).lean<
      { _id: mongoose.Types.ObjectId; name: string; image?: string; category?: string; stock?: number }[]
    >(),
    Order.find({ $or: orderOr }, '_id totalAmount status address.fullName createdAt').sort({ createdAt: -1 }).limit(6).lean<
      { _id: mongoose.Types.ObjectId; totalAmount: number; status: string; address?: { fullName?: string }; createdAt: Date }[]
    >(),
  ])

  return NextResponse.json({
    products: products.map((p) => ({ _id: String(p._id), name: p.name, image: p.image, category: p.category, stock: p.stock })),
    orders: orders.map((o) => ({
      _id: String(o._id),
      code: String(o._id).slice(-6).toUpperCase(),
      customer: o.address?.fullName || 'Customer',
      total: o.totalAmount,
      status: o.status,
    })),
  })
}
