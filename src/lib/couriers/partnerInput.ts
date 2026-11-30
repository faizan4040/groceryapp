import type { IDeliveryPartner } from '@/models/delivery.models'
import { siteUrl } from '@/lib/finance'

/* Turn the partner form into stored config (+ secret), and a stored partner back into what the admin sees. */

const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v)
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback
}

export function readPartnerForm(type: string, b: Record<string, unknown>) {
  const str = (k: string, max = 120) => String(b[k] ?? '').trim().slice(0, max)
  if (type === 'shiprocket') {
    const pin = str('pickupPincode', 6)
    if (pin && !/^\d{6}$/.test(pin)) return { error: 'Pickup pincode must be 6 digits' }
    return {
      config: {
        pickupLocation: str('pickupLocation', 60),
        pickupPincode: pin,
        defaultWeightKg: num(b.defaultWeightKg, 0.05, 50, 0.5),
        length: num(b.length, 1, 200, 15),
        breadth: num(b.breadth, 1, 200, 10),
        height: num(b.height, 1, 200, 8),
        courierChoice: ['recommended', 'cheapest', 'fastest'].includes(String(b.courierChoice)) ? String(b.courierChoice) : 'recommended',
        autoPickup: b.autoPickup !== false,
      },
      // only replace the secret when something new was typed
      secret: str('email', 120) || str('password', 120) ? { email: str('email', 120), password: String(b.password ?? '') } : undefined,
    }
  }
  const tpl = str('trackingUrlTemplate', 300)
  if (tpl && !/^https?:\/\//i.test(tpl)) return { error: 'Tracking link must start with http:// or https://' }
  return {
    config: {
      courierName: str('courierName', 60),
      trackingUrlTemplate: tpl,
      contactPhone: str('contactPhone', 20),
      notes: str('notes', 300),
      defaultWeightKg: num(b.defaultWeightKg, 0.05, 50, 0.5),
    },
    secret: undefined,
  }
}

export function publicPartner(p: Pick<IDeliveryPartner, '_id' | 'name' | 'type' | 'active' | 'isDefault' | 'config' | 'lastTest' | 'webhookToken' | 'createdAt'> & { secretEnc?: string }) {
  return {
    _id: String(p._id),
    name: p.name,
    type: p.type,
    active: p.active,
    isDefault: p.isDefault,
    config: p.config ?? {},
    lastTest: p.lastTest ?? null,
    hasSecret: !!p.secretEnc,
    // Shiprocket → Settings → API → Webhooks: paste this URL and this token
    webhook: p.type === 'shiprocket' ? { url: `${siteUrl()}/api/logistics/status-update?p=${p._id}`, token: p.webhookToken } : null,
    createdAt: p.createdAt,
  }
}
