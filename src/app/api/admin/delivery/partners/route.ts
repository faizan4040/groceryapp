import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import { DeliveryPartner, Shipment, SHIPMENT_FINAL } from '@/models/delivery.models'
import { encryptJson, randomToken } from '@/lib/couriers/secret'
import { publicPartner, readPartnerForm } from '@/lib/couriers/partnerInput'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  const list = await DeliveryPartner.find({ archived: { $ne: true } }).select('+secretEnc').sort({ isDefault: -1, createdAt: 1 }).lean()
  const open = await Shipment.aggregate([
    { $match: { active: true, status: { $nin: SHIPMENT_FINAL } } },
    { $group: { _id: '$partner', n: { $sum: 1 } } },
  ])
  const openOf = new Map(open.map((o) => [String(o._id), o.n]))
  return NextResponse.json({
    partners: list.map((p) => ({ ...publicPartner(p), openShipments: openOf.get(String(p._id)) ?? 0 })),
  })
}

/* POST { name, type: 'shiprocket'|'manual', ...fields } — add a delivery partner */
export async function POST(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const b = await req.json().catch(() => ({}))
  const type = String(b.type ?? '')
  if (!['shiprocket', 'manual'].includes(type)) return NextResponse.json({ message: 'Choose a partner type' }, { status: 400 })
  const name = String(b.name ?? '').trim().slice(0, 60) || (type === 'shiprocket' ? 'Shiprocket' : '')
  if (!name) return NextResponse.json({ message: 'Give the partner a name' }, { status: 400 })

  const form = readPartnerForm(type, b)
  if ('error' in form) return NextResponse.json({ message: form.error }, { status: 400 })
  if (type === 'shiprocket' && (!form.secret?.email || !form.secret?.password)) {
    return NextResponse.json({ message: 'Enter the Shiprocket API user email and password' }, { status: 400 })
  }

  await connectDB()
  const first = (await DeliveryPartner.countDocuments({ archived: { $ne: true } })) === 0
  const p = await DeliveryPartner.create({
    name,
    type,
    config: form.config,
    secretEnc: form.secret ? encryptJson(form.secret) : undefined,
    webhookToken: randomToken(),
    isDefault: first || b.isDefault === true,
  })
  if (p.isDefault) await DeliveryPartner.updateMany({ _id: { $ne: p._id } }, { isDefault: false })
  const saved = await DeliveryPartner.findById(p._id).select('+secretEnc').lean()
  return NextResponse.json({ message: `${name} added`, partner: publicPartner(saved!) }, { status: 201 })
}
