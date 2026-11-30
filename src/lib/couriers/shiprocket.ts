import { DeliveryPartner, type IShipmentEvent, type ShipmentStatus } from '@/models/delivery.models'
import { decryptJson, encryptJson } from './secret'

/*
 * Shiprocket — one account gives Delhivery, Blue Dart, Xpressbees, Ekart, Shadowfax, DTDC and more.
 * Setup (Shiprocket panel): Settings → API → Create an API user (its email must differ from your login email).
 * Paths: https://apiv2.shiprocket.in/v1/external/…  ·  token lasts 10 days, we cache it for 9.
 * Responses are read defensively — field names have shifted between API versions.
 */

const BASE = 'https://apiv2.shiprocket.in/v1/external'

export type SrConfig = {
  pickupLocation?: string // the pickup address *nickname* exactly as saved in Shiprocket
  pickupPincode?: string
  defaultWeightKg?: number
  length?: number
  breadth?: number
  height?: number
  courierChoice?: 'recommended' | 'cheapest' | 'fastest'
  autoPickup?: boolean
}

export type Rate = { courierId: number; name: string; rate: number; etd?: string; days?: number; rating?: number; cod?: boolean; recommended?: boolean }

export class CourierError extends Error {}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any

async function login(partnerId: string, force = false): Promise<string> {
  const p = await DeliveryPartner.findById(partnerId).select('+secretEnc +tokenEnc +tokenExpires')
  if (!p) throw new CourierError('Delivery partner not found')
  if (!force && p.tokenEnc && p.tokenExpires && p.tokenExpires > new Date()) {
    const t = decryptJson<{ token: string }>(p.tokenEnc)
    if (t?.token) return t.token
  }
  const secret = decryptJson<{ email?: string; password?: string }>(p.secretEnc)
  if (!secret?.email || !secret?.password) throw new CourierError('Add the Shiprocket API user email and password for this partner')

  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: secret.email, password: secret.password }),
  })
  const data: Any = await res.json().catch(() => ({}))
  if (!res.ok || !data?.token) {
    throw new CourierError(`Shiprocket login failed: ${data?.message || res.status}. Check the API user email/password (Settings → API in Shiprocket).`)
  }
  p.tokenEnc = encryptJson({ token: data.token })
  p.tokenExpires = new Date(Date.now() + 9 * 24 * 3600_000)
  await p.save()
  return data.token
}

async function call(partnerId: string, method: 'GET' | 'POST', path: string, body?: unknown, retried = false): Promise<Any> {
  const token = await login(partnerId)
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401 && !retried) {
    await login(partnerId, true) // token expired early — log in again once
    return call(partnerId, method, path, body, true)
  }
  const data: Any = await res.json().catch(() => ({}))
  if (!res.ok) throw new CourierError(errorText(data) || `Shiprocket error ${res.status}`)
  return data
}

function errorText(d: Any): string {
  if (!d) return ''
  if (typeof d.message === 'string' && d.message) {
    const extra = d.errors && typeof d.errors === 'object' ? Object.values(d.errors).flat().join(' ') : ''
    return extra ? `${d.message} — ${extra}` : d.message
  }
  return ''
}

/* ── connection test: login + list pickup addresses ── */
export async function testConnection(partnerId: string) {
  await login(partnerId, true)
  const data = await call(partnerId, 'GET', '/settings/company/pickup')
  const list: Any[] = data?.data?.shipping_address ?? data?.shipping_address ?? []
  return list.map((x) => ({ name: String(x.pickup_location ?? x.name ?? ''), pincode: String(x.pin_code ?? x.pincode ?? '') })).filter((x) => x.name)
}

/* ── which couriers can deliver this parcel, and for how much ── */
export async function rates(partnerId: string, q: { from: string; to: string; weightKg: number; cod: boolean; value: number }): Promise<Rate[]> {
  const qs = new URLSearchParams({
    pickup_postcode: q.from,
    delivery_postcode: q.to,
    weight: String(q.weightKg),
    cod: q.cod ? '1' : '0',
    declared_value: String(Math.round(q.value)),
  })
  const data = await call(partnerId, 'GET', `/courier/serviceability/?${qs}`)
  const list: Any[] = data?.data?.available_courier_companies ?? []
  const rec = Number(data?.data?.recommended_courier_company_id ?? data?.data?.shiprocket_recommended_courier_id ?? 0)
  return list
    .map((c) => ({
      courierId: Number(c.courier_company_id ?? c.id),
      name: String(c.courier_name ?? c.name ?? 'Courier'),
      rate: Number(c.rate ?? c.freight_charge ?? 0),
      etd: c.etd ? String(c.etd) : undefined,
      days: c.estimated_delivery_days != null ? Number(c.estimated_delivery_days) : undefined,
      rating: c.rating != null ? Number(c.rating) : undefined,
      cod: c.cod === undefined ? undefined : !!Number(c.cod),
      recommended: Number(c.courier_company_id) === rec,
    }))
    .filter((c) => c.courierId)
    .sort((a, b) => a.rate - b.rate)
}

