import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import Order from '@/models/order.model'
import User from '@/models/user.models'
import {
  DeliveryPartner,
  Shipment,
  SHIPMENT_FINAL,
  SHIPMENT_LABEL,
  type IShipment,
  type IShipmentEvent,
  type ShipmentStatus,
} from '@/models/delivery.models'
import { canMove, type OrderStatus } from '@/lib/orderStatus'
import { afterOrderUpdate } from '@/lib/finance'
import emitEventHandler from '@/lib/emitEventHandler'
import * as sr from '@/lib/couriers/shiprocket'

export class ShipError extends Error {}

/* ───────────────────────── package size ───────────────────────── */

const UNIT_KG: Record<string, number> = { g: 0.001, gm: 0.001, kg: 1, ml: 0.001, l: 1, ltr: 1, liter: 1, litre: 1 }

/** Weight from pack labels like "200 g" / "1 kg", plus a little for the box. Falls back to the partner default. */
export function estimateWeightKg(items: { unit?: string; variant?: string; quantity: number }[], fallback = 0.5) {
  let kg = 0
  for (const it of items) {
    const m = /([\d.]+)\s*([a-zA-Z]+)/.exec(it.variant || it.unit || '')
    const per = m ? Number(m[1]) * (UNIT_KG[m[2].toLowerCase()] ?? 0) : 0
    kg += per * it.quantity
  }
  if (kg <= 0) return fallback
  return Math.max(0.1, Math.round((kg * 1.1 + 0.05) * 100) / 100)
}

/* ───────────────────────── order ↔ shipment sync ───────────────────────── */

/** Where the order should be for a given courier state (null = leave it). */
const ORDER_FOR: Partial<Record<ShipmentStatus, OrderStatus>> = {
  booked: 'packed',
  awb_assigned: 'packed',
  pickup_scheduled: 'packed',
  picked_up: 'out for delivery',
  in_transit: 'out for delivery',
  out_for_delivery: 'out for delivery',
  failed_attempt: 'out for delivery',
  delivered: 'delivered',
}

async function syncOrder(shipment: IShipment) {
  const order = await Order.findById(shipment.order)
  if (!order) return
  const prevStatus = order.status as string
  order.courier = {
    partner: shipment.partnerName,
    courierName: shipment.courierName,
    awb: shipment.awb,
    trackingUrl: shipment.trackingUrl,
    status: shipment.status,
  }
  order.shipment = shipment._id

  // walk forward one step at a time (pending → confirmed → packed → …) so the timeline stays complete
  const target = ORDER_FOR[shipment.status]
  if (target && order.status !== 'cancelled') {
    const path: OrderStatus[] = ['confirmed', 'packed', 'out for delivery', 'delivered']
    for (const step of path) {
      if (canMove(order.status, step) && path.indexOf(step) <= path.indexOf(target)) {
        order.status = step
        order.statusHistory = [...(order.statusHistory ?? []), { status: step, at: new Date(), note: `${shipment.courierName || shipment.partnerName}${shipment.awb ? ` · AWB ${shipment.awb}` : ''}` }]
      }
    }
    if (order.status === 'delivered' && order.paymentMethod === 'cod' && !order.isPaid) {
      order.isPaid = true // courier collected the cash
      order.paidAt = new Date()
    }
  }
  await order.save()
  if (order.status !== prevStatus) await afterOrderUpdate(order, prevStatus) // COD → wallet on delivery

  const update = {
    orderId: String(order._id),
    status: order.status,
    courierStatus: shipment.status,
    courierLabel: SHIPMENT_LABEL[shipment.status],
    at: new Date().toISOString(),
  }
  await emitEventHandler('order-status-update', update, String(order.userId))
  await emitEventHandler('order-status-update', update, 'admins')
}

/** Record a courier status change (from the API, a webhook or the admin) and move the order along. */
export async function applyShipmentStatus(
  shipment: InstanceType<typeof Shipment>,
  status: ShipmentStatus | null,
  event?: Partial<IShipmentEvent> & { label?: string },
) {
  let changed = false
  if (event?.label) {
    const at = event.at ? new Date(event.at) : new Date()
    const dup = shipment.events.some((e) => e.label === event.label && Math.abs(new Date(e.at).getTime() - at.getTime()) < 60_000)
    if (!dup) {
      shipment.events.push({ at, label: event.label, location: event.location, status: status ?? undefined })
      shipment.events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      changed = true
    }
  }
  // never move a finished shipment backwards (e.g. a late "in transit" after "delivered")
  if (status && status !== shipment.status && !SHIPMENT_FINAL.includes(shipment.status)) {
    shipment.status = status
    if (status === 'cancelled') shipment.active = false // the order can be shipped again
    changed = true
  }
  if (changed) {
    await shipment.save()
    await syncOrder(shipment)
    if (status === 'rto' || status === 'lost' || status === 'failed_attempt') {
      await emitEventHandler('shipment-alert', { orderId: String(shipment.order), status, awb: shipment.awb }, 'admins')
    }
  }
  return changed
}

