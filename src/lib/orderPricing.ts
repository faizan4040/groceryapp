import mongoose from 'mongoose'
import Grocery from '@/models/grocery.models'
import { computeDeliveryFee, getSettings, type DeliveryInfo } from '@/lib/finance'

/**
 * Delivery fee for an order, from each product's own setting (admin → product form)
 * and the finance settings (default fee, free-delivery threshold).
 */
export async function deliveryQuote(products: DeliveryInfo[], subtotal: number) {
  const s = await getSettings()
  return {
    fee: computeDeliveryFee(products, subtotal, s),
    freeAbove: s.deliveryEnabled ? s.freeDeliveryAbove : 0,
    // would any product in this cart charge delivery below the threshold?
    charged: s.deliveryEnabled && products.some((p) => p?.enabled !== false),
  }
}

const MAX_QTY = 50

export type PricedItem = {
  grocery: mongoose.Types.ObjectId
  name: string
  price: number // from the database, never from the browser
  quantity: number
  unit: string // pack label shown to the customer
  variant: string // pack label used for stock ('' = product has no pack sizes)
  image: string
}

type Fail = { ok: false; status: number; message: string }

type GroceryDoc = {
  _id: mongoose.Types.ObjectId
  name: string
  price: number
  stock: number
  unit: string
  image: string
  variants?: { label: string; price: number; stock?: number; image?: string }[]
  deliveryCharge?: DeliveryInfo
}

/**
 * Turn the cart the browser sent into trusted order lines: real names, real prices,
 * real pack sizes. Only the product id, pack label and quantity are taken from the request.
 */
export async function priceItems(
  raw: unknown,
): Promise<{ ok: true; items: PricedItem[]; subtotal: number; delivery: DeliveryInfo[] } | Fail> {
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, status: 400, message: 'Your cart is empty' }
  if (raw.length > 50) return { ok: false, status: 400, message: 'Too many items in one order' }

  const ids = raw.map((r) => String((r as { grocery?: unknown })?.grocery ?? ''))
  if (ids.some((id) => !mongoose.Types.ObjectId.isValid(id))) return { ok: false, status: 400, message: 'Your cart has an invalid product — please refresh it' }

  const docs = await Grocery.find({ _id: { $in: ids } }).lean<GroceryDoc[]>()
  const byId = new Map(docs.map((d) => [String(d._id), d]))

  const items: PricedItem[] = []
  const delivery: DeliveryInfo[] = []
  for (const r of raw as Record<string, unknown>[]) {
    const g = byId.get(String(r.grocery))
    if (!g) return { ok: false, status: 409, message: 'A product in your cart is no longer available — please remove it' }
    delivery.push(g.deliveryCharge ?? null)

    const qty = Math.floor(Number(r.quantity))
    if (!Number.isFinite(qty) || qty < 1 || qty > MAX_QTY) return { ok: false, status: 400, message: `Invalid quantity for ${g.name}` }

    let price = Number(g.price)
    let label = ''
    let image = g.image
    if (g.variants?.length) {
      // cart sends the pack label (e.g. "250 g"); older cart lines may not have one → default pack
      const wanted = String(r.variant ?? r.unit ?? '').trim()
      const v = g.variants.find((x) => x.label === wanted) ?? g.variants[0]
      price = Number(v.price)
      label = v.label
      image = v.image || g.image
    }
    if (!Number.isFinite(price) || price <= 0) return { ok: false, status: 409, message: `${g.name} can't be ordered right now` }

    // merge duplicate lines of the same pack
    const same = items.find((x) => String(x.grocery) === String(g._id) && x.variant === label)
    if (same) { same.quantity += qty; continue }

    items.push({
      grocery: g._id,
      name: g.name,
      price,
      quantity: qty,
      unit: label || g.unit,
      variant: label,
      image,
    })
  }

  const subtotal = Math.round(items.reduce((n, i) => n + i.price * i.quantity, 0) * 100) / 100
  return { ok: true, items, subtotal, delivery }
}

/** Take stock for every line atomically. If any line is short, everything taken so far is put back. */
export async function reserveStock(items: PricedItem[]): Promise<{ ok: true } | Fail> {
  const done: PricedItem[] = []
  for (const it of items) {
    const res = it.variant
      ? await Grocery.updateOne(
          { _id: it.grocery, variants: { $elemMatch: { label: it.variant, stock: { $gte: it.quantity } } } },
          { $inc: { 'variants.$.stock': -it.quantity, stock: -it.quantity } },
        )
      : await Grocery.updateOne({ _id: it.grocery, stock: { $gte: it.quantity } }, { $inc: { stock: -it.quantity } })

    if (res.modifiedCount !== 1) {
      await releaseStock(done)
      const left = await stockLeft(it)
      return {
        ok: false,
        status: 409,
        message: left > 0
          ? `Only ${left} left of ${it.name}${it.variant ? ` (${it.variant})` : ''} — please lower the quantity`
          : `${it.name}${it.variant ? ` (${it.variant})` : ''} is out of stock — please remove it from your cart`,
      }
    }
    done.push(it)
  }
  return { ok: true }
}

/** Give stock back (order cancelled, or a later step failed). */
export async function releaseStock(items: { grocery: unknown; quantity: number; variant?: string }[]) {
  for (const it of items) {
    try {
      if (it.variant) {
        await Grocery.updateOne(
          { _id: it.grocery, 'variants.label': it.variant },
          { $inc: { 'variants.$.stock': it.quantity, stock: it.quantity } },
        )
      } else {
        await Grocery.updateOne({ _id: it.grocery }, { $inc: { stock: it.quantity } })
      }
    } catch (err) {
      console.error('[releaseStock]', err)
    }
  }
}

async function stockLeft(it: PricedItem): Promise<number> {
  const g = await Grocery.findById(it.grocery).lean<GroceryDoc>()
  if (!g) return 0
  if (it.variant) return Math.max(0, Number(g.variants?.find((v) => v.label === it.variant)?.stock ?? 0))
  return Math.max(0, Number(g.stock ?? 0))
}
