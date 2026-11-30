import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import Order from '@/models/order.model'
import { LedgerEntry, ReturnRequest, Withdrawal } from '@/models/finance.models'
import { getSettings, gstBreakup, monthRange, r2, syncLedger, walletSummary, type Settings } from '@/lib/finance'

type LeanOrder = {
  _id: mongoose.Types.ObjectId
  userId: string
  items: { name: string; price: number; quantity: number; unit: string }[]
  totalAmount: number
  subtotal?: number
  deliveryFee?: number
  discount?: number
  couponCode?: string | null
  paymentMethod: 'cod' | 'online'
  isPaid: boolean
  paidAt?: Date
  status: string
  invoiceNo?: string
  refundedAmount?: number
  refundStatus?: string
  returnStatus?: string | null
  razorpayPaymentId?: string
  address?: { fullName?: string; mobile?: string; state?: string; city?: string }
  createdAt: Date
}

const itemsTotal = (o: LeanOrder) => r2(o.subtotal ?? o.items.reduce((n, i) => n + i.price * i.quantity, 0))

/** Money parts of one order, for reports. Older orders without stored fees are derived. */
export function orderMoney(o: LeanOrder, s: Settings) {
  const items = itemsTotal(o)
  const discount = r2(o.discount ?? 0)
  const delivery = o.deliveryFee != null ? r2(o.deliveryFee) : Math.max(0, r2(o.totalAmount - items + discount))
  const gst = gstBreakup(o.totalAmount, s, o.address?.state)
  return { items, discount, delivery, total: r2(o.totalAmount), ...gst }
}

/* ───────────────────────── dashboard overview ───────────────────────── */

