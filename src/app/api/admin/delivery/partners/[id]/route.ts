import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import { DeliveryPartner, Shipment, SHIPMENT_FINAL } from '@/models/delivery.models'
import { encryptJson } from '@/lib/couriers/secret'
import { publicPartner, readPartnerForm } from '@/lib/couriers/partnerInput'

type Ctx = { params: Promise<{ id: string }> }

/* PUT — edit settings, switch on/off, make default. Password is only replaced when a new one is typed. */
export async function PUT(req: NextRequest, { params }: Ctx) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const { id } = await params
  if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ message: 'Invalid partner' }, { status: 400 })
  await connectDB()
  const p = await DeliveryPartner.findById(id).select('+secretEnc +tokenEnc +tokenExpires')
  if (!p || p.archived) return NextResponse.json({ message: 'Partner not found' }, { status: 404 })

  const b = await req.json().catch(() => ({}))
  if (b.name !== undefined) {
    const name = String(b.name).trim().slice(0, 60)
    if (!name) return NextResponse.json({ message: 'Give the partner a name' }, { status: 400 })
    p.name = name
  }
  if (typeof b.active === 'boolean') p.active = b.active
  if (b.config !== undefined) {
    const form = readPartnerForm(p.type, b.config)
    if ('error' in form) return NextResponse.json({ message: form.error }, { status: 400 })
    p.config = form.config
    p.markModified('config')
    if (form.secret) {
      const old = (await import('@/lib/couriers/secret')).decryptJson<{ email?: string; password?: string }>(p.secretEnc) ?? {}
      p.secretEnc = encryptJson({ email: form.secret.email || old.email, password: form.secret.password || old.password })
      p.tokenEnc = undefined // log in again with the new details
      p.tokenExpires = undefined
    }
  }
  if (b.isDefault === true) {
    p.isDefault = true
    p.active = true
    await DeliveryPartner.updateMany({ _id: { $ne: p._id } }, { isDefault: false })
  }
  await p.save()
  return NextResponse.json({ message: 'Saved', partner: publicPartner(p) })
}

/* DELETE — remove from the list (kept in the database so old shipments still show their partner) */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const { id } = await params
  if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ message: 'Invalid partner' }, { status: 400 })
  await connectDB()
  const open = await Shipment.countDocuments({ partner: id, active: true, status: { $nin: SHIPMENT_FINAL } })
  if (open > 0) return NextResponse.json({ message: `${open} shipment${open === 1 ? ' is' : 's are'} still running with this partner — switch it off instead` }, { status: 400 })
  await DeliveryPartner.updateOne({ _id: id }, { archived: true, active: false, isDefault: false, $unset: { secretEnc: 1, tokenEnc: 1 } })
  return NextResponse.json({ message: 'Partner removed' })
}
