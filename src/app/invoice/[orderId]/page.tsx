import { notFound } from 'next/navigation'
import mongoose from 'mongoose'
import QRCode from 'qrcode'
import type { Metadata } from 'next'
import { auth } from '@/auth'
import connectDB from '@/lib/db'
import Order from '@/models/order.model'
import User from '@/models/user.models'
import PrintBar from '@/components/finance/PrintBar'
import { ensureInvoiceNo, checkInvoiceToken, getSettings, gstBreakup, invoiceToken, r2, siteUrl } from '@/lib/finance'
import { rupeesInWords } from '@/lib/moneyWords'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Invoice', robots: { index: false } }

type Item = { name: string; price: number; quantity: number; unit: string; variant?: string }
type O = {
  _id: mongoose.Types.ObjectId
  userId: string
  items: Item[]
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
  invoiceDate?: Date
  refundedAmount?: number
  razorpayPaymentId?: string
  address: { fullName: string; mobile: string; fullAddress: string; city?: string; state?: string; pincode?: string }
  createdAt: Date
}

const inr = (n: number) => `₹${r2(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const date = (d?: Date) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '—')

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>
  searchParams: Promise<{ t?: string }>
}) {
  const { orderId } = await params
  const { t } = await searchParams
  if (!mongoose.Types.ObjectId.isValid(orderId)) notFound()

  await connectDB()
  const order = await Order.findById(orderId).lean<O>()
  if (!order) notFound()

  // who is looking? admin or the customer who placed it see the full bill;
  // anyone scanning the QR (signed link) sees a short "this bill is genuine" check
  const session = await auth()
  let full = false
  let isAdminViewer = false
  if (session?.user?.email) {
    const me = await User.findOne({ email: session.user.email }, '_id role').lean<{ _id: unknown; role?: string }>()
    isAdminViewer = me?.role === 'admin'
    full = isAdminViewer || String(me?._id) === String(order.userId)
  }
  const verified = !!t && checkInvoiceToken(orderId, t)
  if (!full && !verified) notFound()

  const s = await getSettings()
  const invoiceNo = order.invoiceNo || (await ensureInvoiceNo(order))
  const code = orderId.slice(-6).toUpperCase()
  const verifyUrl = `${siteUrl()}/invoice/${orderId}?t=${invoiceToken(orderId)}`
  const verifyQr = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 220, color: { dark: '#1a1a1a', light: '#ffffff' } })

  const itemsTotal = r2(order.subtotal ?? order.items.reduce((n, i) => n + i.price * i.quantity, 0))
  const discount = r2(order.discount ?? 0)
  const delivery = order.deliveryFee != null ? r2(order.deliveryFee) : Math.max(0, r2(order.totalAmount - itemsTotal + discount))
  const tax = gstBreakup(order.totalAmount, s, order.address?.state)
  const refunded = r2(order.refundedAmount ?? 0)
  const cancelled = order.status === 'cancelled'
  const paidLabel = cancelled
    ? refunded > 0 ? 'Cancelled · refunded' : 'Cancelled'
    : order.isPaid
      ? order.paymentMethod === 'online' ? 'Paid online' : 'Paid · cash on delivery'
      : order.paymentMethod === 'cod' ? 'Due · cash on delivery' : 'Payment pending'

  // unpaid cash order → let the customer scan & pay by UPI
  const upiQr =
    !order.isPaid && !cancelled && order.paymentMethod === 'cod' && s.upiId
      ? await QRCode.toDataURL(
          `upi://pay?pa=${encodeURIComponent(s.upiId)}&pn=${encodeURIComponent(s.businessName)}&am=${order.totalAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Order ${code}`)}`,
          { margin: 1, width: 220 },
        )
      : null

  /* ── QR scan by someone else: verification card only ── */
  if (!full) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F6F4F0] p-4">
        <div className="w-full max-w-sm rounded-3xl border border-neutral-200 bg-white p-6 text-center shadow-sm">
          <p className="text-xs font-bold uppercase tracking-widest text-[#F2541B]">Genuine bill</p>
          <h1 className="mt-2 text-xl font-bold text-neutral-900">{s.businessName}</h1>
          <dl className="mt-5 space-y-2 text-left text-sm">
            <Row k="Invoice no." v={invoiceNo} />
            <Row k="Order" v={`#${code}`} />
            <Row k="Date" v={date(order.invoiceDate ?? order.createdAt)} />
            <Row k="Amount" v={inr(order.totalAmount)} />
            <Row k="Status" v={paidLabel} />
          </dl>
          <p className="mt-5 text-xs text-neutral-400">Issued by {s.businessName}{s.gstin ? ` · GSTIN ${s.gstin}` : ''}</p>
        </div>
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-[#F6F4F0] print:bg-white">
      <PrintBar
        backHref={isAdminViewer ? '/admin/payments' : '/user/my-orders'}
        backLabel={isAdminViewer ? 'Finance' : 'My orders'}
        fileName={`Invoice-${invoiceNo.replace(/\//g, '-')}`}
      />

      <main className="mx-auto max-w-[860px] p-4 print:max-w-none print:p-0">
        <article className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-10 print:rounded-none print:border-0 print:p-0 print:shadow-none">
          {/* header */}
          <header className="flex flex-wrap items-start justify-between gap-6 border-b border-neutral-200 pb-6">
            <div className="max-w-[60%] min-w-[220px]">
              <p className="text-2xl font-extrabold tracking-tight text-neutral-900">{s.businessName}</p>
              {s.address && <p className="mt-1 whitespace-pre-line text-sm text-neutral-600">{s.address}{s.state ? `, ${s.state}` : ''}</p>}
              <p className="mt-1 text-sm text-neutral-600">{[s.phone, s.email].filter(Boolean).join(' · ')}</p>
              {s.gstin && <p className="mt-1 text-sm font-semibold text-neutral-800">GSTIN: {s.gstin}</p>}
            </div>
            <div className="text-right">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#F2541B]">{s.gstin ? 'Tax Invoice' : 'Invoice'}</p>
              <p className="mt-1 text-lg font-bold text-neutral-900">{invoiceNo}</p>
              <p className="text-sm text-neutral-500">Date: {date(order.invoiceDate ?? order.createdAt)}</p>
              <p className="text-sm text-neutral-500">Order: #{code}</p>
              <span
                className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-bold ${
                  cancelled ? 'bg-red-50 text-red-600' : order.isPaid ? 'bg-[#FFF1EA] text-[#D9430E]' : 'bg-amber-50 text-amber-700'
                }`}
              >
                {paidLabel}
              </span>
            </div>
          </header>

          {/* parties */}
          <section className="grid gap-6 border-b border-neutral-200 py-6 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">Bill to / Ship to</p>
              <p className="mt-1 font-semibold text-neutral-900">{order.address.fullName}</p>
              <p className="text-sm text-neutral-600">{order.address.fullAddress}</p>
              <p className="text-sm text-neutral-600">{[order.address.city, order.address.state, order.address.pincode].filter(Boolean).join(', ')}</p>
              <p className="text-sm text-neutral-600">Mobile: {order.address.mobile}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">Payment</p>
              <p className="mt-1 text-sm text-neutral-700">{order.paymentMethod === 'online' ? 'Online (Razorpay)' : 'Cash on delivery'}</p>
              {order.razorpayPaymentId && <p className="text-xs text-neutral-500">Txn: {order.razorpayPaymentId}</p>}
              {order.paidAt && <p className="text-xs text-neutral-500">Paid on {date(order.paidAt)}</p>}
              {s.gstin && <p className="mt-1 text-xs text-neutral-500">Place of supply: {order.address.state || s.state || '—'}</p>}
            </div>
          </section>

          {/* items */}
          <div className="overflow-x-auto">
            <table className="mt-6 w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-[11px] uppercase tracking-wider text-neutral-400">
                  <th className="py-2 pr-2 font-bold">#</th>
                  <th className="py-2 pr-2 font-bold">Item</th>
                  <th className="py-2 pr-2 text-right font-bold">Qty</th>
                  <th className="py-2 pr-2 text-right font-bold">Rate</th>
                  <th className="py-2 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((it, i) => (
                  <tr key={i} className="border-b border-neutral-100">
                    <td className="py-2.5 pr-2 text-neutral-400">{i + 1}</td>
                    <td className="py-2.5 pr-2">
                      <p className="font-medium text-neutral-900">{it.name}</p>
                      <p className="text-xs text-neutral-500">{it.variant || it.unit}</p>
                    </td>
                    <td className="py-2.5 pr-2 text-right">{it.quantity}</td>
                    <td className="py-2.5 pr-2 text-right">{inr(it.price)}</td>
                    <td className="py-2.5 text-right font-medium">{inr(it.price * it.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* totals + QR */}
          <section className="mt-6 grid gap-6 sm:grid-cols-[1fr_300px]">
            <div className="order-2 flex flex-wrap items-start gap-5 sm:order-1">
              <figure className="text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={verifyQr} alt="QR code to verify this bill" className="h-28 w-28 rounded-lg border border-neutral-200" />
                <figcaption className="mt-1 text-[10px] text-neutral-500">Scan to verify bill</figcaption>
              </figure>
              {upiQr && (
                <figure className="text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={upiQr} alt="UPI QR code to pay" className="h-28 w-28 rounded-lg border border-neutral-200" />
                  <figcaption className="mt-1 text-[10px] text-neutral-500">Scan to pay {inr(order.totalAmount)} by UPI</figcaption>
                </figure>
              )}
              <div className="min-w-[200px] flex-1 text-xs text-neutral-500">
                <p className="font-semibold text-neutral-700">Amount in words</p>
                <p className="mt-0.5">{rupeesInWords(order.totalAmount)}</p>
                {s.gstin && <p className="mt-3">Prices include GST. This is a computer-generated invoice and needs no signature.</p>}
              </div>
            </div>

            <dl className="order-1 space-y-1.5 text-sm sm:order-2">
              <Row k="Items total" v={inr(itemsTotal)} />
              {discount > 0 && <Row k={`Discount${order.couponCode ? ` (${order.couponCode})` : ''}`} v={`− ${inr(discount)}`} />}
              <Row k="Delivery" v={delivery > 0 ? inr(delivery) : 'Free'} />
              {s.gstin && tax.rate > 0 && (
                <div className="space-y-1 border-t border-dashed border-neutral-200 pt-1.5 text-xs text-neutral-500">
                  <Row k="Taxable value" v={inr(tax.taxable)} />
                  {tax.igst > 0 ? (
                    <Row k={`IGST @ ${tax.rate}%`} v={inr(tax.igst)} />
                  ) : (
                    <>
                      <Row k={`CGST @ ${tax.rate / 2}%`} v={inr(tax.cgst)} />
                      <Row k={`SGST @ ${tax.rate / 2}%`} v={inr(tax.sgst)} />
                    </>
                  )}
                </div>
              )}
              <div className="flex justify-between border-t border-neutral-900 pt-2 text-base font-bold text-neutral-900">
                <dt>Grand total</dt>
                <dd>{inr(order.totalAmount)}</dd>
              </div>
              {refunded > 0 && <Row k="Refunded" v={`− ${inr(refunded)}`} />}
            </dl>
          </section>

          <footer className="mt-10 border-t border-neutral-200 pt-4 text-center text-xs text-neutral-400">
            Thank you for shopping with {s.businessName}!
          </footer>
        </article>
      </main>
    </div>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-neutral-500">{k}</dt>
      <dd className="text-right font-medium text-neutral-900">{v}</dd>
    </div>
  )
}
