import crypto from 'crypto'
import mongoose from 'mongoose'
import Razorpay from 'razorpay'
import connectDB from '@/lib/db'
import Order from '@/models/order.model'
import {
  Counter,
  FinanceSettings,
  LedgerEntry,
  Withdrawal,
  type IFinanceSettings,
  type IWithdrawal,
} from '@/models/finance.models'

/* ───────────────────────── money helpers ───────────────────────── */

export const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100
const HOUR = 3600_000

/* ───────────────────────── settings ───────────────────────── */

export const DEFAULT_SETTINGS: Omit<IFinanceSettings, '_id'> = {
  businessName: 'LazzatBits',
  address: '',
  state: '',
  phone: '',
  email: '',
  gstin: '',
  gstRate: 5,
  upiId: '',
  deliveryEnabled: true,
  defaultDeliveryFee: 49,
  freeDeliveryAbove: 499,
  holdHours: 24,
  returnWindowDays: 7,
  bankAccountName: '',
  bankAccountNumber: '',
  bankIfsc: '',
  bankName: '',
}

export type Settings = Omit<IFinanceSettings, '_id' | 'updatedAt'>

export async function getSettings(): Promise<Settings> {
  await connectDB()
  const doc = await FinanceSettings.findById('main').lean<Partial<IFinanceSettings>>()
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _id, updatedAt, ...rest } = (doc ?? {}) as Partial<IFinanceSettings>
  return { ...DEFAULT_SETTINGS, ...rest }
}

/* ───────────────────────── delivery fee ───────────────────────── */

export type DeliveryInfo = { enabled?: boolean; fee?: number | null } | null | undefined

/**
 * Order delivery fee: the highest fee among products that charge delivery
 * (a product without its own fee uses the default). Free above the threshold.
 */
export function computeDeliveryFee(products: DeliveryInfo[], subtotal: number, s: Settings) {
  if (!s.deliveryEnabled || products.length === 0) return 0
  if (s.freeDeliveryAbove > 0 && subtotal >= s.freeDeliveryAbove) return 0
  let fee = 0
  for (const p of products) {
    if (p && p.enabled === false) continue // admin turned delivery charge off for this product
    const f = p?.fee != null && Number.isFinite(Number(p.fee)) ? Number(p.fee) : s.defaultDeliveryFee
    fee = Math.max(fee, f)
  }
  return r2(fee)
}

/* ───────────────────────── GST (prices include GST) ───────────────────────── */

export function gstBreakup(amount: number, s: Pick<Settings, 'gstRate' | 'gstin' | 'state'>, customerState?: string) {
  const rate = s.gstin ? Number(s.gstRate) || 0 : 0
  const taxable = r2(amount / (1 + rate / 100))
  const tax = r2(amount - taxable)
  const intra = !s.state || !customerState || s.state.trim().toLowerCase() === customerState.trim().toLowerCase()
  return {
    rate,
    taxable,
    tax,
    cgst: intra ? r2(tax / 2) : 0,
    sgst: intra ? r2(tax - r2(tax / 2)) : 0,
    igst: intra ? 0 : tax,
  }
}

/* ───────────────────────── invoice numbers ───────────────────────── */

/** Financial year label in India time, e.g. "2026-27". */
function financialYear(d: Date) {
  const ist = new Date(d.getTime() + 5.5 * HOUR)
  const y = ist.getUTCFullYear()
  const start = ist.getUTCMonth() >= 3 ? y : y - 1
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}

/** Give the order an invoice number once (LB/2026-27/00001). Safe to call many times. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function ensureInvoiceNo(order: any): Promise<string> {
  if (order.invoiceNo) return order.invoiceNo
  const date = new Date()
  const fy = financialYear(date)
  const c = await Counter.findOneAndUpdate({ _id: `invoice:${fy}` }, { $inc: { seq: 1 } }, { upsert: true, new: true })
  const no = `LB/${fy}/${String(c.seq).padStart(5, '0')}`
  // only set if still empty (another request may have won the race)
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, $or: [{ invoiceNo: null }, { invoiceNo: { $exists: false } }] },
    { invoiceNo: no, invoiceDate: date },
    { new: true },
  ).lean<{ invoiceNo: string }>()
  if (updated) {
    order.invoiceNo = no
    order.invoiceDate = date
    return no
  }
  const fresh = await Order.findById(order._id, 'invoiceNo invoiceDate').lean<{ invoiceNo: string; invoiceDate: Date }>()
  order.invoiceNo = fresh?.invoiceNo
  order.invoiceDate = fresh?.invoiceDate
  return fresh?.invoiceNo ?? ''
}

/* ───────────────────────── wallet ledger ───────────────────────── */

