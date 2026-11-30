'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import toast from 'react-hot-toast'
import {
  ArrowRight, Check, ChevronDown, Clock, Loader2, MapPin, Package, Phone, RefreshCw, Search, Truck, X,
  ClipboardCheck, Home as HomeIcon, Bike,
} from 'lucide-react'
import { NEW_ORDER_EVENT } from '@/components/admin/OrderAlerts'
import { NEXT_ACTION, ORDER_FLOW, STATUS_LABEL, stepIndex, type OrderStatus } from '@/lib/orderStatus'

type OrderItem = { grocery: string; name: string; price: number; unit: string; quantity: number; image?: string }
type AdminOrder = {
  _id: string
  userId: { _id: string; name?: string; email?: string; mobile?: string } | string | null
  items: OrderItem[]
  totalAmount: number
  discount?: number
  couponCode?: string | null
  paymentMethod: 'cod' | 'online'
  isPaid: boolean
  status: OrderStatus
  statusHistory?: { status: string; at: string }[]
  address: { fullName: string; mobile: string; fullAddress: string; city?: string; pincode?: string; latitude?: number | null; longitude?: number | null }
  assignment?: { status?: string; assignedTo?: unknown } | null
  createdAt: string
}

const TABS: { key: 'all' | OrderStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'New' },
  { key: 'confirmed', label: 'Accepted' },
  { key: 'packed', label: 'Packed' },
  { key: 'out for delivery', label: 'Out for delivery' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
]

