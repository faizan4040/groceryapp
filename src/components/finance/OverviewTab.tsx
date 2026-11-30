'use client'

import { useState } from 'react'
import {
  AlertCircle, ArrowDownToLine, Banknote, Clock, CreditCard, IndianRupee, PackageX, Percent, RotateCcw, Truck, Wallet,
} from 'lucide-react'
import { Card, Stat, inr, when } from './ui'

export type Overview = {
  totals: {
    gross: number
    net: number
    paidCount: number
    online: number
    onlineCount: number
    cod: number
    codCount: number
    pendingCod: number
    pendingCodCount: number
    unpaidOnlineCount: number
    refunds: number
    deliveryFees: number
    discounts: number
    gst: number
    cancelledCount: number
  }
  wallet: {
    balance: number
    available: number
    onHold: number
    refunds: number
    withdrawn: number
    nextRelease: { at: string; amount: number } | null
  }
  months: { month: string; sales: number; refunds: number }[]
  openReturns: number
  pendingWithdrawals: number
  payoutsConfigured: boolean
  settings: { holdHours: number; gstin: string; bankReady: boolean }
}

export default function OverviewTab({ data, go }: { data: Overview; go: (tab: string) => void }) {
  const t = data.totals
  const w = data.wallet
  return (
    <div className="space-y-6">
      {/* alerts */}
      {(data.openReturns > 0 || !data.settings.bankReady || data.pendingWithdrawals > 0) && (
        <div className="flex flex-col gap-2">
          {data.openReturns > 0 && (
            <Alert onClick={() => go('returns')}>
              {data.openReturns} return request{data.openReturns === 1 ? '' : 's'} need your attention
            </Alert>
          )}
          {data.pendingWithdrawals > 0 && (
            <Alert onClick={() => go('wallet')}>{data.pendingWithdrawals} withdrawal{data.pendingWithdrawals === 1 ? ' is' : 's are'} still in progress</Alert>
          )}
          {!data.settings.bankReady && <Alert onClick={() => go('settings')}>Add your bank account in Settings to withdraw money</Alert>}
        </div>
      )}

      {/* headline */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={IndianRupee} tone="brand" label="Total earning (net)" value={inr(t.net)} sub={`${inr(t.gross)} received − ${inr(t.refunds)} refunded`} />
        <Stat icon={CreditCard} label="Online payments" value={inr(t.online)} sub={`${t.onlineCount} paid order${t.onlineCount === 1 ? '' : 's'}`} />
        <Stat icon={Banknote} label="Cash on delivery" value={inr(t.cod)} sub={`${t.codCount} collected`} />
        <Stat
          icon={Clock}
          tone="warn"
          label="Pending (COD to collect)"
          value={inr(t.pendingCod)}
          sub={`${t.pendingCodCount} order${t.pendingCodCount === 1 ? '' : 's'}${t.unpaidOnlineCount ? ` · ${t.unpaidOnlineCount} online not completed` : ''}`}
        />
      </div>

      {/* wallet strip */}
      <Card className="grid gap-5 bg-gradient-to-br from-gray-900 to-gray-800 text-white sm:grid-cols-[1.3fr_1fr_1fr_auto] sm:items-center">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-white/50">
            <Wallet className="h-3.5 w-3.5" /> Withdrawable now
          </p>
          <p className="mt-1 text-3xl font-black">{inr(w.available)}</p>
          <p className="text-xs text-white/50">Money is held {data.settings.holdHours} h after each payment</p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/50">On hold</p>
          <p className="mt-1 text-lg font-bold">{inr(w.onHold)}</p>
          {w.nextRelease && (
            <p className="text-xs text-white/50">
              {inr(w.nextRelease.amount)} frees up {when(w.nextRelease.at, true)}
            </p>
          )}
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/50">Sent to bank</p>
          <p className="mt-1 text-lg font-bold">{inr(w.withdrawn)}</p>
        </div>
        <button onClick={() => go('wallet')} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F2541B] px-4 py-2.5 text-sm font-bold hover:bg-[#D9430E]">
          <ArrowDownToLine className="h-4 w-4" /> Withdraw
        </button>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <MonthlyChart months={data.months} />
        <Card>
          <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-gray-400">Where the money came from</p>
          <dl className="space-y-2.5 text-sm">
            <Line icon={Truck} k="Delivery charges collected" v={inr(t.deliveryFees)} />
            <Line icon={Percent} k="Coupon discounts given" v={`− ${inr(t.discounts)}`} />
            <Line icon={RotateCcw} k="Refunds" v={`− ${inr(t.refunds)}`} />
            <Line icon={PackageX} k="Cancelled orders" v={String(t.cancelledCount)} />
            {data.settings.gstin && <Line icon={IndianRupee} k="GST included in sales" v={inr(t.gst)} />}
          </dl>
          <button onClick={() => go('statements')} className="mt-5 w-full rounded-xl border border-gray-200 py-2 text-sm font-semibold text-gray-700 hover:border-gray-900">
            Monthly statements →
          </button>
        </Card>
      </div>
    </div>
  )
}

function Alert({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-left text-sm font-medium text-amber-800 hover:border-amber-300">
      <AlertCircle className="h-4 w-4 shrink-0" /> {children} <span className="ml-auto font-bold">→</span>
    </button>
  )
}

function Line({ icon: Icon, k, v }: { icon: React.ElementType; k: string; v: string }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="h-4 w-4 text-gray-300" />
      <dt className="text-gray-500">{k}</dt>
      <dd className="ml-auto font-semibold text-gray-900">{v}</dd>
    </div>
  )
}

