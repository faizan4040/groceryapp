import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import { DeliveryPartner } from '@/models/delivery.models'
import { testConnection } from '@/lib/couriers/shiprocket'

/* POST — log in to the courier and list pickup addresses, so the admin knows the setup works */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const { id } = await params
  if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ message: 'Invalid partner' }, { status: 400 })
  await connectDB()
  const p = await DeliveryPartner.findById(id)
  if (!p) return NextResponse.json({ message: 'Partner not found' }, { status: 404 })
  if (p.type !== 'shiprocket') return NextResponse.json({ message: 'Nothing to test — this partner is booked outside the site', ok: true })

  try {
    const pickups = await testConnection(id)
    const want = String((p.config as { pickupLocation?: string })?.pickupLocation ?? '')
    const found = pickups.find((x) => x.name.toLowerCase() === want.toLowerCase())
    const message = !pickups.length
      ? 'Connected, but there is no pickup address in Shiprocket yet — add one under Settings → Pickup Addresses'
      : !want
        ? `Connected. Choose a pickup location: ${pickups.map((x) => x.name).join(', ')}`
        : found
          ? `Connected · pickup “${found.name}” (${found.pincode}) found`
          : `Connected, but pickup “${want}” was not found. Available: ${pickups.map((x) => x.name).join(', ')}`
    const ok = !!found
    p.lastTest = { at: new Date(), ok, message }
    // remember the pickup pincode for rate checks
    if (found?.pincode) p.config = { ...(p.config ?? {}), pickupPincode: found.pincode, pickupLocation: found.name }
    p.markModified('config')
    await p.save()
    return NextResponse.json({ ok, message, pickups })
  } catch (e) {
    const message = (e as Error).message
    p.lastTest = { at: new Date(), ok: false, message }
    await p.save()
    return NextResponse.json({ ok: false, message }, { status: 400 })
  }
}
