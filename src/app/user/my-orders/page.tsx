'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import toast from 'react-hot-toast'
import { Check, ChevronDown, Clock, FileText, MapPin, Package, PackageCheck, RefreshCw, RotateCcw, ShoppingBag, Truck, X, Home as HomeIcon, ClipboardCheck } from 'lucide-react'
import ReturnRequestDialog from '@/components/ReturnRequestDialog'
import { RETURN_STATUS_LABEL } from '@/lib/returnReasons'
import Navbar from '@/components/Navbar'
import { getSocket } from '@/lib/socket'
import { ORDER_FLOW, STATUS_LABEL, STATUS_TEXT, stepIndex, type OrderStatus } from '@/lib/orderStatus'

type OrderItem = { grocery: string; name: string; price: number; unit: string; quantity: number; image?: string }
type Order = {
  _id: string
  userId: string
  items: OrderItem[]
  totalAmount: number
  discount?: number
  deliveryFee?: number
  refundedAmount?: number
  returnStatus?: string | null
  courier?: { partner?: string; courierName?: string; awb?: string; trackingUrl?: string; status?: string } | null
  couponCode?: string | null
  paymentMethod: 'cod' | 'online'
  isPaid: boolean
  status: OrderStatus
  statusHistory?: { status: string; at: string }[]
  address: { fullName: string; mobile: string; fullAddress: string; city?: string; pincode?: string }
  createdAt: string
}

type ReturnReq = {
  _id: string
  order: string
  items: { index: number; name: string; quantity: number }[]
  status: string
  refundAmount: number
  refundMethod?: string
  refundStatus?: string
  adminNote?: string
  createdAt: string
}
type ReturnsData = { returns: ReturnReq[]; reasons: string[]; windowDays: number }

const STEP_ICON = [ClipboardCheck, Check, Package, Truck, HomeIcon]
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''

function stepTime(o: Order, step: OrderStatus) {
  const h = o.statusHistory ?? []
  const hit = [...h].reverse().find((x) => x.status === step || (step === 'packed' && x.status === 'shipped'))
  if (hit) return hit.at
  return step === 'pending' ? o.createdAt : undefined
}

