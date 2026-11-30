import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import { DeliveryPartner, Shipment } from '@/models/delivery.models'
import { safeEqual } from '@/lib/couriers/secret'
import { parseWebhook } from '@/lib/couriers/shiprocket'
import { applyShipmentStatus } from '@/lib/shipping'

/*
 * Courier tracking webhook.
 * In Shiprocket: Settings → API → Webhooks → paste the URL and token shown on the admin Delivery page.
 * (The path avoids words like "shiprocket" which Shiprocket does not allow in webhook URLs.)
 * Always answers 200 so the courier doesn't keep retrying a parcel we don't know.
 */
export async function POST(req: NextRequest) {
  try {
    const partnerId = req.nextUrl.searchParams.get('p') || ''
    if (!mongoose.Types.ObjectId.isValid(partnerId)) return NextResponse.json({ ok: false }, { status: 200 })
    await connectDB()
    const partner = await DeliveryPartner.findById(partnerId).lean()
    if (!partner) return NextResponse.json({ ok: false }, { status: 200 })

    const token = req.headers.get('x-api-key') || req.headers.get('x-webhook-token') || req.nextUrl.searchParams.get('t') || ''
    if (!token || !safeEqual(token, partner.webhookToken)) return NextResponse.json({ ok: false, message: 'Bad token' }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const u = parseWebhook(body)
    if (!u.awb) return NextResponse.json({ ok: true })

    const s = await Shipment.findOne({ partner: partner._id, awb: u.awb })
    if (!s) return NextResponse.json({ ok: true })
    if (u.etd) s.etd = u.etd
    if (u.courierName && !s.courierName) s.courierName = u.courierName
    const changed = await applyShipmentStatus(s, u.status, { at: u.at, label: u.statusText || 'Update', location: u.location })
    if (!changed) await s.save()
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[courier webhook]', e)
    return NextResponse.json({ ok: true })
  }
}

// some panels "test" the URL with a GET
export async function GET() {
  return NextResponse.json({ ok: true })
}
