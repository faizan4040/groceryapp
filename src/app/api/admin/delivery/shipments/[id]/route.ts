import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import { auth } from '@/auth'
import { isAdmin } from '@/lib/requireAdmin'
import { Shipment, SHIPMENT_LABEL, SHIPMENT_STATUSES, type ShipmentStatus } from '@/models/delivery.models'
import { applyShipmentStatus, cancelShipment, refreshTracking, ShipError } from '@/lib/shipping'
import * as sr from '@/lib/couriers/shiprocket'

type Ctx = { params: Promise<{ id: string }> }

/*
 * PATCH { action }
 *   refresh                         pull the latest tracking from the courier
 *   label                           shipping label PDF (Shiprocket)
 *   awb { courierId? }              assign an AWB if booking stopped half-way
 *   pickup                          ask the courier to collect
 *   cancel                          cancel before pickup
 *   status { status, note? }        manual partners: update the status yourself
 *   details { awb?, trackingUrl?, courierName? }   manual partners: fix tracking info
 */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const { id } = await params
  if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ message: 'Invalid shipment' }, { status: 400 })
  await connectDB()
  const s = await Shipment.findById(id)
  if (!s) return NextResponse.json({ message: 'Shipment not found' }, { status: 404 })
  const b = await req.json().catch(() => ({}))
  const partnerId = String(s.partner)
  const isSr = s.partnerType === 'shiprocket'

  try {
    switch (String(b.action)) {
      case 'refresh': {
        if (!isSr) return NextResponse.json({ message: 'This partner has no live tracking — update the status yourself' }, { status: 400 })
        if (!s.awb) return NextResponse.json({ message: 'No AWB yet — assign one first' }, { status: 400 })
        const changed = await refreshTracking(s)
        return NextResponse.json({ message: changed ? `Updated: ${SHIPMENT_LABEL[s.status]}` : 'No new updates', shipment: s })
      }
      case 'label': {
        if (!isSr || !s.externalShipmentId) return NextResponse.json({ message: 'Labels are only available for Shiprocket shipments' }, { status: 400 })
        if (!s.awb) return NextResponse.json({ message: 'Assign an AWB first' }, { status: 400 })
        s.labelUrl = await sr.label(partnerId, s.externalShipmentId)
        await s.save()
        return NextResponse.json({ message: 'Label ready', url: s.labelUrl })
      }
      case 'awb': {
        if (!isSr || !s.externalShipmentId) return NextResponse.json({ message: 'Not a Shiprocket shipment' }, { status: 400 })
        if (s.awb) return NextResponse.json({ message: `AWB already assigned: ${s.awb}` }, { status: 400 })
        const r = await sr.assignAwb(partnerId, s.externalShipmentId, Number(b.courierId) || s.courierId)
        s.awb = r.awb
        s.courierName = r.courierName ?? s.courierName
        s.courierId = r.courierId ?? s.courierId
        s.trackingUrl = `https://shiprocket.co/tracking/${r.awb}`
        s.lastError = undefined
        await s.save()
        await applyShipmentStatus(s, 'awb_assigned', { label: `AWB ${r.awb}${r.courierName ? ` · ${r.courierName}` : ''}` })
        return NextResponse.json({ message: `AWB ${r.awb} assigned`, shipment: s })
      }
      case 'pickup': {
        if (!isSr || !s.externalShipmentId) return NextResponse.json({ message: 'Not a Shiprocket shipment' }, { status: 400 })
        if (!s.awb) return NextResponse.json({ message: 'Assign an AWB first' }, { status: 400 })
        const r = await sr.schedulePickup(partnerId, s.externalShipmentId)
        s.pickupDate = r.pickupDate ?? s.pickupDate
        await s.save()
        await applyShipmentStatus(s, 'pickup_scheduled', { label: `Pickup requested${r.pickupDate ? ` for ${r.pickupDate}` : ''}` })
        return NextResponse.json({ message: 'Pickup requested', shipment: s })
      }
      case 'cancel': {
        const session = await auth()
        await cancelShipment(s, session?.user?.email ?? undefined)
        return NextResponse.json({ message: 'Shipment cancelled — the order is back in “Ready to ship”', shipment: s })
      }
      case 'status': {
        if (isSr) return NextResponse.json({ message: 'Shiprocket updates itself — use Refresh' }, { status: 400 })
        const status = String(b.status) as ShipmentStatus
        if (!SHIPMENT_STATUSES.includes(status) || status === 'cancelled') return NextResponse.json({ message: 'Choose a valid status' }, { status: 400 })
        const note = String(b.note ?? '').trim().slice(0, 120)
        await applyShipmentStatus(s, status, { label: SHIPMENT_LABEL[status] + (note ? ` · ${note}` : '') })
        return NextResponse.json({ message: `Marked ${SHIPMENT_LABEL[status].toLowerCase()}`, shipment: s })
      }
      case 'details': {
        if (isSr) return NextResponse.json({ message: 'Shiprocket details come from Shiprocket' }, { status: 400 })
        if (b.awb !== undefined) s.awb = String(b.awb).trim().slice(0, 40) || undefined
        if (b.courierName !== undefined) s.courierName = String(b.courierName).trim().slice(0, 60) || s.courierName
        if (b.trackingUrl !== undefined) {
          const u = String(b.trackingUrl).trim()
          if (u && !/^https?:\/\//i.test(u)) return NextResponse.json({ message: 'Tracking link must start with http(s)://' }, { status: 400 })
          s.trackingUrl = u || undefined
        }
        await s.save()
        await applyShipmentStatus(s, null) // refresh the order's courier summary
        return NextResponse.json({ message: 'Saved', shipment: s })
      }
    }
    return NextResponse.json({ message: 'Unknown action' }, { status: 400 })
  } catch (e) {
    const msg = e instanceof ShipError || e instanceof sr.CourierError ? e.message : 'Courier request failed'
    if (!(e instanceof ShipError || e instanceof sr.CourierError)) console.error('[shipment action]', e)
    s.lastError = msg
    await s.save().catch(() => {})
    return NextResponse.json({ message: msg }, { status: 400 })
  }
}