/* Sales received per month — one series, so no legend; refunds show in the tooltip and the Statements table. */
function MonthlyChart({ months }: { months: Overview['months'] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...months.map((m) => m.sales))
  const label = (ym: string, long = false) =>
    new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', ...(long ? { year: 'numeric' } : {}), timeZone: 'UTC' })
  const total = months.reduce((n, m) => n + m.sales, 0)
  const h = hover != null ? months[hover] : null

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-bold text-gray-900">Sales received per month</p>
        <p className="text-xs text-gray-500">Last 12 months · {inr(total)}</p>
      </div>
      <div className="relative mt-4" onMouseLeave={() => setHover(null)}>
        {/* tooltip */}
        {h && (
          <div
            className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs shadow-lg"
            style={{ left: `${((hover! + 0.5) / months.length) * 100}%` }}
          >
            <p className="font-bold text-gray-900">{label(h.month, true)}</p>
            <p className="text-gray-600">Sales {inr(h.sales)}</p>
            <p className="text-gray-600">Refunds {inr(h.refunds)}</p>
            <p className="font-semibold text-gray-900">Net {inr(h.sales - h.refunds)}</p>
          </div>
        )}
        <div className="flex h-44 items-end gap-[2px] border-b border-gray-200" role="img" aria-label="Bar chart of sales received in each of the last 12 months">
          {months.map((m, i) => (
            <button
              key={m.month}
              type="button"
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              aria-label={`${label(m.month, true)}: sales ${inr(m.sales)}, refunds ${inr(m.refunds)}`}
              className="group flex h-full flex-1 items-end justify-center"
            >
              <span
                className={`block w-full max-w-7 rounded-t-[4px] transition-colors ${hover === i ? 'bg-[#D9430E]' : 'bg-[#F2541B]'}`}
                style={{ height: m.sales > 0 ? `${Math.max(2, (m.sales / max) * 100)}%` : '0%' }}
              />
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex gap-[2px]">
          {months.map((m, i) => (
            <span key={m.month} className={`flex-1 text-center text-[10px] ${hover === i ? 'font-bold text-gray-900' : 'text-gray-400'}`}>
              {label(m.month)}
            </span>
          ))}
        </div>
      </div>
    </Card>
  )
}