const isDup = (e: unknown) => (e as { code?: number })?.code === 11000

/**
 * Money from a paid order lands in the wallet right away and becomes withdrawable
 * after the hold period. Idempotent — call it whenever an order becomes paid.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function recordSale(order: any, s?: Settings) {
  if (!order?.isPaid || order.status === 'cancelled') return
  await connectDB()
  const settings = s ?? (await getSettings())
  const paidAt = order.paidAt ? new Date(order.paidAt) : new Date()
  try {
    await LedgerEntry.create({
      key: `sale:${order._id}`,
      kind: 'sale',
      direction: 'credit',
      amount: r2(order.totalAmount),
      method: order.paymentMethod === 'online' ? 'online' : 'cod',
      order: order._id,
      availableAt: new Date(paidAt.getTime() + settings.holdHours * HOUR),
      note: `Order #${String(order._id).slice(-6).toUpperCase()}`,
      at: paidAt,
    })
  } catch (e) {
    if (!isDup(e)) throw e
  }
  if (!order.paidAt) await Order.updateOne({ _id: order._id, paidAt: { $exists: false } }, { paidAt })
  await ensureInvoiceNo(order)
}

/** Back-fill: paid orders from before this system (or missed hooks) get their wallet entry. */
export async function syncLedger() {
  await connectDB()
  const s = await getSettings()
  const have = new Set((await LedgerEntry.find({ kind: 'sale' }, 'order').lean<{ order: unknown }[]>()).map((e) => String(e.order)))
  const paid = await Order.find({ isPaid: true, status: { $ne: 'cancelled' } }, '_id isPaid status totalAmount paymentMethod paidAt updatedAt invoiceNo').lean<
    { _id: mongoose.Types.ObjectId; paidAt?: Date; updatedAt?: Date }[]
  >()
  for (const o of paid) {
    if (have.has(String(o._id))) continue
    await recordSale({ ...o, paidAt: o.paidAt ?? o.updatedAt }, s)
  }
}

export async function walletSummary() {
  await connectDB()
  const now = new Date()
  const [row] = await LedgerEntry.aggregate([
    {
      $group: {
        _id: null,
        credits: { $sum: { $cond: [{ $eq: ['$direction', 'credit'] }, '$amount', 0] } },
        availableCredits: {
          $sum: { $cond: [{ $and: [{ $eq: ['$direction', 'credit'] }, { $lte: ['$availableAt', now] }] }, '$amount', 0] },
        },
        debits: { $sum: { $cond: [{ $eq: ['$direction', 'debit'] }, '$amount', 0] } },
        refunds: { $sum: { $cond: [{ $eq: ['$kind', 'refund'] }, '$amount', 0] } },
        withdrawn: { $sum: { $cond: [{ $eq: ['$kind', 'withdrawal'] }, '$amount', 0] } },
        reversed: { $sum: { $cond: [{ $eq: ['$kind', 'withdrawal_reversal'] }, '$amount', 0] } },
      },
    },
  ])
  const credits = row?.credits ?? 0
  const availableCredits = row?.availableCredits ?? 0
  const debits = row?.debits ?? 0
  const next = await LedgerEntry.findOne({ direction: 'credit', availableAt: { $gt: now } }, 'availableAt amount')
    .sort({ availableAt: 1 })
    .lean<{ availableAt: Date; amount: number }>()
  return {
    balance: r2(credits - debits), // everything in the wallet
    available: r2(availableCredits - debits), // can be withdrawn now
    onHold: r2(credits - availableCredits), // still inside the hold window
    refunds: r2(row?.refunds ?? 0),
    withdrawn: r2((row?.withdrawn ?? 0) - (row?.reversed ?? 0)),
    nextRelease: next ? { at: next.availableAt, amount: r2(next.amount) } : null,
  }
}

/* ───────────────────────── refunds ───────────────────────── */

function razorpay() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return null
  return new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET })
}

export type RefundResult =
  | { ok: true; method: 'razorpay' | 'upi' | 'bank' | 'cash' | 'none'; ref?: string; status: 'pending' | 'processed' }
  | { ok: false; message: string }

/**
 * Give money back for an order. Online payments go back through Razorpay automatically;
 * COD refunds are paid by the admin (UPI / bank / cash) and recorded with a reference.
 * `key` keeps it idempotent (e.g. "cancel:<orderId>" or "return:<returnId>").
 */