const PILL: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  confirmed: 'bg-sky-50 text-sky-700 ring-sky-200',
  packed: 'bg-violet-50 text-violet-700 ring-violet-200',
  shipped: 'bg-violet-50 text-violet-700 ring-violet-200',
  'out for delivery': 'bg-orange-50 text-orange-700 ring-orange-200',
  delivered: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  cancelled: 'bg-red-50 text-red-700 ring-red-200',
}
const STEP_ICON = [ClipboardCheck, Check, Package, Truck, HomeIcon]

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
const code = (id: string) => id.slice(-6).toUpperCase()
const ago = (iso: string) => {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h ago`
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '')
const norm = (s: string) => (s === 'shipped' ? 'packed' : s)

/* ───────────── one order ───────────── */
function OrderCard({ o, busy, fresh, onMove }: { o: AdminOrder; busy: boolean; fresh: boolean; onMove: (o: AdminOrder, to: OrderStatus) => void }) {
  const [open, setOpen] = useState(false)
  const next = NEXT_ACTION[o.status]
  const cur = stepIndex(o.status)
  const count = o.items.reduce((n, i) => n + i.quantity, 0)
  const customer = typeof o.userId === 'object' && o.userId ? o.userId : null
  const mapUrl = o.address.latitude && o.address.longitude
    ? `https://www.google.com/maps?q=${o.address.latitude},${o.address.longitude}`
    : `https://www.google.com/maps/search/${encodeURIComponent(o.address.fullAddress)}`

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className={`overflow-hidden rounded-[20px] border bg-white transition ${fresh ? 'border-[#F2541B] ring-4 ring-[#F2541B]/15' : o.status === 'pending' ? 'border-amber-200' : 'border-neutral-100'}`}
    >
      <div className="grid gap-4 p-4 md:grid-cols-[1.3fr_1fr_auto] md:items-center md:p-5">
        {/* who + what */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[15px] font-bold text-neutral-900">#{code(o._id)}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${PILL[o.status] ?? PILL.pending}`}>{STATUS_LABEL[o.status] ?? o.status}</span>
            {fresh && <span className="rounded-full bg-[#F2541B] px-2 py-0.5 text-[10px] font-bold uppercase text-white">New</span>}
            <span className="flex items-center gap-1 text-xs text-neutral-400"><Clock size={12} /> {ago(o.createdAt)}</span>
          </div>
          <p className="mt-1.5 truncate text-sm text-neutral-700">
            <b className="text-neutral-900">{o.address.fullName}</b> · <a href={`tel:${o.address.mobile}`} className="hover:text-[#F2541B]">{o.address.mobile}</a>
          </p>
          <p className="truncate text-xs text-neutral-500">{o.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}</p>
        </div>

        {/* mini progress */}
        {o.status === 'cancelled' ? (
          <p className="text-sm font-semibold text-red-600">Cancelled {when(o.statusHistory?.at(-1)?.at)}</p>
        ) : (
          <div className="flex items-center">
            {ORDER_FLOW.map((s, i) => {
              const Icon = STEP_ICON[i]
              return (
                <React.Fragment key={s}>
                  <span title={STATUS_LABEL[s]} className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${i < cur ? 'bg-[#F2541B] text-white' : i === cur ? 'bg-[#F2541B] text-white ring-4 ring-[#F2541B]/20' : 'bg-neutral-100 text-neutral-300'}`}>
                    {i < cur ? <Check size={14} strokeWidth={3} /> : <Icon size={14} />}
                  </span>
                  {i < ORDER_FLOW.length - 1 && <span className={`h-0.5 flex-1 ${i < cur ? 'bg-[#F2541B]' : 'bg-neutral-100'}`} />}
                </React.Fragment>
              )
            })}
          </div>
        )}

        {/* money + actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 md:flex-col md:items-end">
          <div className="text-right">
            <p className="font-heading text-xl font-extrabold text-neutral-900">{inr(o.totalAmount)}</p>
            <p className={`text-[11px] font-semibold ${o.isPaid ? 'text-emerald-600' : 'text-amber-600'}`}>
              {o.paymentMethod === 'cod' ? 'COD' : 'Online'} · {o.isPaid ? 'Paid' : 'Not paid'} · {count} item{count === 1 ? '' : 's'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {next && (
              <button
                onClick={() => onMove(o, next.to)}
                disabled={busy}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#F2541B] px-4 text-sm font-bold text-white shadow-md shadow-[#F2541B]/25 transition hover:bg-[#D9430E] disabled:opacity-60"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />} {next.label}
              </button>
            )}
            <button onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Order details" className="grid h-10 w-10 cursor-pointer place-items-center rounded-xl border border-neutral-200 text-neutral-600 hover:border-neutral-900">
              <ChevronDown size={17} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="grid gap-5 border-t border-neutral-100 bg-[#FAF8F5] p-5 lg:grid-cols-[1.3fr_1fr_1fr]">
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-neutral-400">Items</p>
                <ul className="space-y-2.5">
                  {o.items.map((it, i) => (
                    <li key={i} className="flex items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {it.image ? <img src={it.image} alt="" className="h-full w-full object-contain p-1" /> : <Package size={16} className="text-neutral-300" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-neutral-900">{it.name}</span>
                        <span className="text-xs text-neutral-500">{it.unit} · {inr(it.price)} × {it.quantity}</span>
                      </span>
                      <span className="text-sm font-semibold">{inr(it.price * it.quantity)}</span>
                    </li>
                  ))}
                </ul>
                {!!o.discount && <p className="mt-3 text-sm text-emerald-700">Coupon {o.couponCode}: − {inr(o.discount)}</p>}
              </div>

              <div className="space-y-3 text-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Deliver to</p>
                <p className="text-neutral-700"><b className="text-neutral-900">{o.address.fullName}</b><br />{o.address.fullAddress}{o.address.pincode ? ` — ${o.address.pincode}` : ''}</p>
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:${o.address.mobile}`} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 ring-1 ring-neutral-200 hover:ring-neutral-900"><Phone size={13} /> Call</a>
                  <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 ring-1 ring-neutral-200 hover:ring-neutral-900"><MapPin size={13} /> Map</a>
                </div>
                {customer?.email && <p className="text-xs text-neutral-500">Account: {customer.name} · {customer.email}</p>}
                {o.assignment?.status && <p className="flex items-center gap-1.5 text-xs font-semibold text-orange-700"><Bike size={14} /> Delivery partner: {o.assignment.status}</p>}
              </div>

              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-neutral-400">History</p>
                <ol className="space-y-2 text-sm">
                  {(o.statusHistory?.length ? o.statusHistory : [{ status: 'pending', at: o.createdAt }]).map((h, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${h.status === 'cancelled' ? 'bg-red-500' : 'bg-[#F2541B]'}`} />
                      <span className="font-medium text-neutral-800">{STATUS_LABEL[norm(h.status) as OrderStatus] ?? h.status}</span>
                      <span className="text-xs text-neutral-400">{when(h.at)}</span>
                    </li>
                  ))}
                </ol>
                {o.status !== 'delivered' && o.status !== 'cancelled' && (
                  <button
                    onClick={() => { if (window.confirm(`Cancel order #${code(o._id)}? The customer will see it as cancelled.`)) onMove(o, 'cancelled') }}
                    disabled={busy}
                    className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-60"
                  >
                    <X size={13} /> Cancel order
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}

/* ───────────── page ───────────── */
export default function ManageOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[] | null>(null)
  const [tab, setTab] = useState<'all' | OrderStatus>('all')
  const [q, setQ] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  // opened from the header search / a notification (?q=ORDERCODE) → pre-fill the search box
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('q')
    if (fromUrl) setQ(fromUrl) // read once from the URL
  }, [])
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/get-orders?page=1&limit=300', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Could not load orders'); setOrders((p) => p ?? []); return }
      setOrders(data.orders ?? [])
      setError('')
    } catch {
      setError('Network error — check your connection')
    }
  }, [])

  useEffect(() => {
    load()
    const id = setInterval(load, 30_000)
    // new order (socket or polling, via OrderAlerts) → reload and highlight it
    const onNew = (e: Event) => {
      const a = (e as CustomEvent<{ orderId: string }>).detail
      if (a?.orderId) setFresh((s) => new Set(s).add(a.orderId))
      load()
    }
    window.addEventListener(NEW_ORDER_EVENT, onNew)
    return () => { clearInterval(id); window.removeEventListener(NEW_ORDER_EVENT, onNew) }
  }, [load])

  const move = async (o: AdminOrder, to: OrderStatus) => {
    setBusyId(o._id)
    try {
      const res = await fetch('/api/admin/update-order', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: o._id, status: to }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.success === false) { toast.error(data.message || 'Could not update the order'); return }
      setOrders((list) => (list ?? []).map((x) => (x._id === o._id
        ? { ...x, status: to, isPaid: data.order?.isPaid ?? x.isPaid, statusHistory: data.order?.statusHistory ?? x.statusHistory, assignment: data.order?.assignment ?? x.assignment }
        : x)))
      setFresh((s) => { const n = new Set(s); n.delete(o._id); return n })
      toast.success(`#${code(o._id)} → ${STATUS_LABEL[to]}`)
    } catch {
      toast.error('Network error — try again')
    } finally {
      setBusyId(null)
    }
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders?.length ?? 0 }
    for (const o of orders ?? []) { const k = norm(o.status); c[k] = (c[k] ?? 0) + 1 }
    return c
  }, [orders])

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (orders ?? []).filter((o) =>
      (tab === 'all' || norm(o.status) === tab) &&
      (!term || [o._id, code(o._id), o.address.fullName, o.address.mobile, o.address.fullAddress, ...o.items.map((i) => i.name)].join(' ').toLowerCase().includes(term)),
    )
  }, [orders, tab, q])

  const todayRevenue = useMemo(() => {
    const start = new Date(); start.setHours(0, 0, 0, 0)
    return (orders ?? []).filter((o) => o.status !== 'cancelled' && new Date(o.createdAt) >= start).reduce((n, o) => n + o.totalAmount, 0)
  }, [orders])

  return (
    <div className="mx-auto max-w-[1400px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Orders</h2>
          <p className="mt-1 text-sm text-neutral-500">Move each order forward with one tap — the customer sees every step live in “My Orders”.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 focus-within:border-[#F2541B]">
            <Search size={16} className="text-neutral-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order #, name, phone, item…" className="w-44 bg-transparent text-sm focus:outline-none sm:w-60" />
          </div>
          <button onClick={load} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 text-sm font-semibold text-neutral-700 hover:border-neutral-900"><RefreshCw size={15} /> Refresh</button>
        </div>
      </div>

      {/* quick stats */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: 'New — need accepting', value: counts.pending ?? 0, tone: 'text-amber-600', key: 'pending' as const },
          { label: 'To pack', value: counts.confirmed ?? 0, tone: 'text-sky-600', key: 'confirmed' as const },
          { label: 'Out for delivery', value: counts['out for delivery'] ?? 0, tone: 'text-orange-600', key: 'out for delivery' as const },
          { label: "Today's revenue", value: inr(todayRevenue), tone: 'text-neutral-900', key: null },
        ].map((s) => (
          <button key={s.label} onClick={() => s.key && setTab(s.key)} className={`rounded-2xl border border-neutral-100 bg-white p-4 text-left ${s.key ? 'cursor-pointer hover:border-neutral-300' : 'cursor-default'}`}>
            <p className={`font-heading text-2xl font-extrabold ${s.tone}`}>{s.value}</p>
            <p className="text-xs text-neutral-500">{s.label}</p>
          </button>
        ))}
      </div>

      {/* tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${tab === t.key ? 'bg-neutral-900 text-white' : 'bg-white text-neutral-600 ring-1 ring-neutral-200 hover:ring-neutral-400'}`}
          >
            {t.label}
            <span className={`rounded-full px-1.5 text-[11px] ${tab === t.key ? 'bg-white/20' : t.key === 'pending' && counts.pending ? 'bg-amber-100 text-amber-700' : 'bg-neutral-100'}`}>{counts[t.key] ?? 0}</span>
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="space-y-3">
        {orders === null && Array.from({ length: 4 }, (_, i) => <div key={i} className="h-24 animate-pulse rounded-[20px] bg-white" />)}
        {orders && list.length === 0 && (
          <div className="grid place-items-center gap-2 rounded-[20px] bg-white py-16 text-center">
            <Package size={30} className="text-neutral-300" />
            <p className="font-semibold text-neutral-700">{q ? 'No orders match your search.' : 'No orders here yet.'}</p>
            {tab !== 'all' && <button onClick={() => setTab('all')} className="cursor-pointer text-sm font-semibold text-[#F2541B] hover:underline">Show all orders</button>}
          </div>
        )}
        {list.map((o) => <OrderCard key={o._id} o={o} busy={busyId === o._id} fresh={fresh.has(o._id)} onMove={move} />)}
      </div>

      <p className="pb-6 text-center text-xs text-neutral-400">
        Updates every 30 seconds and instantly when a new order arrives. <Link href="/admin/manage-orders/stock-orders" className="font-semibold text-[#F2541B] hover:underline">Check stock →</Link>
      </p>
    </div>
  )
}
