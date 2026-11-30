'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import axios from 'axios'
import toast from 'react-hot-toast'
import { ChevronDown, Copy, ExternalLink, FileText, MapPin, RefreshCcw, Truck, XCircle, CalendarClock, Barcode } from 'lucide-react'
import { Empty, btn, errMsg, inr, when } from '@/components/finance/ui'
import { PageHead, SHIP_LABEL, ShipPill } from '@/components/delivery/admin/shared'

type Ship = {
  _id: string
  order: string
  orderCode: string
  customer: string
  mobile: string
  city: string
  pincode: string
  orderStatus: string
  total: number
  partnerType: 'shiprocket' | 'manual'
  partnerName: string
  courierName?: string
  status: string
  awb?: string
  trackingUrl?: string
  labelUrl?: string
  pickupDate?: string
  etd?: string
  codAmount: number
  charge?: number
  lastError?: string
  events: { at: string; label: string; location?: string; status?: string }[]
  createdAt: string
  updatedAt: string
}

const VIEWS = [
  ['active', 'In progress'],
  ['issues', 'Problems'],
  ['delivered', 'Delivered'],
  ['all', 'All'],
] as const

const MANUAL_NEXT = ['pickup_scheduled', 'picked_up', 'in_transit', 'out_for_delivery', 'failed_attempt', 'delivered', 'rto', 'rto_delivered', 'lost']

