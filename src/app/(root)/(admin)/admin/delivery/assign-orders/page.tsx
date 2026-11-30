'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import axios from 'axios'
import toast from 'react-hot-toast'
import { AlertTriangle, MapPin, PackageCheck, PackageSearch, RefreshCcw, Send, Truck, Zap } from 'lucide-react'
import { Card, Empty, Field, Modal, btn, errMsg, inr, input, when } from '@/components/finance/ui'
import { PageHead, type Partner } from '@/components/delivery/admin/shared'

type ReadyOrder = {
  _id: string
  code: string
  status: string
  total: number
  cod: boolean
  items: string[]
  itemCount: number
  weightKg: number
  customer: string
  mobile: string
  city?: string
  state?: string
  pincode?: string
  address: string
  addressOk: boolean
  createdAt: string
}

type Rate = { courierId: number; name: string; rate: number; etd?: string; days?: number; rating?: number; recommended?: boolean }

export default function ShipOrdersPage() {
  const [orders, setOrders] = useState<ReadyOrder[] | null>(null)
  const [partners, setPartners] = useState<Partner[]>([])
  const [shipping, setShipping] = useState<ReadyOrder | null>(null)

  const load = useCallback(async () => {
    try {
      const [o, p] = await Promise.all([axios.get('/api/admin/delivery/orders'), axios.get('/api/admin/delivery/partners')])
      setOrders(o.data.orders)
      setPartners((p.data.partners as Partner[]).filter((x) => x.active))
    } catch (e) {
      toast.error(errMsg(e, 'Could not load orders'))
    }
  }, [])
  useEffect(() => {
    load() // eslint-disable-line react-hooks/set-state-in-effect -- async fetch, state is set after it resolves
  }, [load])

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <PageHead icon={PackageSearch} title="Ship orders" sub="Hand accepted orders to a courier">
        <button onClick={load} className={btn.ghost}>
          <RefreshCcw className="h-4 w-4" /> Refresh
        </button>
        <Link href="/admin/delivery/tracking" className={btn.ghost}>
          <Truck className="h-4 w-4" /> Tracking
        </Link>
      </PageHead>

      {partners.length === 0 && orders !== null && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle className="h-4 w-4" /> No delivery partner yet.
          <Link href="/admin/delivery" className="font-bold underline">
            Add one
          </Link>
        </div>
      )}

      {orders === null ? (
        <div className="h-48 animate-pulse rounded-3xl bg-white" />
      ) : orders.length === 0 ? (
        <Empty icon={PackageCheck}>Nothing waiting to ship. New orders appear here once they are placed (online orders after payment).</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {orders.map((o) => (
            <Card key={o._id} className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-gray-900">#{o.code}</p>
                  <p className="text-xs text-gray-500">
                    {when(o.createdAt, true)} · {o.status === 'pending' ? 'not accepted yet' : o.status}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-black text-gray-900">{inr(o.total)}</p>
                  <span className={`text-[10px] font-bold ${o.cod ? 'text-amber-700' : 'text-emerald-700'}`}>{o.cod ? 'COD — collect cash' : 'PREPAID'}</span>
                </div>
              </div>
              <p className="flex items-start gap-1.5 text-xs text-gray-600">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F2541B]" />
                <span>
                  <b className="text-gray-800">{o.customer}</b> · {o.mobile}
                  <br />
                  {[o.city, o.state, o.pincode].filter(Boolean).join(', ') || o.address}
                </span>
              </p>
              {!o.addressOk && <p className="rounded-xl bg-amber-50 p-2 text-[11px] text-amber-800">Pincode / city / state missing — couriers like Shiprocket need them.</p>}
              <ul className="space-y-0.5 text-xs text-gray-500">
                {o.items.slice(0, 3).map((t, i) => (
                  <li key={i} className="truncate">{t}</li>
                ))}
                {o.items.length > 3 && <li>+{o.items.length - 3} more</li>}
              </ul>
              <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-gray-400">~{o.weightKg} kg</span>
                <button onClick={() => setShipping(o)} disabled={partners.length === 0} className={btn.primary}>
                  <Send className="h-4 w-4" /> Ship
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {shipping && (
        <ShipDialog
          order={shipping}
          partners={partners}
          onClose={() => setShipping(null)}
          onDone={() => {
            setShipping(null)
            load()
          }}
        />
      )}
    </div>
  )
}

function ShipDialog({ order, partners, onClose, onDone }: { order: ReadyOrder; partners: Partner[]; onClose: () => void; onDone: () => void }) {
  const [partnerId, setPartnerId] = useState((partners.find((p) => p.isDefault) ?? partners[0])?._id ?? '')
  const partner = partners.find((p) => p._id === partnerId)
  const cfg = (partner?.config ?? {}) as Record<string, number | string | boolean>
  const [weight, setWeight] = useState(String(order.weightKg))
  const [dims, setDims] = useState({ length: '', breadth: '', height: '' })
  const [rates, setRates] = useState<Rate[] | null>(null)
  const [courierId, setCourierId] = useState<number | null>(null)
  const [loadingRates, setLoadingRates] = useState(false)
  const [pickup, setPickup] = useState(true)
  const [manual, setManual] = useState({ courierName: '', awb: '', trackingUrl: '', status: 'picked_up', charge: '' })
  const [busy, setBusy] = useState(false)

  const getRates = useCallback(async () => {
    if (!partner || partner.type !== 'shiprocket') return
    setLoadingRates(true)
    setRates(null)
    try {
      const { data } = await axios.post('/api/admin/delivery/rates', { orderId: order._id, partnerId: partner._id, weightKg: Number(weight) || undefined })
      setRates(data.rates)
      setCourierId(data.suggested)
      if (!data.rates.length) toast.error('No courier delivers to this pincode')
    } catch (e) {
      toast.error(errMsg(e, 'Could not get rates'), { duration: 6000 })
    } finally {
      setLoadingRates(false)
    }
  }, [partner, order._id, weight])

  useEffect(() => {
    setRates(null)
    setCourierId(null)
    setPickup(cfg.autoPickup !== false)
    if (partner?.type === 'shiprocket' && order.addressOk) getRates()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partnerId])

  const ship = async () => {
    if (!partner) return
    setBusy(true)
    try {
      const { data } = await axios.post('/api/admin/delivery/shipments', {
        orderId: order._id,
        partnerId: partner._id,
        courierId: courierId ?? undefined,
        schedulePickup: pickup,
        pkg: { weightKg: Number(weight) || undefined, length: Number(dims.length) || undefined, breadth: Number(dims.breadth) || undefined, height: Number(dims.height) || undefined },
        manual: partner.type === 'manual' ? { ...manual, charge: Number(manual.charge) || undefined } : undefined,
      })
      if (data.warnings?.length) toast(data.message, { icon: '⚠️', duration: 8000 })
      else toast.success(data.message, { duration: 6000 })
      onDone()
    } catch (e) {
      toast.error(errMsg(e, 'Could not ship'), { duration: 8000 })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Ship order #${order.code}`} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Delivery partner">
          <select value={partnerId} onChange={(e) => setPartnerId(e.target.value)} className={input}>
            {partners.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
                {p.isDefault ? ' (default)' : ''}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid grid-cols-4 gap-2">
          <Field label="Kg">
            <input type="number" step="0.05" min={0.05} value={weight} onChange={(e) => setWeight(e.target.value)} className={input} />
          </Field>
          {(['length', 'breadth', 'height'] as const).map((k) => (
            <Field key={k} label={`${k[0].toUpperCase()} cm`}>
              <input type="number" min={1} value={dims[k]} placeholder={String(cfg[k] ?? '')} onChange={(e) => setDims({ ...dims, [k]: e.target.value })} className={input} />
            </Field>
          ))}
        </div>

        {partner?.type === 'shiprocket' ? (
          <>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Courier</p>
              <button onClick={getRates} disabled={loadingRates} className="text-xs font-bold text-[#F2541B] hover:underline">
                {loadingRates ? 'Checking…' : 'Refresh rates'}
              </button>
            </div>
            {loadingRates ? (
              <div className="h-24 animate-pulse rounded-2xl bg-gray-50" />
            ) : rates && rates.length > 0 ? (
              <ul className="max-h-60 space-y-1.5 overflow-y-auto">
                {rates.map((r) => (
                  <li key={r.courierId}>
                    <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-sm ${courierId === r.courierId ? 'border-[#F2541B] bg-[#FFF6F1]' : 'border-gray-100 hover:border-gray-300'}`}>
                      <input type="radio" name="courier" checked={courierId === r.courierId} onChange={() => setCourierId(r.courierId)} className="accent-[#F2541B]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-gray-900">
                          {r.name} {r.recommended && <Zap className="inline h-3.5 w-3.5 text-[#F2541B]" aria-label="recommended" />}
                        </span>
                        <span className="text-xs text-gray-500">
                          {r.days ? `${r.days} day${r.days === 1 ? '' : 's'}` : r.etd || ''}
                          {r.rating ? ` · ★ ${r.rating}` : ''}
                        </span>
                      </span>
                      <span className="font-bold text-gray-900">{inr(r.rate)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl bg-gray-50 p-3 text-xs text-gray-500">
                {order.addressOk ? 'No rates yet. Shiprocket will pick a courier for you if you ship anyway.' : 'Add pincode / city / state to the order address to get rates.'}
              </p>
            )}
            <label className="flex items-center gap-3 rounded-2xl bg-gray-50 p-3 text-sm font-semibold text-gray-800">
              <input type="checkbox" checked={pickup} onChange={(e) => setPickup(e.target.checked)} className="h-4 w-4 accent-[#F2541B]" />
              Request pickup now
            </label>
          </>
        ) : partner ? (
          <>
            <p className="rounded-2xl bg-gray-50 p-3 text-xs text-gray-600">
              Book the parcel on {String(cfg.courierName || partner.name)}’s app or counter, then enter the tracking details here.
            </p>
            <Field label="Courier name">
              <input value={manual.courierName} onChange={(e) => setManual({ ...manual, courierName: e.target.value })} placeholder={String(cfg.courierName || partner.name)} className={input} />
            </Field>
            <Field label="Tracking / AWB number">
              <input value={manual.awb} onChange={(e) => setManual({ ...manual, awb: e.target.value })} className={input} />
            </Field>
            <Field label="Tracking link (optional)" hint={cfg.trackingUrlTemplate ? 'Leave empty to build it from the number' : undefined}>
              <input value={manual.trackingUrl} onChange={(e) => setManual({ ...manual, trackingUrl: e.target.value })} placeholder="https://…" className={input} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Current status">
                <select value={manual.status} onChange={(e) => setManual({ ...manual, status: e.target.value })} className={input}>
                  <option value="booked">Booked</option>
                  <option value="pickup_scheduled">Pickup scheduled</option>
                  <option value="picked_up">Picked up</option>
                  <option value="in_transit">In transit</option>
                  <option value="out_for_delivery">Out for delivery</option>
                </select>
              </Field>
              <Field label="Courier charge ₹ (optional)">
                <input type="number" min={0} value={manual.charge} onChange={(e) => setManual({ ...manual, charge: e.target.value })} className={input} />
              </Field>
            </div>
          </>
        ) : null}

        {order.cod && <p className="text-xs text-amber-700">Cash on delivery: the courier collects {inr(order.total)}.</p>}

        <button onClick={ship} disabled={busy || !partner} className={btn.primary + ' w-full py-3'}>
          <Send className="h-4 w-4" /> {busy ? 'Booking…' : partner?.type === 'shiprocket' ? 'Ship with Shiprocket' : 'Save shipment'}
        </button>
      </div>
    </Modal>
  )
}