export async function refundOrder(opts: {
  orderId: string
  amount: number
  key: string
  reason: string
  manual?: { method: 'upi' | 'bank' | 'cash'; ref?: string }
}): Promise<RefundResult> {
  await connectDB()
  const order = await Order.findById(opts.orderId)
  if (!order) return { ok: false, message: 'Order not found' }

  const amount = r2(opts.amount)
  if (!(amount > 0)) return { ok: false, message: 'Refund amount must be more than ₹0' }
  const already = r2(order.refundedAmount ?? 0)
  if (amount > r2(order.totalAmount - already) + 0.01) {
    return { ok: false, message: `Only ₹${r2(order.totalAmount - already)} is left to refund on this order` }
  }

  const existing = await LedgerEntry.findOne({ key: `refund:${opts.key}` }).lean()
  if (existing) return { ok: true, method: 'none', status: 'processed' }

  let method: 'razorpay' | 'upi' | 'bank' | 'cash' | 'none' = 'none'
  let ref: string | undefined
  let status: 'pending' | 'processed' = 'processed'

  if (order.paymentMethod === 'online' && order.razorpayPaymentId && !opts.manual) {
    const rz = razorpay()
    if (!rz) return { ok: false, message: 'Razorpay keys are missing on the server — refund manually instead' }
    try {
      const res = await rz.payments.refund(order.razorpayPaymentId, {
        amount: Math.round(amount * 100),
        speed: 'normal',
        notes: { reason: opts.reason.slice(0, 200), order: String(order._id) },
        receipt: opts.key.slice(0, 40),
      })
      method = 'razorpay'
      ref = res.id
      status = res.status === 'processed' ? 'processed' : 'pending'
    } catch (e) {
      const msg = (e as { error?: { description?: string } })?.error?.description || (e as Error)?.message
      return { ok: false, message: `Razorpay refund failed: ${msg || 'unknown error'}` }
    }
  } else if (opts.manual) {
    method = opts.manual.method
    ref = opts.manual.ref
  } else if (!order.isPaid) {
    // nothing was collected (e.g. COD cancelled before delivery) — nothing to give back
    return { ok: true, method: 'none', status: 'processed' }
  } else {
    return { ok: false, message: 'Choose how the money was returned (UPI, bank or cash)' }
  }

  try {
    await LedgerEntry.create({
      key: `refund:${opts.key}`,
      kind: 'refund',
      direction: 'debit',
      amount,
      method: method === 'razorpay' ? 'razorpay' : 'manual',
      order: order._id,
      ref,
      availableAt: new Date(),
      note: opts.reason.slice(0, 200),
    })
  } catch (e) {
    if (!isDup(e)) throw e
  }

  const refunded = r2(already + amount)
  order.refundedAmount = refunded
  order.refundStatus = refunded >= r2(order.totalAmount) - 0.01 ? 'full' : 'partial'
  await order.save()

  return { ok: true, method, ref, status }
}

/* ───────────────────────── withdrawals (RazorpayX payouts) ───────────────────────── */

export const payoutsConfigured = () =>
  !!(process.env.RAZORPAYX_ACCOUNT_NUMBER && (process.env.RAZORPAYX_KEY_ID || process.env.RAZORPAY_KEY_ID))

function payoutAuth() {
  const id = process.env.RAZORPAYX_KEY_ID || process.env.RAZORPAY_KEY_ID || ''
  const secret = process.env.RAZORPAYX_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET || ''
  return 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64')
}

type PayoutResponse = { id?: string; status?: string; utr?: string | null; status_details?: { description?: string }; error?: { description?: string } }

/** Map a RazorpayX payout status onto ours. */
function payoutState(p: PayoutResponse): IWithdrawal['status'] {
  if (p.status === 'processed') return 'paid'
  if (['reversed', 'cancelled', 'rejected', 'failed'].includes(String(p.status))) return 'failed'
  return 'processing'
}

/** Send the money to the bank through RazorpayX. */
export async function createPayout(w: IWithdrawal & { save?: () => Promise<unknown> }) {
  const amountPaise = Math.round(w.amount * 100)
  const res = await fetch('https://api.razorpay.com/v1/payouts', {
    method: 'POST',
    headers: {
      Authorization: payoutAuth(),
      'Content-Type': 'application/json',
      'X-Payout-Idempotency': String(w._id),
    },
    body: JSON.stringify({
      account_number: process.env.RAZORPAYX_ACCOUNT_NUMBER,
      amount: amountPaise,
      currency: 'INR',
      mode: amountPaise <= 5_00_000_00 ? 'IMPS' : 'NEFT',
      purpose: 'payout',
      queue_if_low_balance: true,
      reference_id: String(w._id),
      narration: 'LazzatBits withdrawal',
      fund_account: {
        account_type: 'bank_account',
        bank_account: { name: w.bank.name, ifsc: w.bank.ifsc, account_number: w.bank.accountNumber },
        contact: { name: w.bank.name, type: 'self', reference_id: 'lazzatbits-owner' },
      },
    }),
  })
  const data = (await res.json().catch(() => ({}))) as PayoutResponse
  if (!res.ok) return { ok: false as const, message: data.error?.description || `RazorpayX error (${res.status})` }
  return { ok: true as const, payout: data, state: payoutState(data) }
}

