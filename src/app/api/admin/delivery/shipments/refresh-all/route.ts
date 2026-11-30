import { NextResponse } from 'next/server'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import { Shipment, SHIPMENT_FINAL } from '@/models/delivery.models'
import { refreshTracking } from '@/lib/shipping'

export const maxDuration = 60

/* POST — pull tracking for every running Shiprocket shipment (backup for missed webhooks) */
export async function POST() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  const list = await Shipment.find({ partnerType: 'shiprocket', active: true, awb: { $exists: true, $ne: null }, status: { $nin: SHIPMENT_FINAL } })
    .sort({ updatedAt: 1 })
    .limit(40)
  let updated = 0
  const failed: string[] = []
  for (const s of list) {
    try {
      if (await refreshTracking(s)) updated++
    } catch (e) {
      failed.push(`${s.awb}: ${(e as Error).message}`)
    }
  }
  return NextResponse.json({
    message: `Checked ${list.length} shipment${list.length === 1 ? '' : 's'} · ${updated} updated${failed.length ? ` · ${failed.length} failed` : ''}`,
    failed,
  })
}
