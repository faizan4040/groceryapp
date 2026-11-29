'use client'

import React, { useId, useMemo, useState } from 'react'
import Link from 'next/link'
import { motion } from 'motion/react'
import {
  ArrowDown, ArrowUp, CalendarDays, ChefHat, Clock, Crown, Download, IndianRupee, Plus, ShoppingBag, Sparkles,
  TrendingUp, Trophy, UserPlus, Wallet, ChevronDown, PackageCheck, AlertTriangle,
} from 'lucide-react'
import type { DashboardData, Range } from '@/lib/adminDashboard'

/* ───────────────────────────── tokens ───────────────────────────── */
const ORANGE = '#F2541B'
const GREEN = '#16A34A'
const CAT_COLORS = ['#F2541B', '#F5B533', '#22A55A', '#8B5A3C', '#E0457B', '#5B6CF0', '#14B8A6', '#A3A3A3']
const RANGE_LABEL: Record<Range, string> = { today: 'Today', week: 'This Week', month: 'This Month' }

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : String(Math.round(n)))

/* smooth path through points (Catmull-Rom → cubic Bézier) */
function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return ''
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`
  }
  return d
}

const niceMax = (v: number) => {
  if (v <= 0) return 4
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 5 ? 5 : 10) * p
}

/* ───────────────────────────── small pieces ───────────────────────────── */

function Card({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay, ease: 'easeOut' }}
      className={`rounded-[20px] border border-neutral-100 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${className}`}
    >
      {children}
    </motion.section>
  )
}

function RangeSelect({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  return (
    <label className="relative inline-flex items-center">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as Range)}
        className="cursor-pointer appearance-none rounded-lg border border-neutral-200 bg-white py-1.5 pl-3 pr-7 text-xs font-medium text-neutral-700 focus:border-[#F2541B] focus:outline-none"
      >
        {(Object.keys(RANGE_LABEL) as Range[]).map((r) => <option key={r} value={r}>{RANGE_LABEL[r]}</option>)}
      </select>
      <ChevronDown size={13} className="pointer-events-none absolute right-2 text-neutral-500" />
    </label>
  )
}

function Change({ cur, prev }: { cur: number; prev: number }) {
  if (prev === 0 && cur === 0) return <span className="text-xs text-neutral-400">No change vs Yesterday</span>
  if (prev === 0) return <span className="text-xs font-semibold text-emerald-600">New today</span>
  const p = ((cur - prev) / prev) * 100
  const up = p >= 0
  return (
    <span className="text-xs text-neutral-500">
      <span className={`inline-flex items-center gap-0.5 font-semibold ${up ? 'text-emerald-600' : 'text-red-500'}`}>
        {up ? <ArrowUp size={12} /> : <ArrowDown size={12} />}{Math.abs(p).toFixed(1)}%
      </span>{' '}vs Yesterday
    </span>
  )
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const id = useId()
  const w = 90, h = 40
  const max = Math.max(...data, 1)
  const pts = data.map((v, i) => [(i / Math.max(data.length - 1, 1)) * w, h - 4 - (v / max) * (h - 8)] as [number, number])
  const line = smoothPath(pts)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-10 w-[90px]" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function KpiCard({ title, value, cur, prev, spark, Icon, color, tint, delay }: {
  title: string; value: string; cur: number; prev: number; spark: number[]; Icon: React.ElementType; color: string; tint: string; delay: number
}) {
  return (
    <Card delay={delay} className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ backgroundColor: tint, color }}><Icon size={18} /></span>
        <span className="text-sm font-medium text-neutral-600">{title}</span>
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className="text-[28px] font-bold leading-none tracking-tight text-neutral-900">{value}</span>
        <Sparkline data={spark} color={color} />
      </div>
      <Change cur={cur} prev={prev} />
    </Card>
  )
}

/* ───────────────────────────── trend chart ───────────────────────────── */

function TrendChart({ labels, revenue, orders }: { labels: string[]; revenue: number[]; orders: number[] }) {
  const gid = useId()
  const [hover, setHover] = useState<number | null>(null)
  const W = 640, H = 240, L = 44, R = 36, T = 16, B = 28
  const iw = W - L - R, ih = H - T - B
  const rMax = niceMax(Math.max(...revenue))
  const oMax = niceMax(Math.max(...orders))
  const x = (i: number) => L + (labels.length === 1 ? iw / 2 : (i / (labels.length - 1)) * iw)
  const yR = (v: number) => T + ih - (v / rMax) * ih
  const yO = (v: number) => T + ih - (v / oMax) * ih
  const rPts = revenue.map((v, i) => [x(i), yR(v)] as [number, number])
  const oPts = orders.map((v, i) => [x(i), yO(v)] as [number, number])
  const rLine = smoothPath(rPts), oLine = smoothPath(oPts)
  const step = Math.ceil(labels.length / 7)
  const ticks = [0, 0.25, 0.5, 0.75, 1]
  const peak = revenue.indexOf(Math.max(...revenue))
  const focus = hover ?? (revenue[peak] > 0 ? peak : null)

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-none select-none"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const px = ((e.clientX - r.left) / r.width) * W
          const i = Math.round(((px - L) / iw) * (labels.length - 1))
          setHover(Math.max(0, Math.min(labels.length - 1, i)))
        }}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label="Revenue and orders trend"
      >
        <defs>
          <linearGradient id={`${gid}r`} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={ORANGE} stopOpacity="0.28" /><stop offset="100%" stopColor={ORANGE} stopOpacity="0" /></linearGradient>
          <linearGradient id={`${gid}o`} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={GREEN} stopOpacity="0.25" /><stop offset="100%" stopColor={GREEN} stopOpacity="0" /></linearGradient>
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={T + ih - t * ih} y2={T + ih - t * ih} stroke="#EEE" strokeDasharray={t ? '3 4' : undefined} />
            <text x={L - 8} y={T + ih - t * ih + 4} textAnchor="end" className="fill-neutral-400 text-[10px]">{compact(rMax * t)}</text>
            <text x={W - R + 8} y={T + ih - t * ih + 4} className="fill-neutral-400 text-[10px]">{Math.round(oMax * t)}</text>
          </g>
        ))}
        {labels.map((l, i) => (i % step === 0 || i === labels.length - 1) && (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="fill-neutral-400 text-[10px]">{l}</text>
        ))}

        <motion.path key={`ra${rLine}`} d={`${rLine} L${x(labels.length - 1)},${T + ih} L${L},${T + ih} Z`} fill={`url(#${gid}r)`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
        <motion.path key={`oa${oLine}`} d={`${oLine} L${x(labels.length - 1)},${T + ih} L${L},${T + ih} Z`} fill={`url(#${gid}o)`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
        <motion.path key={`r${rLine}`} d={rLine} fill="none" stroke={ORANGE} strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: 'easeOut' }} />
        <motion.path key={`o${oLine}`} d={oLine} fill="none" stroke={GREEN} strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, delay: 0.1, ease: 'easeOut' }} />

        {focus !== null && (
          <g>
            <line x1={x(focus)} x2={x(focus)} y1={T} y2={T + ih} stroke="#D4D4D4" strokeDasharray="3 3" />
            <circle cx={x(focus)} cy={yR(revenue[focus])} r="5" fill="#fff" stroke={ORANGE} strokeWidth="2.5" />
            <circle cx={x(focus)} cy={yO(orders[focus])} r="5" fill="#fff" stroke={GREEN} strokeWidth="2.5" />
            <g transform={`translate(${Math.min(Math.max(x(focus), L + 30), W - R - 30)}, ${Math.max(yR(revenue[focus]) - 30, 4)})`}>
              <rect x="-30" y="0" width="60" height="20" rx="6" fill={ORANGE} />
              <text x="0" y="14" textAnchor="middle" className="fill-white text-[10px] font-semibold">{inr(revenue[focus])}</text>
            </g>
            <g transform={`translate(${x(focus)}, ${Math.min(yO(orders[focus]) + 10, T + ih - 20)})`}>
              <rect x="-14" y="0" width="28" height="18" rx="5" fill={GREEN} />
              <text x="0" y="13" textAnchor="middle" className="fill-white text-[10px] font-semibold">{orders[focus]}</text>
            </g>
          </g>
        )}
      </svg>
      {hover !== null && (
        <p className="pointer-events-none absolute right-2 top-0 rounded-md bg-neutral-900 px-2 py-1 text-[11px] text-white">{labels[hover]}</p>
      )}
    </div>
  )
}