/* ───────────────────────── create a shipment ───────────────────────── */

export type CreateShipmentInput = {
  orderId: string
  partnerId: string
  courierId?: number
  pkg?: Partial<IShipment['package']>
  schedulePickup?: boolean
  manual?: { courierName?: string; awb?: string; trackingUrl?: string; status?: ShipmentStatus; charge?: number }
  by?: string
}

export async function createShipment(input: CreateShipmentInput) {
  await connectDB()
  if (!mongoose.Types.ObjectId.isValid(input.orderId)) throw new ShipError('Invalid order')
  if (!mongoose.Types.ObjectId.isValid(input.partnerId)) throw new ShipError('Choose a delivery partner')

  const [order, partner] = await Promise.all([Order.findById(input.orderId), DeliveryPartner.findById(input.partnerId)])
  if (!order) throw new ShipError('Order not found')
  if (!partner || partner.archived) throw new ShipError('Delivery partner not found')
  if (!partner.active) throw new ShipError(`${partner.name} is switched off`)
  if (order.status === 'cancelled') throw new ShipError('This order is cancelled')
  if (order.status === 'delivered') throw new ShipError('This order is already delivered')
  if (order.paymentMethod === 'online' && !order.isPaid) throw new ShipError('Online payment for this order is not complete yet')

  const open = await Shipment.findOne({ order: order._id, active: true, status: { $nin: SHIPMENT_FINAL } }).lean()
  if (open) throw new ShipError(`Already shipped with ${open.partnerName}${open.awb ? ` (AWB ${open.awb})` : ''} — cancel that shipment first`)

  const cfg = (partner.config ?? {}) as sr.SrConfig & { trackingUrlTemplate?: string; courierName?: string }
  const pkg = {
    weightKg: Number(input.pkg?.weightKg) || estimateWeightKg(order.items, Number(cfg.defaultWeightKg) || 0.5),
    length: Number(input.pkg?.length) || Number(cfg.length) || 15,
    breadth: Number(input.pkg?.breadth) || Number(cfg.breadth) || 10,
    height: Number(input.pkg?.height) || Number(cfg.height) || 8,
  }
  const codAmount = order.paymentMethod === 'cod' && !order.isPaid ? Number(order.totalAmount) : 0

  let shipment: InstanceType<typeof Shipment>
  let warnings: string[] = []

  if (partner.type === 'shiprocket') {
    const a = order.address ?? {}
    const pincode = String(a.pincode ?? '').replace(/\D/g, '')
    const phone = String(a.mobile ?? '').replace(/\D/g, '').slice(-10)
    if (!/^\d{6}$/.test(pincode)) throw new ShipError('The delivery address has no valid 6-digit pincode')
    if (!/^[6-9]\d{9}$/.test(phone)) throw new ShipError('The delivery address has no valid 10-digit mobile number')
    if (!a.city || !a.state) throw new ShipError('The delivery address needs a city and state for courier booking')
    if (!cfg.pickupLocation) throw new ShipError(`Set the pickup location for ${partner.name} first (Delivery → Partners)`)

    const user = mongoose.Types.ObjectId.isValid(String(order.userId))
      ? await User.findById(order.userId, 'email').lean<{ email?: string }>()
      : null
    const itemsTotal = order.subtotal ?? order.items.reduce((n: number, i: { price: number; quantity: number }) => n + i.price * i.quantity, 0)

    const r = await sr
      .book(String(partner._id), {
        // our id + attempt number, so a re-ship after cancelling isn't rejected as a duplicate
        orderRef: `${String(order._id).slice(-10).toUpperCase()}-${(await Shipment.countDocuments({ order: order._id })) + 1}`,
        orderDate: new Date(order.createdAt),
        pickupLocation: String(cfg.pickupLocation),
        customer: {
          name: String(a.fullName || 'Customer'),
          phone,
          email: user?.email || 'orders@lazzatbits.com',
          address: String(a.fullAddress),
          city: String(a.city),
          state: String(a.state),
          pincode,
        },
        items: order.items.map((i: { name: string; grocery: string; variant?: string; unit: string; quantity: number; price: number }) => ({
          name: `${i.name}${i.variant || i.unit ? ` (${i.variant || i.unit})` : ''}`.slice(0, 100),
          sku: `${String(i.grocery).slice(-8)}-${(i.variant || i.unit || 'std').replace(/\s/g, '')}`.slice(0, 40),
          units: i.quantity,
          price: i.price,
        })),
        cod: codAmount > 0,
        subTotal: Math.round(itemsTotal * 100) / 100,
        shippingCharges: Number(order.deliveryFee ?? 0),
        discount: Number(order.discount ?? 0),
        pkg,
        courierId: input.courierId,
        schedulePickup: input.schedulePickup ?? cfg.autoPickup !== false,
      })
      .catch((e: Error) => {
        throw new ShipError(e.message)
      })

    warnings = r.warnings
    shipment = await Shipment.create({
      order: order._id,
      partner: partner._id,
      partnerType: 'shiprocket',
      partnerName: partner.name,
      status: r.status,
      courierName: r.courierName,
      courierId: r.courierId,
      awb: r.awb,
      trackingUrl: r.awb ? `https://shiprocket.co/tracking/${r.awb}` : undefined,
      externalOrderId: r.externalOrderId,
      externalShipmentId: r.externalShipmentId,
      pickupDate: r.pickupDate,
      codAmount,
      package: pkg,
      lastError: warnings.join(' · ') || undefined,
      events: [{ at: new Date(), status: r.status, label: SHIPMENT_LABEL[r.status] + (r.courierName ? ` · ${r.courierName}` : '') }],
      createdBy: input.by,
    })
  } else {
    // any other courier / local partner — booked outside, tracked here
    const m = input.manual ?? {}
    const awb = String(m.awb ?? '').trim().slice(0, 40)
    const template = String(cfg.trackingUrlTemplate ?? '')
    const trackingUrl = String(m.trackingUrl ?? '').trim() || (awb && template.includes('{awb}') ? template.replace('{awb}', encodeURIComponent(awb)) : undefined)
    const status: ShipmentStatus = m.status && ['booked', 'pickup_scheduled', 'picked_up', 'in_transit', 'out_for_delivery'].includes(m.status) ? m.status : 'picked_up'
    shipment = await Shipment.create({
      order: order._id,
      partner: partner._id,
      partnerType: 'manual',
      partnerName: partner.name,
      status,
      courierName: String(m.courierName || cfg.courierName || partner.name).slice(0, 60),
      awb: awb || undefined,
      trackingUrl,
      charge: Number(m.charge) > 0 ? Number(m.charge) : undefined,
      codAmount,
      package: pkg,
      events: [{ at: new Date(), status, label: SHIPMENT_LABEL[status] }],
      createdBy: input.by,
    })
  }

  await syncOrder(shipment)
  return { shipment, warnings }
}