/* ───────────── tracker ───────────── */
function Tracker({ order }: { order: Order }) {
  const cur = stepIndex(order.status)
  if (order.status === 'cancelled') {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-[#FDECEA] p-4 text-[#B3261E]">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#B3261E] text-white"><X size={18} /></span>
        <div>
          <p className="font-bold">Order cancelled</p>
          <p className="text-sm opacity-80">{when(stepTime(order, 'cancelled'))} · If you paid online, the refund goes back to your account.</p>
        </div>
      </div>
    )
  }
  return (
    <div>
      {/* horizontal on wide screens */}
      <ol className="hidden grid-cols-5 sm:grid">
        {ORDER_FLOW.map((s, i) => {
          const Icon = STEP_ICON[i]
          const done = i < cur, active = i === cur
          return (
            <li key={s} className="relative flex flex-col items-center text-center">
              {i < ORDER_FLOW.length - 1 && (
                <span className="absolute left-1/2 top-5 h-1 w-full -translate-y-1/2 rounded-full bg-[#EFE6D8]">
                  <span className="block h-full rounded-full bg-[#E4553A] transition-all duration-700" style={{ width: i < cur ? '100%' : '0%' }} />
                </span>
              )}
              <span className={`relative z-10 grid h-10 w-10 place-items-center rounded-full border-2 transition ${
                active ? 'border-[#E4553A] bg-[#E4553A] text-white shadow-[0_0_0_6px_rgba(228,85,58,0.15)]'
                  : done ? 'border-[#E4553A] bg-white text-[#E4553A]'
                  : 'border-[#E8DCCB] bg-white text-neutral-300'
              }`}>
                {done ? <Check size={17} strokeWidth={3} /> : <Icon size={17} />}
                {active && <span className="absolute inset-0 animate-ping rounded-full bg-[#E4553A]/25" />}
              </span>
              <span className={`mt-2 text-xs font-bold ${active ? 'text-[#E4553A]' : done ? 'text-neutral-800' : 'text-neutral-400'}`}>{STATUS_LABEL[s]}</span>
              <span className="text-[11px] text-neutral-400">{i <= cur ? when(stepTime(order, s)) : ''}</span>
            </li>
          )
        })}
      </ol>

      {/* vertical on phones */}
      <ol className="space-y-0 sm:hidden">
        {ORDER_FLOW.map((s, i) => {
          const Icon = STEP_ICON[i]
          const done = i < cur, active = i === cur
          return (
            <li key={s} className="relative flex gap-3 pb-4 last:pb-0">
              {i < ORDER_FLOW.length - 1 && <span className={`absolute left-[17px] top-9 h-[calc(100%-28px)] w-0.5 ${i < cur ? 'bg-[#E4553A]' : 'bg-[#EFE6D8]'}`} />}
              <span className={`relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 ${
                active ? 'border-[#E4553A] bg-[#E4553A] text-white' : done ? 'border-[#E4553A] bg-white text-[#E4553A]' : 'border-[#E8DCCB] bg-white text-neutral-300'
              }`}>{done ? <Check size={15} strokeWidth={3} /> : <Icon size={15} />}</span>
              <div className="pt-1.5">
                <p className={`text-sm font-bold ${active ? 'text-[#E4553A]' : done ? 'text-neutral-800' : 'text-neutral-400'}`}>{STATUS_LABEL[s]}</p>
                {i <= cur && <p className="text-xs text-neutral-400">{when(stepTime(order, s))}</p>}
              </div>
            </li>
          )
        })}
      </ol>

      <p className="mt-4 rounded-xl bg-[#FFF3EE] px-4 py-3 text-sm font-medium text-[#8A3215]">{STATUS_TEXT[order.status]}</p>
    </div>
  )
}