export type BookInput = {
  orderRef: string
  orderDate: Date
  pickupLocation: string
  customer: { name: string; phone: string; email: string; address: string; city: string; state: string; pincode: string }
  items: { name: string; sku: string; units: number; price: number }[]
  cod: boolean
  subTotal: number
  shippingCharges: number
  discount: number
  pkg: { weightKg: number; length: number; breadth: number; height: number }
  courierId?: number
  schedulePickup: boolean
}

export type BookResult = {
  externalOrderId: string
  externalShipmentId: string
  awb?: string
  courierName?: string
  courierId?: number
  pickupDate?: string
  status: ShipmentStatus
  warnings: string[]
}

const ist = (d: Date) => new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 16).replace('T', ' ')

/** Create the order at Shiprocket, assign an AWB and (optionally) ask for pickup. Partial progress is returned. */
export async function book(partnerId: string, b: BookInput): Promise<BookResult> {
  const [first, ...rest] = b.customer.name.trim().split(/\s+/)
  const created = await call(partnerId, 'POST', '/orders/create/adhoc', {
    order_id: b.orderRef,
    order_date: ist(b.orderDate),
    pickup_location: b.pickupLocation,
    billing_customer_name: first || 'Customer',
    billing_last_name: rest.join(' '),
    billing_address: b.customer.address.slice(0, 190),
    billing_city: b.customer.city,
    billing_pincode: b.customer.pincode,
    billing_state: b.customer.state,
    billing_country: 'India',
    billing_email: b.customer.email,
    billing_phone: b.customer.phone,
    shipping_is_billing: true,
    order_items: b.items.map((i) => ({ name: i.name, sku: i.sku, units: i.units, selling_price: i.price, discount: 0, tax: 0 })),
    payment_method: b.cod ? 'COD' : 'Prepaid',
    shipping_charges: b.shippingCharges,
    total_discount: b.discount,
    sub_total: b.subTotal,
    length: b.pkg.length,
    breadth: b.pkg.breadth,
    height: b.pkg.height,
    weight: b.pkg.weightKg,
  })
  const externalOrderId = String(created?.order_id ?? created?.data?.order_id ?? '')
  const externalShipmentId = String(created?.shipment_id ?? created?.data?.shipment_id ?? '')
  if (!externalOrderId || !externalShipmentId) throw new CourierError(errorText(created) || 'Shiprocket did not return an order / shipment id')

  const out: BookResult = { externalOrderId, externalShipmentId, status: 'booked', warnings: [] }

  try {
    const awb = await call(partnerId, 'POST', '/courier/assign/awb', {
      shipment_id: Number(externalShipmentId),
      ...(b.courierId ? { courier_id: b.courierId } : {}),
    })
    const d = awb?.response?.data ?? awb?.data ?? awb
    if (d?.awb_code) {
      out.awb = String(d.awb_code)
      out.courierName = d.courier_name ? String(d.courier_name) : undefined
      out.courierId = d.courier_company_id ? Number(d.courier_company_id) : b.courierId
      out.status = 'awb_assigned'
    } else {
      out.warnings.push(`AWB not assigned: ${errorText(awb) || 'try again from Tracking'}`)
    }
  } catch (e) {
    out.warnings.push(`AWB not assigned: ${(e as Error).message}`)
  }

  if (out.awb && b.schedulePickup) {
    try {
      const pick = await call(partnerId, 'POST', '/courier/generate/pickup', { shipment_id: [Number(externalShipmentId)] })
      const r = pick?.response ?? pick
      out.pickupDate = r?.pickup_scheduled_date ? String(r.pickup_scheduled_date) : undefined
      out.status = 'pickup_scheduled'
    } catch (e) {
      out.warnings.push(`Pickup not scheduled: ${(e as Error).message}`)
    }
  }
  return out
}