export async function fetchPayout(payoutId: string) {
  const res = await fetch(`https://api.razorpay.com/v1/payouts/${encodeURIComponent(payoutId)}`, {
    headers: { Authorization: payoutAuth() },
  })
  const data = (await res.json().catch(() => ({}))) as PayoutResponse
  if (!res.ok) return { ok: false as const, message: data.error?.description || `RazorpayX error (${res.status})` }
  return { ok: true as const, payout: data, state: payoutState(data) }
}

/** Put a failed / cancelled withdrawal back into the wallet (once). */
export async function reverseWithdrawal(w: { _id: unknown; amount: number }, why: string) {
  try {
    await LedgerEntry.create({
      key: `wdrev:${w._id}`,
      kind: 'withdrawal_reversal',
      direction: 'credit',
      amount: r2(w.amount),
      ref: String(w._id),
      availableAt: new Date(),
      note: why.slice(0, 200),
    })
  } catch (e) {
    if (!isDup(e)) throw e
  }
}

/** Apply a payout result to the withdrawal and the wallet. */
export async function applyPayoutState(
  w: InstanceType<typeof Withdrawal>,
  state: IWithdrawal['status'],
  payout: PayoutResponse,
) {
  w.payoutId = payout.id || w.payoutId
  if (payout.utr) w.utr = payout.utr
  if (state === 'paid') {
    w.status = 'paid'
    w.paidAt = w.paidAt ?? new Date()
  } else if (state === 'failed') {
    w.status = 'failed'
    w.failureReason = payout.status_details?.description || `Payout ${payout.status}`
    await reverseWithdrawal(w, `Withdrawal failed: ${w.failureReason}`)
  } else {
    w.status = 'processing'
  }
  await w.save()
}

/* ───────────────────────── month ranges (India time) ───────────────────────── */

/** "2026-11" → [start, end) as UTC instants for that month in IST. */
export function monthRange(ym: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(ym)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  if (mo < 1 || mo > 12) return null
  const start = new Date(Date.UTC(y, mo - 1, 1) - 5.5 * HOUR)
  const end = new Date(Date.UTC(mo === 12 ? y + 1 : y, mo === 12 ? 0 : mo, 1) - 5.5 * HOUR)
  return { start, end }
}

export const currentMonth = () => {
  const ist = new Date(Date.now() + 5.5 * HOUR)
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`
}

/* ───────────────────────── signed links for bill QR codes ───────────────────────── */

export function invoiceToken(orderId: string) {
  return crypto
    .createHmac('sha256', process.env.AUTH_SECRET || 'lazzatbits')
    .update(`invoice:${orderId}`)
    .digest('hex')
    .slice(0, 20)
}

export function checkInvoiceToken(orderId: string, token: string) {
  const want = invoiceToken(orderId)
  return token.length === want.length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(token))
}

export const siteUrl = () => (process.env.NEXT_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')

/* ───────────────────────── order hooks ───────────────────────── */

/**
 * Call after any admin / delivery change to an order:
 *  - paid (online verified, or COD collected at delivery) → wallet credit
 *  - cancelled after an online payment → automatic full refund through Razorpay
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function afterOrderUpdate(order: any, prevStatus?: string) {
  try {
    if (order.isPaid && order.status !== 'cancelled') await recordSale(order)
    if (order.status === 'cancelled' && prevStatus !== 'cancelled' && order.isPaid && order.paymentMethod === 'online') {
      const left = r2(Number(order.totalAmount) - Number(order.refundedAmount ?? 0))
      if (left > 0) {
        const res = await refundOrder({ orderId: String(order._id), amount: left, key: `cancel:${order._id}`, reason: 'Order cancelled' })
        if (!res.ok) console.error('[finance] cancel refund failed:', res.message)
        return res
      }
    }
  } catch (e) {
    console.error('[finance] afterOrderUpdate', e)
  }
  return null
}
