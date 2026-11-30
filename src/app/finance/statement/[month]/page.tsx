import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { isAdmin } from '@/lib/requireAdmin'
import { buildStatement } from '@/lib/financeReports'
import { currentMonth, r2 } from '@/lib/finance'
import PrintBar from '@/components/finance/PrintBar'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Earning statement', robots: { index: false } }

const inr = (n: number) => `₹${r2(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (d: Date) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' })

function shift(ym: string, by: number) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + by, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

export default async function StatementPage({ params }: { params: Promise<{ month: string }> }) {
  if (!(await isAdmin())) redirect('/login')
  const { month } = await params
  const st = await buildStatement(month)
  if (!st) notFound()

  const { totals: t, settings: s } = st
  const label = new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const isFuture = month > currentMonth()
  const hasGst = !!s.gstin

  return (
    <div className="min-h-screen bg-[#F6F4F0] print:bg-white">
      <PrintBar
        backHref="/admin/payments?tab=statements"
        backLabel="Finance"
        csvHref={`/api/admin/finance/statement?month=${month}&format=csv`}
        fileName={`Earning-statement-${month}`}
      />

      <main className="mx-auto max-w-[860px] space-y-4 p-4 print:max-w-none print:p-0">
        {/* month switcher */}
        <nav className="flex items-center justify-between print:hidden">
          <Link href={`/finance/statement/${shift(month, -1)}`} className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold text-neutral-600 hover:bg-white">
            <ChevronLeft size={16} /> {shift(month, -1)}
          </Link>
          <span className="text-sm font-bold text-neutral-800">{label}</span>
          {month < currentMonth() ? (
            <Link href={`/finance/statement/${shift(month, 1)}`} className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold text-neutral-600 hover:bg-white">
              {shift(month, 1)} <ChevronRight size={16} />
            </Link>
          ) : (
            <span className="w-20" />
          )}
        </nav>

        <article className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-10 print:rounded-none print:border-0 print:p-0 print:shadow-none">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-6">
            <div>
              <p className="text-2xl font-extrabold tracking-tight text-neutral-900">{s.businessName}</p>
              {s.address && <p className="mt-1 text-sm text-neutral-600">{s.address}{s.state ? `, ${s.state}` : ''}</p>}
              {s.gstin && <p className="text-sm font-semibold text-neutral-800">GSTIN: {s.gstin}</p>}
            </div>
            <div className="text-right">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#F2541B]">Earning statement</p>
              <p className="mt-1 text-lg font-bold text-neutral-900">{label}</p>
              <p className="text-xs text-neutral-500">
                Generated {new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}
              </p>
            </div>
          </header>

          {isFuture && <p className="mt-6 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">This month hasn’t started yet.</p>}

          {/* headline numbers */}
          <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Gross sales" value={inr(t.grossSales)} sub={`${t.orders} order${t.orders === 1 ? '' : 's'}`} />
            <Stat label="Refunds" value={`− ${inr(t.refunds)}`} sub={`${st.refunds.length} refund${st.refunds.length === 1 ? '' : 's'}`} />
            <Stat label="Net earning" value={inr(t.netEarning)} strong />
            <Stat label="Sent to bank" value={inr(t.withdrawn)} />
          </section>

          {/* summary like a CA would lay it out */}
          <section className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <H>Sales breakup</H>
              <dl className="space-y-1.5 text-sm">
                <Row k="Online payments" v={inr(t.onlineSales)} />
                <Row k="Cash on delivery" v={inr(t.codSales)} />
                <Row k="Items value" v={inr(t.itemsValue)} />
                <Row k="Coupon discounts" v={`− ${inr(t.discounts)}`} />
                <Row k="Delivery charges collected" v={inr(t.deliveryFees)} />
                <Row k="Gross sales" v={inr(t.grossSales)} bold />
              </dl>
            </div>
            <div>
              <H>Wallet movement</H>
              <dl className="space-y-1.5 text-sm">
                <Row k="Opening balance" v={inr(t.opening)} />
                <Row k="+ Sales received" v={inr(t.grossSales)} />
                <Row k="− Refunds" v={inr(t.refunds)} />
                <Row k="− Withdrawn to bank" v={inr(t.withdrawn)} />
                <Row k="Closing balance" v={inr(t.closing)} bold />
              </dl>
              {hasGst && (
                <>
                  <H className="mt-5">GST collected (included in sales)</H>
                  <dl className="space-y-1.5 text-sm">
                    <Row k="Taxable value" v={inr(t.taxable)} />
                    <Row k="CGST" v={inr(t.cgst)} />
                    <Row k="SGST" v={inr(t.sgst)} />
                    <Row k="IGST" v={inr(t.igst)} />
                    <Row k="Total GST" v={inr(t.cgst + t.sgst + t.igst)} bold />
                  </dl>
                </>
              )}
            </div>
          </section>

          {/* sales register */}
          <section className="mt-8">
            <H>Sales register</H>
            {st.sales.length === 0 ? (
              <Empty>No sales this month.</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 text-left uppercase tracking-wider text-neutral-400">
                      <th className="py-2 pr-2">Date</th>
                      <th className="py-2 pr-2">Invoice</th>
                      <th className="py-2 pr-2">Customer</th>
                      <th className="py-2 pr-2">Mode</th>
                      <th className="py-2 pr-2 text-right">Delivery</th>
                      {hasGst && <th className="py-2 pr-2 text-right">GST</th>}
                      <th className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {st.sales.map((x) => (
                      <tr key={x.orderId} className="border-b border-neutral-100">
                        <td className="py-2 pr-2">{day(x.date)}</td>
                        <td className="py-2 pr-2">
                          <Link href={`/invoice/${x.orderId}`} className="font-medium text-neutral-900 hover:text-[#F2541B]">{x.invoiceNo}</Link>
                        </td>
                        <td className="py-2 pr-2">{x.customer}</td>
                        <td className="py-2 pr-2">{x.method === 'online' ? 'Online' : 'COD'}</td>
                        <td className="py-2 pr-2 text-right">{inr(x.delivery)}</td>
                        {hasGst && <td className="py-2 pr-2 text-right">{inr(x.cgst + x.sgst + x.igst)}</td>}
                        <td className="py-2 text-right font-semibold">{inr(x.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* refunds */}
          <section className="mt-8">
            <H>Refunds</H>
            {st.refunds.length === 0 ? (
              <Empty>No refunds this month.</Empty>
            ) : (
              <table className="w-full text-xs">
                <tbody>
                  {st.refunds.map((x, i) => (
                    <tr key={i} className="border-b border-neutral-100">
                      <td className="py-2 pr-2">{day(x.date)}</td>
                      <td className="py-2 pr-2">#{x.orderCode}</td>
                      <td className="py-2 pr-2">{x.note}</td>
                      <td className="py-2 pr-2 text-neutral-500">{x.method === 'razorpay' ? 'Razorpay' : 'Manual'}{x.ref ? ` · ${x.ref}` : ''}</td>
                      <td className="py-2 text-right font-semibold">− {inr(x.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* withdrawals */}
          <section className="mt-8">
            <H>Bank withdrawals</H>
            {st.withdrawals.length === 0 ? (
              <Empty>No withdrawals this month.</Empty>
            ) : (
              <table className="w-full text-xs">
                <tbody>
                  {st.withdrawals.map((x, i) => (
                    <tr key={i} className="border-b border-neutral-100">
                      <td className="py-2 pr-2">{day(x.date)}</td>
                      <td className="py-2 pr-2">{x.kind === 'out' ? 'Sent to bank' : 'Returned to wallet'}</td>
                      <td className="py-2 pr-2 text-neutral-500">{x.note}</td>
                      <td className="py-2 text-right font-semibold">{x.kind === 'out' ? '− ' : '+ '}{inr(x.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <footer className="mt-10 border-t border-neutral-200 pt-4 text-center text-[11px] text-neutral-400">
            Computer-generated statement from {s.businessName}. Sales are counted when the payment is received (online) or collected (cash on delivery).
          </footer>
        </article>
      </main>
    </div>
  )
}

function H({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <h2 className={`mb-2 text-[11px] font-bold uppercase tracking-widest text-neutral-400 ${className}`}>{children}</h2>
}
function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-neutral-50 p-3 text-sm text-neutral-400">{children}</p>
}
function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${bold ? 'border-t border-neutral-200 pt-1.5 font-bold text-neutral-900' : ''}`}>
      <dt className={bold ? '' : 'text-neutral-500'}>{k}</dt>
      <dd className="text-right">{v}</dd>
    </div>
  )
}
function Stat({ label, value, sub, strong }: { label: string; value: string; sub?: string; strong?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${strong ? 'border-[#F2541B]/30 bg-[#FFF1EA]' : 'border-neutral-200'}`}>
      <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">{label}</p>
      <p className={`mt-1 text-lg font-bold ${strong ? 'text-[#D9430E]' : 'text-neutral-900'}`}>{value}</p>
      {sub && <p className="text-[11px] text-neutral-500">{sub}</p>}
    </div>
  )
}