export async function assignAwb(partnerId: string, shipmentId: string, courierId?: number) {
  const awb = await call(partnerId, 'POST', '/courier/assign/awb', { shipment_id: Number(shipmentId), ...(courierId ? { courier_id: courierId } : {}) })
  const d = awb?.response?.data ?? awb?.data ?? awb
  if (!d?.awb_code) throw new CourierError(errorText(awb) || 'AWB could not be assigned')
  return { awb: String(d.awb_code), courierName: d.courier_name ? String(d.courier_name) : undefined, courierId: d.courier_company_id ? Number(d.courier_company_id) : undefined }
}

export async function schedulePickup(partnerId: string, shipmentId: string) {
  const pick = await call(partnerId, 'POST', '/courier/generate/pickup', { shipment_id: [Number(shipmentId)] })
  const r = pick?.response ?? pick
  return { pickupDate: r?.pickup_scheduled_date ? String(r.pickup_scheduled_date) : undefined }
}

export async function label(partnerId: string, shipmentId: string) {
  const data = await call(partnerId, 'POST', '/courier/generate/label', { shipment_id: [Number(shipmentId)] })
  const url = data?.label_url ?? data?.response?.label_url
  if (!url) throw new CourierError(errorText(data) || 'Label is not ready yet')
  return String(url)
}

export async function cancel(partnerId: string, externalOrderId: string) {
  await call(partnerId, 'POST', '/orders/cancel', { ids: [Number(externalOrderId)] })
}

/* ── tracking ── */

/** Courier wording → our status. Order matters ("undelivered" contains "delivered"). */
export function normalizeStatus(text: string): ShipmentStatus | null {
  const t = text.toLowerCase()
  if (!t) return null
  if (t.includes('rto') || t.includes('return to origin')) return t.includes('deliver') && !t.includes('undeliver') ? 'rto_delivered' : 'rto'
  if (t.includes('cancel')) return 'cancelled'
  if (t.includes('lost') || t.includes('damage') || t.includes('destroy')) return 'lost'
  if (t.includes('undeliver') || t.includes('attempt') || t.includes('not delivered') || t.includes('failed')) return 'failed_attempt'
  if (t.includes('out for delivery')) return 'out_for_delivery'
  if (t.includes('delivered')) return 'delivered'
  if (t.includes('picked up') || t.includes('pickup complete') || t.includes('picked')) return 'picked_up'
  if (t.includes('transit') || t.includes('shipped') || t.includes('dispatch') || t.includes('reached') || t.includes('hub')) return 'in_transit'
  if (t.includes('pickup') || t.includes('out for pickup')) return 'pickup_scheduled'
  if (t.includes('awb') || t.includes('manifest') || t.includes('label') || t.includes('ready to ship')) return 'awb_assigned'
  return null
}

export async function track(partnerId: string, awb: string) {
  const data = await call(partnerId, 'GET', `/courier/track/awb/${encodeURIComponent(awb)}`)
  const td = data?.tracking_data ?? data?.[0]?.tracking_data ?? data
  const acts: Any[] = td?.shipment_track_activities ?? []
  const events: IShipmentEvent[] = acts
    .map((a) => {
      const label = String(a['sr-status-label'] ?? a.activity ?? a.status ?? '')
      return { at: new Date(a.date ?? Date.now()), label, location: a.location ? String(a.location) : undefined, status: normalizeStatus(label) ?? undefined }
    })
    .filter((e) => e.label)
  const current = td?.shipment_track?.[0]
  const statusText = String(current?.current_status ?? events[0]?.label ?? '')
  return {
    status: normalizeStatus(statusText),
    statusText,
    events,
    etd: td?.etd ? String(td.etd) : current?.edd ? String(current.edd) : undefined,
    trackingUrl: td?.track_url ? String(td.track_url) : undefined,
    courierName: current?.courier_name ? String(current.courier_name) : undefined,
  }
}

/** Shiprocket's webhook body → AWB + status + event. */
export function parseWebhook(body: Any) {
  const awb = String(body?.awb ?? body?.awb_code ?? '')
  const text = String(body?.current_status ?? body?.shipment_status ?? '')
  const scans: Any[] = Array.isArray(body?.scans) ? body.scans : []
  const last = scans[scans.length - 1]
  return {
    awb,
    status: normalizeStatus(text),
    statusText: text,
    at: new Date(body?.current_timestamp ? String(body.current_timestamp).replace(' ', 'T') + '+05:30' : Date.now()),
    location: last?.location ? String(last.location) : undefined,
    etd: body?.etd ? String(body.etd) : undefined,
    courierName: body?.courier_name ? String(body.courier_name) : undefined,
  }
}