/* ───────────────────────── later actions ───────────────────────── */

export async function refreshTracking(shipment: InstanceType<typeof Shipment>) {
  if (shipment.partnerType !== 'shiprocket' || !shipment.awb) return false
  const t = await sr.track(String(shipment.partner), shipment.awb)
  if (t.trackingUrl) shipment.trackingUrl = t.trackingUrl
  if (t.etd) shipment.etd = t.etd
  if (t.courierName && !shipment.courierName) shipment.courierName = t.courierName
  // add any scans we don't have yet (oldest first so the newest ends on top)
  let changed = false
  for (const e of [...t.events].reverse()) changed = (await applyShipmentStatus(shipment, null, e)) || changed
  if (t.status) changed = (await applyShipmentStatus(shipment, t.status)) || changed
  if (!changed) await shipment.save()
  return changed
}

export async function cancelShipment(shipment: InstanceType<typeof Shipment>, by?: string) {
  if (SHIPMENT_FINAL.includes(shipment.status)) throw new ShipError(`This shipment is already ${SHIPMENT_LABEL[shipment.status].toLowerCase()}`)
  if (shipment.partnerType === 'shiprocket') {
    if (['picked_up', 'in_transit', 'out_for_delivery', 'failed_attempt', 'rto'].includes(shipment.status)) {
      throw new ShipError('The courier already has the parcel — cancel it from the Shiprocket panel (it becomes an RTO)')
    }
    if (shipment.externalOrderId) await sr.cancel(String(shipment.partner), shipment.externalOrderId)
  }
  shipment.status = 'cancelled'
  shipment.active = false
  shipment.events.unshift({ at: new Date(), status: 'cancelled', label: `Shipment cancelled${by ? ` by ${by}` : ''}` })
  await shipment.save()
  // the order goes back to "ready to ship"
  await Order.updateOne({ _id: shipment.order }, { shipment: null, courier: null })
}