/* ───────────────────────────── donut + gauge ───────────────────────────── */

function Donut({ slices, total }: { slices: { name: string; orders: number; color: string }[]; total: number }) {
  const R = 70, C = 2 * Math.PI * R
  let acc = 0
  return (
    <svg viewBox="0 0 200 200" className="h-44 w-44 shrink-0 -rotate-90" role="img" aria-label="Orders by category">
      <circle cx="100" cy="100" r={R} fill="none" stroke="#F3F3F3" strokeWidth="30" />
      {total > 0 && slices.map((s) => {
        const len = (s.orders / total) * C
        const el = (
          <motion.circle
            key={s.name}
            cx="100" cy="100" r={R} fill="none" stroke={s.color} strokeWidth="30"
            strokeDasharray={`${Math.max(len - 2, 0)} ${C}`}
            initial={{ strokeDashoffset: -acc + len }} animate={{ strokeDashoffset: -acc }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
        )
        acc += len
        return el
      })}
    </svg>
  )
}

function Gauge({ parts }: { parts: { value: number; color: string }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0)
  const R = 80, C = Math.PI * R
  let acc = 0
  return (
    <svg viewBox="0 0 200 110" className="mx-auto h-auto w-full max-w-[220px]" role="img" aria-label="Order status">
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#F3F3F3" strokeWidth="26" />
      {total > 0 && parts.map((p, i) => {
        const len = (p.value / total) * C
        const el = (
          <motion.path
            key={i} d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke={p.color} strokeWidth="26"
            strokeDasharray={`${Math.max(len - 1.5, 0)} ${C * 2}`}
            initial={{ strokeDashoffset: -acc + len }} animate={{ strokeDashoffset: -acc }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
        )
        acc += len
        return el
      })}
    </svg>
  )
}

/* ───────────────────────────── CSV report ───────────────────────────── */

function downloadReport(d: DashboardData, range: Range) {
  const rows: (string | number)[][] = [
    ['LazzatBits dashboard report', d.dateLabel],
    [],
    ['KPI (today)', 'Today', 'Yesterday'],
    ['Revenue', d.kpis.revenue.value, d.kpis.revenue.prev],
    ['Orders', d.kpis.orders.value, d.kpis.orders.prev],
    ['New customers', d.kpis.customers.value, d.kpis.customers.prev],
    ['Average order value', d.kpis.aov.value, d.kpis.aov.prev],
    [],
    [`Trend — ${RANGE_LABEL[range]}`, 'Revenue', 'Orders'],
    ...d.trend[range].labels.map((l, i) => [l, d.trend[range].revenue[i], d.trend[range].orders[i]]),
    [],
    [`Category — ${RANGE_LABEL[range]}`, 'Units'],
    ...d.categories[range].map((c) => [c.name, c.orders]),
    [],
    ['Top products (30 days)', 'Units', 'Revenue'],
    ...d.topProducts.map((p) => [p.name, p.qty, p.revenue]),
  ]
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `lazzatbits-report-${d.dateLabel.replace(/\s/g, '-')}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

/* ───────────────────────────── dashboard ───────────────────────────── */

export default function DashboardView({ data, name }: { data: DashboardData; name: string }) {
  const [trendRange, setTrendRange] = useState<Range>('today')
  const [catRange, setCatRange] = useState<Range>('week')
  const [statusRange, setStatusRange] = useState<Range>('week')
  const { kpis, insights } = data
  const sum = data.trendSummary[trendRange]
  const trend = data.trend[trendRange]

  const cats = useMemo(() => {
    const list = data.categories[catRange]
    const top = list.slice(0, 5)
    const rest = list.slice(5).reduce((a, c) => a + c.orders, 0)
    const all = rest ? [...top, { name: 'Others', orders: rest }] : top
    return all.map((c, i) => ({ ...c, color: CAT_COLORS[i % CAT_COLORS.length] }))
  }, [data.categories, catRange])
  const catTotal = cats.reduce((a, c) => a + c.orders, 0)

  const st = data.status[statusRange]
  const statusParts = [
    { label: 'Completed', value: st.completed, color: '#16A34A', bg: '#ECFDF3' },
    { label: 'In progress', value: st.inProgress, color: '#F5B533', bg: '#FFF8E6' },
    { label: 'Pending', value: st.pending, color: '#F2541B', bg: '#FFF1EA' },
    { label: 'Cancelled', value: st.cancelled, color: '#A3A3A3', bg: '#F5F5F5' },
  ]
  const share = (v: number) => (st.total ? `${Math.round((v / st.total) * 100)}%` : '0%')

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      {/* greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900 md:text-[28px]">{data.greeting}, {name.split(' ')[0]}! 👋</h2>
          <p className="mt-1 text-sm text-neutral-500">Here’s what’s happening with your spice store today.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-700">
            <CalendarDays size={16} className="text-neutral-500" /> {data.dateLabel}
          </span>
          <button
            onClick={() => downloadReport(data, trendRange)}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#F2541B] px-4 text-sm font-semibold text-white shadow-md shadow-[#F2541B]/25 transition hover:bg-[#D9430E]"
          >
            <Download size={16} /> Download Report
          </button>
          <Link href="/admin/grocery/add-grocery" className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-800 transition hover:border-neutral-900">
            <Plus size={16} /> Add Item
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard delay={0} title="Total Revenue" value={inr(kpis.revenue.value)} cur={kpis.revenue.value} prev={kpis.revenue.prev} spark={kpis.revenue.spark} Icon={IndianRupee} color={ORANGE} tint="#FFF1EA" />
        <KpiCard delay={0.05} title="Total Orders" value={String(kpis.orders.value)} cur={kpis.orders.value} prev={kpis.orders.prev} spark={kpis.orders.spark} Icon={ShoppingBag} color="#E0457B" tint="#FDEBF2" />
        <KpiCard delay={0.1} title="New Customers" value={String(kpis.customers.value)} cur={kpis.customers.value} prev={kpis.customers.prev} spark={kpis.customers.spark} Icon={UserPlus} color={GREEN} tint="#ECFDF3" />
        <KpiCard delay={0.15} title="Average Order Value" value={inr(kpis.aov.value)} cur={kpis.aov.value} prev={kpis.aov.prev} spark={kpis.aov.spark} Icon={Wallet} color="#E3A008" tint="#FFF8E6" />
      </div>

      {/* trend + categories */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card delay={0.2}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-neutral-900">Revenue &amp; Orders Trend</h3>
            <div className="flex items-center gap-4 text-xs text-neutral-500">
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: ORANGE }} /> Revenue (₹)</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: GREEN }} /> Orders</span>
            </div>
          </div>
          <div className="mt-3 inline-flex rounded-xl bg-neutral-100 p-1">
            {(Object.keys(RANGE_LABEL) as Range[]).map((r) => (
              <button
                key={r}
                onClick={() => setTrendRange(r)}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${trendRange === r ? 'bg-white text-[#F2541B] shadow-sm' : 'text-neutral-500 hover:text-neutral-800'}`}
              >
                {RANGE_LABEL[r]}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <TrendChart labels={trend.labels} revenue={trend.revenue} orders={trend.orders} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl bg-[#FFF6F1] p-3 md:grid-cols-4">
            {[
              { Icon: IndianRupee, label: `${RANGE_LABEL[trendRange]}'s Revenue`, value: inr(sum.revenue) },
              { Icon: ShoppingBag, label: `${RANGE_LABEL[trendRange]}'s Orders`, value: String(sum.orders) },
              { Icon: TrendingUp, label: 'Peak Revenue', value: sum.peakRevenue.value ? `${inr(sum.peakRevenue.value)} · ${sum.peakRevenue.label}` : '—' },
              { Icon: Clock, label: 'Peak Orders', value: sum.peakOrders.value ? `${sum.peakOrders.value} · ${sum.peakOrders.label}` : '—' },
            ].map(({ Icon, label, value }) => (
              <div key={label} className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-[#F2541B]"><Icon size={15} /></span>
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-[11px] text-neutral-500">{label}</span>
                  <span className="block truncate text-sm font-bold text-neutral-900">{value}</span>
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card delay={0.25} className="flex flex-col">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-neutral-900">Orders by Category</h3>
            <RangeSelect value={catRange} onChange={setCatRange} />
          </div>
          <div className="mt-4 flex flex-1 flex-col items-center gap-6 sm:flex-row">
            <div className="relative">
              <Donut slices={cats} total={catTotal} />
              <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="text-2xl font-bold text-neutral-900">{catTotal}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Units sold</p>
                </div>
              </div>
            </div>
            <ul className="w-full flex-1 space-y-3">
              {cats.length === 0 && <li className="text-sm text-neutral-400">No orders in this period yet.</li>}
              {cats.map((c) => (
                <li key={c.name} className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold capitalize text-neutral-800">{c.name}</span>
                    <span className="block text-xs text-neutral-400">{c.orders} units</span>
                  </span>
                  <span className="text-sm font-bold text-neutral-900">{catTotal ? Math.round((c.orders / catTotal) * 100) : 0}%</span>
                </li>
              ))}
            </ul>
          </div>
          {cats[0] && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#FFF6F1] p-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#F2541B]"><Crown size={17} /></span>
              <p className="text-xs text-neutral-600">
                <span className="block font-semibold text-[#F2541B]">Top Category</span>
                <span className="font-semibold capitalize text-neutral-900">{cats[0].name}</span> is the most ordered category {RANGE_LABEL[catRange].toLowerCase()}.
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* bottom row */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-[1.1fr_1fr_1.2fr]">
        {/* top selling */}
        <Card delay={0.3}>
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-neutral-900">Top Selling Products</h3>
            <Link href="/admin/grocery/view-grocery" className="rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-600 hover:border-neutral-900">View All</Link>
          </div>
          <ol className="mt-4 space-y-3">
            {data.topProducts.length === 0 && <li className="py-6 text-center text-sm text-neutral-400">No sales in the last 30 days yet.</li>}
            {data.topProducts.map((p, i) => (
              <li key={p.id} className="flex items-center gap-3">
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${i === 0 ? 'bg-[#F5B533] text-white' : i === 1 ? 'bg-neutral-300 text-white' : i === 2 ? 'bg-[#C77B48] text-white' : 'bg-neutral-100 text-neutral-500'}`}>{i + 1}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.image ? <img src={p.image} alt="" className="h-10 w-10 shrink-0 rounded-xl bg-[#FFF6F1] object-contain p-1" /> : <span className="h-10 w-10 shrink-0 rounded-xl bg-neutral-100" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-neutral-900">{p.name}</span>
                  <span className="block text-xs text-neutral-400">{p.qty} units</span>
                </span>
                <span className="text-sm font-bold text-neutral-900">{inr(p.revenue)}</span>
              </li>
            ))}
          </ol>
        </Card>

        {/* status */}
        <Card delay={0.35}>
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-neutral-900">Order Status</h3>
            <RangeSelect value={statusRange} onChange={setStatusRange} />
          </div>
          <div className="relative mt-4">
            <Gauge parts={statusParts} />
            <div className="absolute inset-x-0 bottom-0 text-center">
              <p className="text-2xl font-bold leading-none text-neutral-900">{st.total}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Orders</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {statusParts.map((s) => (
              <div key={s.label} className="rounded-xl p-2 text-center" style={{ backgroundColor: s.bg }}>
                <p className="text-[11px] font-semibold" style={{ color: s.color }}>{share(s.value)}</p>
                <p className="text-lg font-bold text-neutral-900">{s.value}</p>
                <p className="truncate text-[10px] text-neutral-500">{s.label}</p>
              </div>
            ))}
          </div>
          <Link href="/admin/manage-orders" className="mt-4 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#F2541B] hover:underline">
            <PackageCheck size={14} /> Manage orders
          </Link>
        </Card>

        {/* insights */}
        <Card delay={0.4} className="md:col-span-2 xl:col-span-1">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF8E6] text-[#E3A008]"><Sparkles size={17} /></span>
            <h3 className="text-base font-bold text-neutral-900">Business Insights</h3>
          </div>
          <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-2xl border border-neutral-100">
            <div className="border-b border-r border-neutral-100 p-4">
              <p className="text-xs text-neutral-500">Revenue</p>
              {insights.revenueChange === null ? (
                <p className="mt-1 text-lg font-bold text-emerald-600">New today</p>
              ) : (
                <p className={`mt-1 flex items-center gap-1 text-lg font-bold ${insights.revenueChange >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                  {insights.revenueChange >= 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}{Math.abs(insights.revenueChange).toFixed(1)}%
                </p>
              )}
              <p className="text-[11px] text-neutral-400">vs Yesterday</p>
            </div>
            <div className="border-b border-neutral-100 p-4">
              <p className="text-xs text-neutral-500">Top Item Today</p>
              <p className="mt-1 line-clamp-2 text-sm font-bold text-neutral-900">{insights.topItemToday ?? '—'}</p>
            </div>
            <div className="border-r border-neutral-100 p-4">
              <p className="flex items-center gap-1 text-xs text-neutral-500"><Trophy size={12} /> Best Seller</p>
              <p className="mt-1 line-clamp-2 text-sm font-bold text-neutral-900">{insights.bestSeller ?? '—'}</p>
            </div>
            <div className="p-4">
              <p className="flex items-center gap-1 text-xs text-neutral-500"><Clock size={12} /> Peak Hour</p>
              <p className="mt-1 text-sm font-bold text-neutral-900">{insights.peakHour ?? '—'}</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-neutral-50 p-2.5"><p className="text-lg font-bold text-neutral-900">{data.totals.products}</p><p className="text-[10px] text-neutral-500">Products</p></div>
            <div className="rounded-xl bg-neutral-50 p-2.5"><p className="text-lg font-bold text-neutral-900">{data.totals.customers}</p><p className="text-[10px] text-neutral-500">Customers</p></div>
            <Link href="/admin/manage-orders/stock-orders" className={`rounded-xl p-2.5 ${data.totals.lowStock ? 'bg-red-50' : 'bg-neutral-50'}`}>
              <p className={`flex items-center justify-center gap-1 text-lg font-bold ${data.totals.lowStock ? 'text-red-600' : 'text-neutral-900'}`}>
                {data.totals.lowStock > 0 && <AlertTriangle size={14} />}{data.totals.lowStock}
              </p>
              <p className="text-[10px] text-neutral-500">Low stock</p>
            </Link>
          </div>
          <p className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-[#FFF6F1] py-2.5 text-xs font-medium text-neutral-700">
            <ChefHat size={14} className="text-[#F2541B]" />
            {(insights.revenueChange ?? 0) >= 0 ? 'Keep going! Sales are looking good today. 🎉' : 'Slower day — a coupon could give sales a nudge.'}
          </p>
        </Card>
      </div>
    </div>
  )
}
