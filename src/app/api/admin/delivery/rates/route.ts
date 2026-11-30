import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import Order from '@/models/order.model'
import { DeliveryPartner } from '@/models/delivery.models'
import { rates } from '@/lib/couriers/shiprocket'
import { estimateWeightKg } from '@/lib/shipping'

/* POST { orderId, partnerId, weightKg? } — couriers that can deliver this order, with price and days */
export async function POST(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const b = await req.json().catch(() => ({}))
  if (!mongoose.Types.ObjectId.isValid(String(b.orderId)) || !mongoose.Types.ObjectId.isValid(String(b.partnerId))) {
    return NextResponse.json({ message: 'Invalid order or partner' }, { status: 400 })
  }
  await connectDB()
  const [order, p] = await Promise.all([Order.findById(b.orderId).lean<{ items: { unit: string; variant?: string; quantity: number }[]; address?: { pincode?: string }; paymentMethod: string; isPaid: boolean; totalAmount: number }>(), DeliveryPartner.findById(b.partnerId).lean()])
  if (!order || !p) return NextResponse.json({ message: 'Order or partner not found' }, { status: 404 })
  if (p.type !== 'shiprocket') return NextResponse.json({ rates: [] })

  const cfg = (p.config ?? {}) as { pickupPincode?: string; defaultWeightKg?: number; courierChoice?: string }
  if (!cfg.pickupPincode) return NextResponse.json({ message: `Run “Test connection” for ${p.name} first so we know the pickup pincode` }, { status: 400 })
  const to = String(order.address?.pincode ?? '')
  if (!/^\d{6}$/.test(to)) return NextResponse.json({ message: 'This order has no valid delivery pincode' }, { status: 400 })

  try {
    const weightKg = Number(b.weightKg) > 0 ? Number(b.weightKg) : estimateWeightKg(order.items, Number(cfg.defaultWeightKg) || 0.5)
    const list = await rates(String(p._id), { from: cfg.pickupPincode, to, weightKg, cod: order.paymentMethod === 'cod' && !order.isPaid, value: order.totalAmount })
    // the partner's preference decides which one is pre-selected
    let pick = list.find((r) => r.recommended) ?? list[0]
    if (cfg.courierChoice === 'cheapest') pick = list[0]
    if (cfg.courierChoice === 'fastest') pick = [...list].sort((a, z) => (a.days ?? 99) - (z.days ?? 99))[0]
    return NextResponse.json({ rates: list, suggested: pick?.courierId ?? null, weightKg })
  } catch (e) {
    return NextResponse.json({ message: (e as Error).message }, { status: 400 })
  }
}