export default function TrackingPage() {
  const [view, setView] = useState('active')
  // ?view=issues when opened from a delivery-problem notification
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get('view')
    if (v && ['active', 'issues', 'delivered', 'all'].includes(v)) setView(v)
  }, [])
  const [list, setList] = useState<Ship[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/admin/delivery/shipments', { params: { view } })
      setList(data.shipments)
    } catch (e) {
      toast.error(errMsg(e, 'Could not load shipments'))
    }
  }, [view])
  useEffect(() => {
    setList(null)
    load()
  }, [load])

  const act = async (s: Ship, action: string, extra: Record<string, unknown> = {}) => {
    if (action === 'cancel' && !window.confirm(`Cancel the shipment for order #${s.orderCode}?`)) return
    setBusy(s._id + action)
    try {
      const { data } = await axios.patch(`/api/admin/delivery/shipments/${s._id}`, { action, ...extra })
      if (action === 'label' && data.url) window.open(data.url, '_blank', 'noopener')
      else toast.success(data.message)
      load()
    } catch (e) {
      toast.error(errMsg(e), { duration: 7000 })
      load()
    } finally {
      setBusy(null)
    }
  }

  const refreshAll = async () => {
    setBusy('all')
    try {
      const { data } = await axios.post('/api/admin/delivery/shipments/refresh-all')
      toast.success(data.message)
      load()
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <PageHead icon={Truck} title="Tracking" sub="Every parcel with a courier, updated live">
        <button onClick={refreshAll} disabled={busy === 'all'} className={btn.ghost}>
          <RefreshCcw className={`h-4 w-4 ${busy === 'all' ? 'animate-spin' : ''}`} /> Update all from courier
        </button>
        <Link href="/admin/delivery/assign-orders" className={btn.primary}>
          Ship orders
        </Link>
      </PageHead>

      <div className="inline-flex gap-1 overflow-x-auto rounded-xl bg-white p-1 shadow-sm">
        {VIEWS.map(([v, l]) => (
          <button key={v} onClick={() => setView(v)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold ${view === v ? 'bg-[#FFF1EA] text-[#F2541B]' : 'text-gray-500 hover:text-gray-700'}`}>
            {l}
          </button>
        ))}
      </div>

      {list === null ? (
        <div className="h-48 animate-pulse rounded-3xl bg-white" />
      ) : list.length === 0 ? (
        <Empty icon={Truck}>{view === 'issues' ? 'No delivery problems' : 'No shipments here'}</Empty>
      ) : (
        <div className="space-y-3">
          {list.map((s) => {
            const isOpen = open === s._id
            const final = ['delivered', 'rto_delivered', 'cancelled', 'lost'].includes(s.status)
            return (
              <article key={s._id} className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-bold text-gray-900">
                      #{s.orderCode} <ShipPill status={s.status} />
                      {s.codAmount > 0 && <span className="text-[10px] font-bold text-amber-700">COD {inr(s.codAmount)}</span>}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      <MapPin className="inline h-3 w-3" /> {s.customer} · {s.city} {s.pincode} · {s.mobile}
                    </p>
                    <p className="mt-1 text-xs text-gray-600">
                      {s.courierName || s.partnerName}
                      {s.courierName && s.courierName !== s.partnerName ? ` via ${s.partnerName}` : ''}
                      {s.awb && (
                        <>
                          {' · AWB '}
                          <button onClick={() => navigator.clipboard.writeText(s.awb!).then(() => toast.success('AWB copied'))} className="font-mono font-semibold text-gray-900 hover:text-[#F2541B]">
                            {s.awb} <Copy className="inline h-3 w-3" />
                          </button>
                        </>
                      )}
                      {s.pickupDate && ` · pickup ${s.pickupDate}`}
                      {s.etd && ` · ETA ${s.etd}`}
                    </p>
                    {s.events[0] && (
                      <p className="mt-1 text-xs text-gray-400">
                        Latest: {s.events[0].label}
                        {s.events[0].location ? `, ${s.events[0].location}` : ''} · {when(s.events[0].at, true)}
                      </p>
                    )}
                    {s.lastError && !final && <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-800">{s.lastError}</p>}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {s.trackingUrl && (
                      <a href={s.trackingUrl} target="_blank" rel="noopener" className={btn.ghost + ' px-2.5 py-1.5 text-xs'}>
                        <ExternalLink className="h-3.5 w-3.5" /> Track
                      </a>
                    )}
                    {s.partnerType === 'shiprocket' && !final && (
                      <>
                        {s.awb ? (
                          <>
                            <button disabled={!!busy} onClick={() => act(s, 'refresh')} className={btn.ghost + ' px-2.5 py-1.5 text-xs'}>
                              <RefreshCcw className={`h-3.5 w-3.5 ${busy === s._id + 'refresh' ? 'animate-spin' : ''}`} /> Update
                            </button>
                            <button disabled={!!busy} onClick={() => act(s, 'label')} className={btn.ghost + ' px-2.5 py-1.5 text-xs'}>
                              <FileText className="h-3.5 w-3.5" /> Label
                            </button>
                            {['awb_assigned', 'booked'].includes(s.status) && (
                              <button disabled={!!busy} onClick={() => act(s, 'pickup')} className={btn.ghost + ' px-2.5 py-1.5 text-xs'}>
                                <CalendarClock className="h-3.5 w-3.5" /> Request pickup
                              </button>
                            )}
                          </>
                        ) : (
                          <button disabled={!!busy} onClick={() => act(s, 'awb')} className={btn.primary + ' px-2.5 py-1.5 text-xs'}>
                            <Barcode className="h-3.5 w-3.5" /> Assign AWB
                          </button>
                        )}
                      </>
                    )}
                    {s.partnerType === 'manual' && !final && (
                      <select
                        aria-label="Update status"
                        value=""
                        disabled={!!busy}
                        onChange={(e) => e.target.value && act(s, 'status', { status: e.target.value })}
                        className="rounded-xl border border-gray-200 bg-white px-2 py-1.5 text-xs font-semibold text-gray-700"
                      >
                        <option value="">Update status…</option>
                        {MANUAL_NEXT.filter((x) => x !== s.status).map((x) => (
                          <option key={x} value={x}>
                            {SHIP_LABEL[x]}
                          </option>
                        ))}
                      </select>
                    )}
                    {!final && ['booked', 'awb_assigned', 'pickup_scheduled'].includes(s.status) && (
                      <button disabled={!!busy} onClick={() => act(s, 'cancel')} className={btn.danger + ' px-2.5 py-1.5 text-xs'}>
                        <XCircle className="h-3.5 w-3.5" /> Cancel
                      </button>
                    )}
                    <button onClick={() => setOpen(isOpen ? null : s._id)} aria-expanded={isOpen} className="rounded-xl p-1.5 text-gray-400 hover:bg-gray-50" aria-label="Show timeline">
                      <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <ol className="mt-4 space-y-2 border-l-2 border-gray-100 pl-4">
                    {s.events.map((e, i) => (
                      <li key={i} className="relative text-xs">
                        <span className={`absolute -left-5.25 top-1 h-2.5 w-2.5 rounded-full ${i === 0 ? 'bg-[#F2541B]' : 'bg-gray-300'}`} />
                        <p className="font-semibold text-gray-800">{e.label}</p>
                        <p className="text-gray-400">
                          {when(e.at, true)}
                          {e.location ? ` · ${e.location}` : ''}
                        </p>
                      </li>
                    ))}
                    {s.charge ? <li className="text-xs text-gray-500">Courier charge: {inr(s.charge)}</li> : null}
                  </ol>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