export async function financeOverview() {
  await connectDB()
  await syncLedger()
  const s = await getSettings()

  const [wallet, orders, openReturns, pendingWithdrawals] = await Promise.all([
    walletSummary(),
    Order.find(
      {},
      'totalAmount subtotal deliveryFee discount paymentMethod isPaid status refundedAmount address.state items.price items.quantity createdAt paidAt',
    ).lean<LeanOrder[]>(),
    ReturnRequest.countDocuments({ status: { $in: ['requested', 'approved', 'picked_up', 'received'] } }),
    Withdrawal.countDocuments({ status: { $in: ['requested', 'processing'] } }),
  ])

  const t = {
    gross: 0,
    paidCount: 0,
    online: 0,
    onlineCount: 0,
    cod: 0,
    codCount: 0,
    pendingCod: 0,
    pendingCodCount: 0,
    unpaidOnlineCount: 0,
    refunds: 0,
    deliveryFees: 0,
    discounts: 0,
    gst: 0,
    cancelledCount: 0,
  }
  for (const o of orders) {
    if (o.status === 'cancelled') {
      t.cancelledCount++
      // a paid-then-cancelled order counts only through its refund
      if (o.isPaid) {
        t.gross += o.totalAmount
        if (o.paymentMethod === 'online') t.online += o.totalAmount
        else t.cod += o.totalAmount
      }
      t.refunds += o.refundedAmount ?? 0
      continue
    }
    if (o.isPaid) {
      const m = orderMoney(o, s)
      t.gross += o.totalAmount
      t.paidCount++
      t.deliveryFees += m.delivery
      t.discounts += m.discount
      t.gst += m.tax
      if (o.paymentMethod === 'online') {
        t.online += o.totalAmount
        t.onlineCount++
      } else {
        t.cod += o.totalAmount
        t.codCount++
      }
    } else if (o.paymentMethod === 'cod') {
      t.pendingCod += o.totalAmount
      t.pendingCodCount++
    } else {
      t.unpaidOnlineCount++
    }
    t.refunds += o.refundedAmount ?? 0
  }

  // last 12 months (IST): money in vs refunds, from the ledger
  const months: { month: string; sales: number; refunds: number }[] = []
  const now = new Date(Date.now() + 5.5 * 3600_000)
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    months.push({ month: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`, sales: 0, refunds: 0 })
  }
  const first = monthRange(months[0].month)!.start
  const entries = await LedgerEntry.find({ at: { $gte: first }, kind: { $in: ['sale', 'refund'] } }, 'kind amount at').lean<
    { kind: string; amount: number; at: Date }[]
  >()
  for (const e of entries) {
    const ist = new Date(new Date(e.at).getTime() + 5.5 * 3600_000)
    const key = `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`
    const m = months.find((x) => x.month === key)
    if (!m) continue
    if (e.kind === 'sale') m.sales += e.amount
    else m.refunds += e.amount
  }

  const round = <T extends Record<string, number>>(o: T) =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r2(v)])) as T

  return {
    totals: { ...round(t), net: r2(t.gross - t.refunds) },
    wallet,
    months: months.map((m) => ({ ...m, sales: r2(m.sales), refunds: r2(m.refunds) })),
    openReturns,
    pendingWithdrawals,
    settings: { holdHours: s.holdHours, gstin: s.gstin, bankReady: !!(s.bankAccountNumber && s.bankIfsc && s.bankAccountName) },
  }
}

/* ───────────────────────── monthly statement (earning slip) ───────────────────────── */

export async function buildStatement(ym: string) {
  const range = monthRange(ym)
  if (!range) return null
  await connectDB()
  await syncLedger()
  const s = await getSettings()
  const { start, end } = range

  const [entries, before] = await Promise.all([
    LedgerEntry.find({ at: { $gte: start, $lt: end } }).sort({ at: 1 }).lean<
      { kind: string; direction: string; amount: number; method?: string; order?: mongoose.Types.ObjectId; ref?: string; at: Date; note?: string }[]
    >(),
    LedgerEntry.aggregate([
      { $match: { at: { $lt: start } } },
      { $group: { _id: '$direction', sum: { $sum: '$amount' } } },
    ]),
  ])
  const opening = r2(
    (before.find((b) => b._id === 'credit')?.sum ?? 0) - (before.find((b) => b._id === 'debit')?.sum ?? 0),
  )

  const orderIds = [...new Set(entries.filter((e) => e.order).map((e) => String(e.order)))]
  const orders = await Order.find({ _id: { $in: orderIds } }).lean<LeanOrder[]>()
  const byId = new Map(orders.map((o) => [String(o._id), o]))

  const sales: {
    date: Date
    invoiceNo: string
    orderCode: string
    orderId: string
    customer: string
    method: 'online' | 'cod'
    items: number
    discount: number
    delivery: number
    taxable: number
    cgst: number
    sgst: number
    igst: number
    total: number
  }[] = []
  const refunds: { date: Date; orderCode: string; orderId: string; method: string; ref?: string; amount: number; note?: string }[] = []
  const withdrawals: { date: Date; amount: number; kind: 'out' | 'back'; ref?: string; note?: string }[] = []

  for (const e of entries) {
    const o = e.order ? byId.get(String(e.order)) : undefined
    const code = o ? String(o._id).slice(-6).toUpperCase() : ''
    if (e.kind === 'sale' && o) {
      const m = orderMoney(o, s)
      sales.push({
        date: e.at,
        invoiceNo: o.invoiceNo || '—',
        orderCode: code,
        orderId: String(o._id),
        customer: o.address?.fullName || 'Customer',
        method: o.paymentMethod,
        items: m.items,
        discount: m.discount,
        delivery: m.delivery,
        taxable: m.taxable,
        cgst: m.cgst,
        sgst: m.sgst,
        igst: m.igst,
        total: e.amount,
      })
    } else if (e.kind === 'refund') {
      refunds.push({ date: e.at, orderCode: code, orderId: o ? String(o._id) : '', method: e.method || 'manual', ref: e.ref, amount: e.amount, note: e.note })
    } else if (e.kind === 'withdrawal' || e.kind === 'withdrawal_reversal') {
      withdrawals.push({ date: e.at, amount: e.amount, kind: e.kind === 'withdrawal' ? 'out' : 'back', ref: e.ref, note: e.note })
    }
  }

  const sum = <T,>(list: T[], f: (x: T) => number) => r2(list.reduce((n, x) => n + f(x), 0))
  const grossSales = sum(sales, (x) => x.total)
  const refundTotal = sum(refunds, (x) => x.amount)
  const withdrawn = r2(sum(withdrawals.filter((w) => w.kind === 'out'), (w) => w.amount) - sum(withdrawals.filter((w) => w.kind === 'back'), (w) => w.amount))

  const totals = {
    orders: sales.length,
    grossSales,
    onlineSales: sum(sales.filter((x) => x.method === 'online'), (x) => x.total),
    codSales: sum(sales.filter((x) => x.method === 'cod'), (x) => x.total),
    itemsValue: sum(sales, (x) => x.items),
    discounts: sum(sales, (x) => x.discount),
    deliveryFees: sum(sales, (x) => x.delivery),
    taxable: sum(sales, (x) => x.taxable),
    cgst: sum(sales, (x) => x.cgst),
    sgst: sum(sales, (x) => x.sgst),
    igst: sum(sales, (x) => x.igst),
    refunds: refundTotal,
    netEarning: r2(grossSales - refundTotal),
    withdrawn,
    opening,
    closing: r2(opening + grossSales - refundTotal - withdrawn),
  }

  return { month: ym, start, end, settings: s, sales, refunds, withdrawals, totals }
}

export type Statement = NonNullable<Awaited<ReturnType<typeof buildStatement>>>

/** Same statement as CSV for Excel / a CA. */
export function statementCsv(st: Statement) {
  const esc = (v: unknown) => {
    const t = String(v ?? '')
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const d = (x: Date) => new Date(x).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })
  const rows: unknown[][] = [
    [`${st.settings.businessName} — statement for ${st.month}`],
    [],
    ['SALES'],
    ['Date', 'Invoice', 'Order', 'Customer', 'Payment', 'Items', 'Discount', 'Delivery', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total'],
    ...st.sales.map((x) => [d(x.date), x.invoiceNo, x.orderCode, x.customer, x.method.toUpperCase(), x.items, x.discount, x.delivery, x.taxable, x.cgst, x.sgst, x.igst, x.total]),
    [],
    ['REFUNDS'],
    ['Date', 'Order', 'Method', 'Reference', 'Amount', 'Note'],
    ...st.refunds.map((x) => [d(x.date), x.orderCode, x.method, x.ref, x.amount, x.note]),
    [],
    ['WITHDRAWALS'],
    ['Date', 'Type', 'Amount', 'Note'],
    ...st.withdrawals.map((x) => [d(x.date), x.kind === 'out' ? 'To bank' : 'Returned to wallet', x.amount, x.note]),
    [],
    ['SUMMARY'],
    ...Object.entries(st.totals).map(([k, v]) => [k, v]),
  ]
  return '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n')
}
