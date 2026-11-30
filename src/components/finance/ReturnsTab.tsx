'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Check, FileText, Package, PackageCheck, RotateCcw, Truck, Undo2, X } from 'lucide-react'
import { Empty, Field, Modal, Pill, btn, errMsg, inr, input, when } from './ui'
import { RETURN_STATUS_LABEL } from '@/lib/returnReasons'

type R = {
  _id: string
  order: string
  orderCode: string
  customer: string
  mobile: string
  email: string
  paymentMethod: 'cod' | 'online'
  canAutoRefund: boolean
  orderTotal: number
  alreadyRefunded: number
  invoiceNo: string | null
  items: { name: string; unit?: string; variant?: string; price: number; quantity: number; image?: string }[]
  reason: string
  details?: string
  status: string
  refundAmount: number
  refundMethod?: string
  refundRef?: string
  refundStatus?: string
  restocked?: boolean
  adminNote?: string
  history: { status: string; at: string; note?: string }[]
  createdAt: string
}

const FILTERS = [
  ['open', 'Needs action'],
  ['refunded', 'Refunded'],
  ['rejected', 'Rejected'],
  ['all', 'All'],
] as const

const STEPS = ['requested', 'approved', 'picked_up', 'received', 'refunded']

export default function ReturnsTab({ onChanged }: { onChanged: () => void }) {
  const [status, setStatus] = useState('open')
  const [list, setList] = useState<R[] | null>(null)
  const [dialog, setDialog] = useState<{ r: R; kind: 'approve' | 'reject' | 'refund' } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/admin/finance/returns', { params: { status } })
      setList(data.returns)
    } catch (e) {
      toast.error(errMsg(e, 'Could not load returns'))
    }
  }, [status])
  useEffect(() => {
    setList(null)
    load()
  }, [load])

  const act = async (r: R, action: string, extra: Record<string, unknown> = {}) => {
    setBusy(r._id + action)
    try {
      const { data } = await axios.patch(`/api/admin/finance/returns/${r._id}`, { action, ...extra })
      toast.success(data.message)
      setDialog(null)
      load()
      onChanged()
    } catch (e) {
      toast.error(errMsg(e), { duration: 6000 })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-white p-1 shadow-sm sm:inline-flex">
        {FILTERS.map(([v, l]) => (
          <button
            key={v}
            onClick={() => setStatus(v)}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold ${status === v ? 'bg-[#FFF1EA] text-[#F2541B]' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {l}
          </button>
        ))}
      </div>

      {list === null ? (
        <div className="h-40 animate-pulse rounded-3xl bg-white" />
      ) : list.length === 0 ? (
        <Empty icon={Undo2}>{status === 'open' ? 'No returns waiting — all clear' : 'No returns here'}</Empty>
      ) : (
        list.map((r) => {
          const step = STEPS.indexOf(r.status)
          return (
            <article key={r._id} className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-gray-900">
                    Return on order #{r.orderCode}
                    <span className="ml-2 text-xs font-medium text-gray-400">{when(r.createdAt, true)}</span>
                  </p>
                  <p className="text-xs text-gray-500">
                    {r.customer} · {r.mobile}
                    {r.email ? ` · ${r.email}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Pill value={r.status} label={RETURN_STATUS_LABEL[r.status]} />
                  <span className="text-lg font-black text-gray-900">{inr(r.refundAmount)}</span>
                </div>
              </header>

              {/* progress */}
              {r.status !== 'rejected' && (
                <ol className="mt-4 flex gap-1">
                  {STEPS.map((s, i) => (
                    <li key={s} className="flex-1">
                      <span className={`block h-1.5 rounded-full ${i <= step ? 'bg-[#F2541B]' : 'bg-gray-100'}`} />
                      <span className={`mt-1 block truncate text-[10px] ${i <= step ? 'font-bold text-gray-700' : 'text-gray-400'}`}>{RETURN_STATUS_LABEL[s].replace('Return ', '')}</span>
                    </li>
                  ))}
                </ol>
              )}

              <div className="mt-4 grid gap-4 md:grid-cols-[1.3fr_1fr]">
                <ul className="space-y-2">
                  {r.items.map((it, i) => (
                    <li key={i} className="flex items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-gray-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {it.image ? <img src={it.image} alt="" className="h-full w-full object-contain p-1" /> : <Package className="h-4 w-4 text-gray-300" />}
                      </span>
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="block truncate font-medium text-gray-900">{it.name}</span>
                        <span className="text-xs text-gray-500">
                          {it.variant || it.unit} · Qty {it.quantity}
                        </span>
                      </span>
                      <span className="text-sm font-semibold">{inr(it.price * it.quantity)}</span>
                    </li>
                  ))}
                </ul>
                <div className="space-y-2 rounded-2xl bg-gray-50 p-3 text-sm">
                  <p>
                    <span className="font-semibold text-gray-900">{r.reason}</span>
                    {r.details && <span className="block text-gray-600">“{r.details}”</span>}
                  </p>
                  <p className="text-xs text-gray-500">
                    Paid by {r.paymentMethod === 'online' ? 'online payment' : 'cash on delivery'} · order total {inr(r.orderTotal)}
                    {r.alreadyRefunded > 0 && ` · ${inr(r.alreadyRefunded)} already refunded`}
                  </p>
                  {r.adminNote && <p className="text-xs text-gray-600">Note: {r.adminNote}</p>}
                  {r.status === 'refunded' && (
                    <p className="text-xs text-gray-600">
                      Refunded via {r.refundMethod === 'razorpay' ? 'Razorpay' : r.refundMethod}
                      {r.refundRef ? ` · ${r.refundRef}` : ''}
                      {r.refundStatus === 'pending' ? ' · reaching the customer in 5–7 days' : ''}
                    </p>
                  )}
                  {r.restocked && <p className="text-xs text-gray-600">Stock added back</p>}
                </div>
              </div>

              <footer className="mt-4 flex flex-wrap gap-2">
                {r.status === 'requested' && (
                  <>
                    <button onClick={() => setDialog({ r, kind: 'approve' })} className={btn.primary}>
                      <Check className="h-4 w-4" /> Approve
                    </button>
                    <button onClick={() => setDialog({ r, kind: 'reject' })} className={btn.danger}>
                      <X className="h-4 w-4" /> Reject
                    </button>
                  </>
                )}
                {r.status === 'approved' && (
                  <button disabled={!!busy} onClick={() => act(r, 'picked_up')} className={btn.ghost}>
                    <Truck className="h-4 w-4" /> Picked up
                  </button>
                )}
                {(r.status === 'approved' || r.status === 'picked_up') && (
                  <button disabled={!!busy} onClick={() => act(r, 'received')} className={btn.ghost}>
                    <PackageCheck className="h-4 w-4" /> Received (add stock back)
                  </button>
                )}
                {['approved', 'picked_up', 'received'].includes(r.status) && (
                  <button onClick={() => setDialog({ r, kind: 'refund' })} className={btn.primary}>
                    <RotateCcw className="h-4 w-4" /> Refund {inr(r.refundAmount)}
                  </button>
                )}
                {r.status === 'approved' && (
                  <button onClick={() => setDialog({ r, kind: 'reject' })} className={btn.danger}>
                    <X className="h-4 w-4" /> Reject
                  </button>
                )}
                <Link href={`/invoice/${r.order}`} target="_blank" className={btn.ghost + ' ml-auto'}>
                  <FileText className="h-4 w-4" /> Bill
                </Link>
              </footer>
            </article>
          )
        })
      )}

      {dialog?.kind === 'approve' && (
        <ApproveDialog r={dialog.r} busy={!!busy} onClose={() => setDialog(null)} onSave={(amt, note) => act(dialog.r, 'approve', { refundAmount: amt, note })} />
      )}
      {dialog?.kind === 'reject' && <RejectDialog busy={!!busy} onClose={() => setDialog(null)} onSave={(note) => act(dialog.r, 'reject', { note })} />}
      {dialog?.kind === 'refund' && (
        <RefundDialog r={dialog.r} busy={!!busy} onClose={() => setDialog(null)} onSave={(method, ref) => act(dialog.r, 'refund', { method, ref })} />
      )}
    </div>
  )
}

function ApproveDialog({ r, busy, onClose, onSave }: { r: R; busy: boolean; onClose: () => void; onSave: (amount: string, note: string) => void }) {
  const left = Math.round((r.orderTotal - r.alreadyRefunded) * 100) / 100
  const [amount, setAmount] = useState(String(r.refundAmount))
  const [note, setNote] = useState('')
  return (
    <Modal title={`Approve return #${r.orderCode}`} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Refund amount" hint={`Suggested from item prices minus the coupon share. Max ${inr(left)}.`}>
          <input type="number" min={0} max={left} value={amount} onChange={(e) => setAmount(e.target.value)} className={input} />
        </Field>
        <Field label="Note for the customer (optional)">
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Our courier will pick it up tomorrow" className={input} />
        </Field>
        <button disabled={busy} onClick={() => onSave(amount, note)} className={btn.primary + ' w-full py-3'}>
          Approve return
        </button>
      </div>
    </Modal>
  )
}

function RejectDialog({ busy, onClose, onSave }: { busy: boolean; onClose: () => void; onSave: (note: string) => void }) {
  const [note, setNote] = useState('')
  return (
    <Modal title="Reject return" onClose={onClose}>
      <Field label="Reason (the customer sees this)">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={300} className={input} autoFocus />
      </Field>
      <button disabled={busy || note.trim().length < 3} onClick={() => onSave(note.trim())} className={btn.danger + ' mt-4 w-full py-3'}>
        Reject return
      </button>
    </Modal>
  )
}

function RefundDialog({ r, busy, onClose, onSave }: { r: R; busy: boolean; onClose: () => void; onSave: (method: string, ref: string) => void }) {
  const [method, setMethod] = useState(r.canAutoRefund ? 'auto' : 'upi')
  const [ref, setRef] = useState('')
  const needsRef = method === 'upi' || method === 'bank'
  return (
    <Modal title={`Refund ${inr(r.refundAmount)}`} onClose={onClose}>
      <div className="space-y-4">
        <Field label="How">
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={input}>
            {r.canAutoRefund && <option value="auto">Automatic — back to the customer’s card / UPI (Razorpay)</option>}
            <option value="upi">I paid by UPI</option>
            <option value="bank">I paid by bank transfer</option>
            <option value="cash">I paid in cash</option>
          </select>
        </Field>
        {method !== 'auto' && (
          <Field label="Reference" hint={needsRef ? 'UPI / bank transaction id' : 'Optional'}>
            <input value={ref} onChange={(e) => setRef(e.target.value)} maxLength={60} className={input} />
          </Field>
        )}
        <button disabled={busy || (needsRef && ref.trim().length < 4)} onClick={() => onSave(method, ref.trim())} className={btn.primary + ' w-full py-3'}>
          {busy ? 'Processing…' : `Refund ${inr(r.refundAmount)}`}
        </button>
      </div>
    </Modal>
  )
}