/* ───────────── order card ───────────── */
function OrderCard({ order, highlight, returnsData, onReturned }: { order: Order; highlight: boolean; returnsData: ReturnsData | null; onReturned: () => void }) {
  const [open, setOpen] = useState(false)
  const [returning, setReturning] = useState(false)
  const myReturns = (returnsData?.returns ?? []).filter((r) => String(r.order) === order._id)
  const alreadyReturned = new Map<number, number>()
  myReturns.filter((r) => r.status !== 'rejected').forEach((r) => r.items.forEach((i) => alreadyReturned.set(i.index, (alreadyReturned.get(i.index) ?? 0) + i.quantity)))
  const deliveredAt = stepTime(order, 'delivered')
  const windowDays = returnsData?.windowDays ?? 7
  const [now] = useState(() => Date.now())
  const withinWindow = !!deliveredAt && (now - new Date(deliveredAt).getTime()) / 86_400_000 <= windowDays
  const canReturn = order.status === 'delivered' && withinWindow && windowDays > 0 && order.items.some((it, i) => it.quantity > (alreadyReturned.get(i) ?? 0))
  const count = order.items.reduce((n, i) => n + i.quantity, 0)
  const subtotal = order.items.reduce((n, i) => n + i.price * i.quantity, 0)
  const pill = order.status === 'delivered' ? 'bg-emerald-50 text-emerald-700'
    : order.status === 'cancelled' ? 'bg-[#FDECEA] text-[#B3261E]'
    : 'bg-[#FFF3EE] text-[#C9432A]'

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className={`overflow-hidden rounded-[22px] border bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition ${highlight ? 'border-[#E4553A] ring-4 ring-[#E4553A]/15' : 'border-[#EFE6D8]'}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3EBDF] px-5 py-4">
        <div>
          <p className="font-heading text-lg font-extrabold text-neutral-950">Order #{order._id.slice(-6).toUpperCase()}</p>
          <p className="text-xs text-neutral-500">Placed {when(order.createdAt)} · {count} item{count === 1 ? '' : 's'}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${pill}`}>{STATUS_LABEL[order.status] ?? order.status}</span>
          {order.returnStatus && <span className="rounded-full bg-[#FFF3EE] px-3 py-1 text-xs font-bold text-[#C9432A]">{RETURN_STATUS_LABEL[order.returnStatus] ?? order.returnStatus}</span>}
          <span className="font-heading text-lg font-extrabold text-neutral-950">{inr(order.totalAmount)}</span>
        </div>
      </header>

      <div className="px-5 py-5"><Tracker order={order} /></div>

      {order.courier?.awb && order.status !== 'cancelled' && (
        <div className="mx-5 mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-[#FDFAF5] px-4 py-3 text-sm">
          <Truck size={16} className="text-[#E4553A]" />
          <span className="text-neutral-700">
            {order.courier.courierName || order.courier.partner} · <span className="font-mono font-semibold text-neutral-900">{order.courier.awb}</span>
          </span>
          <Link href={`/track/${order._id}`} className="ml-auto font-bold text-[#E4553A] hover:underline">Track parcel →</Link>
        </div>
      )}

      {/* items preview */}
      <div className="flex items-center gap-2 px-5 pb-4">
        {order.items.slice(0, 5).map((it, i) => (
          <span key={i} className="grid h-12 w-12 place-items-center overflow-hidden rounded-xl bg-[#F6F1EA]" title={it.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {it.image ? <img src={it.image} alt="" className="h-full w-full object-contain p-1" /> : <Package size={18} className="text-neutral-400" />}
          </span>
        ))}
        {order.items.length > 5 && <span className="text-xs font-semibold text-neutral-500">+{order.items.length - 5}</span>}
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="ml-auto inline-flex cursor-pointer items-center gap-1 text-sm font-semibold text-[#E4553A]">
          {open ? 'Hide details' : 'View details'} <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="grid gap-5 border-t border-[#F3EBDF] bg-[#FDFAF5] px-5 py-5 md:grid-cols-[1.4fr_1fr]">
              <ul className="space-y-3">
                {order.items.map((it, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {it.image ? <img src={it.image} alt="" className="h-full w-full object-contain p-1" /> : <Package size={18} className="text-neutral-400" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <Link href={`/products/${it.grocery}`} className="block truncate text-sm font-semibold text-neutral-900 hover:text-[#E4553A]">{it.name}</Link>
                      <span className="text-xs text-neutral-500">{it.unit} · Qty {it.quantity}</span>
                    </span>
                    <span className="text-sm font-semibold text-neutral-900">{inr(it.price * it.quantity)}</span>
                  </li>
                ))}
              </ul>
              <div className="space-y-4 text-sm">
                <div className="space-y-1.5 rounded-xl bg-white p-4">
                  <p className="flex justify-between text-neutral-600"><span>Items</span><span>{inr(subtotal)}</span></p>
                  {!!order.discount && <p className="flex justify-between text-emerald-700"><span>Coupon {order.couponCode}</span><span>− {inr(order.discount)}</span></p>}
                  {order.deliveryFee != null && <p className="flex justify-between text-neutral-600"><span>Delivery</span><span>{order.deliveryFee > 0 ? inr(order.deliveryFee) : 'Free'}</span></p>}
                  <p className="flex justify-between border-t border-[#F3EBDF] pt-1.5 font-bold text-neutral-900"><span>Total</span><span>{inr(order.totalAmount)}</span></p>
                  {!!order.refundedAmount && <p className="flex justify-between font-semibold text-[#C9432A]"><span>Refunded</span><span>− {inr(order.refundedAmount)}</span></p>}
                  <p className="pt-1 text-xs text-neutral-500">{order.paymentMethod === 'cod' ? (order.isPaid ? 'Cash on delivery · paid' : 'Cash on delivery · pay at the door') : order.isPaid ? 'Paid online' : 'Online payment pending'}</p>
                </div>
                <div className="flex gap-2.5 rounded-xl bg-white p-4">
                  <MapPin size={17} className="mt-0.5 shrink-0 text-[#E4553A]" />
                  <p className="text-neutral-700"><b className="text-neutral-900">{order.address.fullName}</b> · {order.address.mobile}<br />{order.address.fullAddress}</p>
                </div>

                {/* returns on this order */}
                {myReturns.map((r) => (
                  <div key={r._id} className="rounded-xl bg-white p-4">
                    <p className="flex items-center justify-between gap-2 font-semibold text-neutral-900">
                      <span>{RETURN_STATUS_LABEL[r.status] ?? r.status}</span>
                      <span>{inr(r.refundAmount)}</span>
                    </p>
                    <p className="text-xs text-neutral-500">{r.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')} · {when(r.createdAt)}</p>
                    {r.status === 'refunded' && (
                      <p className="mt-1 text-xs text-emerald-700">
                        {r.refundMethod === 'razorpay'
                          ? r.refundStatus === 'processed' ? 'Refunded to your original payment method' : 'Refund started — it reaches your account in 5–7 working days'
                          : r.refundMethod === 'none' ? 'Closed' : `Refunded by ${r.refundMethod?.toUpperCase()}`}
                      </p>
                    )}
                    {r.adminNote && <p className="mt-1 text-xs text-neutral-600">Note from store: {r.adminNote}</p>}
                  </div>
                ))}

                <div className="flex flex-wrap gap-2">
                  <a href={`/invoice/${order._id}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full border border-[#E8DCCB] bg-white px-4 py-2 text-sm font-semibold text-neutral-800 hover:border-neutral-900">
                    <FileText size={15} /> Download bill
                  </a>
                  {canReturn && (
                    <button onClick={() => setReturning(true)} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#E4553A] px-4 py-2 text-sm font-bold text-white">
                      <RotateCcw size={15} /> Return items
                    </button>
                  )}
                </div>
                {order.status === 'delivered' && !canReturn && !myReturns.length && deliveredAt && (
                  <p className="text-xs text-neutral-400">Returns were open for {windowDays} days after delivery.</p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {returning && (
        <ReturnRequestDialog
          orderId={order._id}
          code={order._id.slice(-6).toUpperCase()}
          items={order.items}
          alreadyReturned={alreadyReturned}
          reasons={returnsData?.reasons ?? ['Other']}
          onClose={() => setReturning(false)}
          onDone={() => { setReturning(false); onReturned() }}
        />
      )}
    </motion.article>
  )
}

/* ───────────── page ───────────── */
export default function MyOrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'active' | 'past'>('active')
  const [flash, setFlash] = useState<string | null>(null)
  const [returnsData, setReturnsData] = useState<ReturnsData | null>(null)

  const loadReturns = useCallback(async () => {
    try {
      const res = await fetch('/api/returns', { cache: 'no-store' })
      if (res.ok) setReturnsData(await res.json())
    } catch { /* returns are optional on this page */ }
  }, [])

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/user/my-orders', { cache: 'no-store' })
      if (res.status === 401) { setError('login'); setOrders([]); return }
      const data = await res.json()
      setOrders(Array.isArray(data) ? data : [])
      setError('')
    } catch {
      setError('network')
    }
  }, [])

  // first load + gentle refresh every 20s (works even without the live socket)
  useEffect(() => {
    load() // eslint-disable-line react-hooks/set-state-in-effect -- async fetch, state is set after it resolves
    loadReturns()
    const id = setInterval(load, 20_000)
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => { clearInterval(id); window.removeEventListener('focus', onFocus) }
  }, [load, loadReturns])

  // live updates: join this customer's socket room and refresh when the store moves an order
  const userId = orders?.[0]?.userId
  useEffect(() => {
    if (!userId) return
    let socket: ReturnType<typeof getSocket> | null = null
    try { socket = getSocket() } catch { return }
    const join = () => socket?.emit('identity', String(userId))
    const onUpdate = (u: { orderId: string; status: OrderStatus }) => {
      if (!u?.orderId) return
      toast.success(`Order #${String(u.orderId).slice(-6).toUpperCase()}: ${STATUS_LABEL[u.status] ?? u.status}`, { icon: '📦' })
      setFlash(String(u.orderId))
      setTimeout(() => setFlash(null), 4000)
      load()
    }
    if (socket.connected) join()
    socket.on('connect', join)
    socket.on('order-status-update', onUpdate)
    return () => { socket?.off('connect', join); socket?.off('order-status-update', onUpdate) }
  }, [userId, load])

  const active = useMemo(() => (orders ?? []).filter((o) => o.status !== 'delivered' && o.status !== 'cancelled'), [orders])
  const past = useMemo(() => (orders ?? []).filter((o) => o.status === 'delivered' || o.status === 'cancelled'), [orders])
  const list = tab === 'active' ? active : past

  return (
    <div className="min-h-screen bg-[#FBF3E6]">
      <Navbar />
      <main className="mx-auto w-[94%] max-w-[920px] py-8 md:py-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-neutral-950 md:text-4xl">My Orders</h1>
            <p className="mt-1 text-sm text-neutral-500">Track every order from kitchen to your door — updates appear here live.</p>
          </div>
          <button onClick={load} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E8DCCB] bg-white px-4 py-2 text-sm font-semibold text-neutral-700 hover:border-neutral-900">
            <RefreshCw size={15} /> Refresh
          </button>
        </div>

        <div className="mt-6 inline-flex rounded-full bg-white p-1 shadow-sm">
          {([['active', `Active (${active.length})`], ['past', `Delivered & cancelled (${past.length})`]] as const).map(([k, label]) => (
            <button key={k} onClick={() => setTab(k)} className={`cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition ${tab === k ? 'bg-neutral-950 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}>{label}</button>
          ))}
        </div>

        <div className="mt-6 space-y-5">
          {orders === null && Array.from({ length: 2 }, (_, i) => <div key={i} className="h-64 animate-pulse rounded-[22px] bg-white/70" />)}

          {error === 'login' && (
            <div className="rounded-[22px] bg-white p-10 text-center">
              <p className="font-semibold text-neutral-800">Please log in to see your orders.</p>
              <Link href="/login?callbackUrl=/user/my-orders" className="mt-4 inline-block rounded-full bg-[#E4553A] px-6 py-3 text-sm font-bold text-white">Log in</Link>
            </div>
          )}
          {error === 'network' && <p className="rounded-xl bg-[#FDECEA] px-4 py-3 text-sm text-[#B3261E]">Couldn’t load your orders. Check your connection and tap Refresh.</p>}

          {orders && !error && list.length === 0 && (
            <div className="grid place-items-center gap-3 rounded-[22px] bg-white px-6 py-14 text-center">
              {tab === 'active' ? <ShoppingBag size={34} className="text-[#E4553A]" /> : <PackageCheck size={34} className="text-neutral-300" />}
              <p className="font-semibold text-neutral-800">{tab === 'active' ? 'No active orders right now.' : 'No past orders yet.'}</p>
              <Link href="/#shop" className="rounded-full bg-[#E4553A] px-6 py-3 text-sm font-bold text-white">Shop masala</Link>
            </div>
          )}

          {list.map((o) => <OrderCard key={o._id} order={o} highlight={flash === o._id} returnsData={returnsData} onReturned={() => { load(); loadReturns() }} />)}
        </div>

        <p className="mt-8 flex items-center justify-center gap-1.5 text-xs text-neutral-400"><Clock size={13} /> This page refreshes automatically.</p>
      </main>
    </div>
  )
}
