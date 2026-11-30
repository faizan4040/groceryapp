'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import axios from 'axios'
import toast from 'react-hot-toast'
import { ChevronLeft, ChevronRight, FileText, Receipt, RefreshCcw, RotateCcw, Search } from 'lucide-react'
import { Empty, Field, Modal, Pill, btn, errMsg, inr, input, when } from './ui'

type Txn = {
  _id: string
  code: string
  invoiceNo: string | null
  customer: string
  mobile: string
  email: string
  address: string
  items: { name: string; price: number; quantity: number; unit: string; image?: string }[]
  itemsTotal: number
  discount: number
  couponCode: string | null
  deliveryFee: number
  total: number
  method: 'cod' | 'online'
  isPaid: boolean
  paidAt: string | null
  orderStatus: string
  payment: string
  refunded: number
  returnStatus: string | null
  txnId: string | null
  createdAt: string
}

const FILTERS = [
  ['all', 'All'],
  ['paid', 'Paid'],
  ['pending', 'Pending'],
  ['online', 'Online'],
  ['cod', 'COD'],
  ['refunded', 'Refunded'],
  ['cancelled', 'Cancelled'],
] as const

export default function TransactionsTab({ onChanged }: { onChanged: () => void }) {
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<{ transactions: Txn[]; total: number; pages: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState<Txn | null>(null)
  const [refundFor, setRefundFor] = useState<Txn | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await axios.get('/api/admin/finance/transactions', { params: { filter, q: query, page } })
      setData(data)
    } catch (e) {
      toast.error(errMsg(e, 'Could not load transactions'))
    } finally {
      setLoading(false)
    }
  }, [filter, query, page])

  useEffect(() => {
    load()
  }, [load])

  // search after typing stops
  useEffect(() => {
    const id = setTimeout(() => {
      setPage(1)
      setQuery(q.trim())
    }, 350)
    return () => clearTimeout(id)
  }, [q])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order #, invoice, name, mobile, txn id…" className={input + ' pl-10'} />
        </div>
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-gray-100 p-1">
          {FILTERS.map(([v, l]) => (
            <button
              key={v}
              onClick={() => {
                setFilter(v)
                setPage(1)
              }}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${filter === v ? 'bg-white text-[#F2541B] shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              {l}
            </button>
          ))}
        </div>
        <button onClick={load} className={btn.ghost} aria-label="Refresh">
          <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading && !data ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : !data || data.transactions.length === 0 ? (
        <Empty icon={Receipt}>No transactions found</Empty>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="border-b border-gray-100 bg-gray-50/60">
                <tr className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                  <th className="px-5 py-3">Order / customer</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3 text-right">Bill</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.transactions.map((t) => (
                  <tr key={t._id} onClick={() => setOpen(t)} className="cursor-pointer transition-colors hover:bg-[#FFF6F1]">
                    <td className="px-5 py-3.5">
                      <p className="text-sm font-bold text-gray-900">#{t.code}</p>
                      <p className="text-xs text-gray-500">{t.customer}{t.invoiceNo ? ` · ${t.invoiceNo}` : ''}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-gray-600">{when(t.createdAt)}</td>
                    <td className="px-5 py-3.5">
                      <span className={`rounded-lg px-2 py-1 text-[10px] font-bold ${t.method === 'online' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600'}`}>
                        {t.method === 'online' ? 'ONLINE' : 'COD'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-sm font-bold text-gray-900">
                      {inr(t.total)}
                      {t.refunded > 0 && <p className="text-[11px] font-semibold text-violet-600">− {inr(t.refunded)} refunded</p>}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        <Pill value={t.payment} />
                        {t.returnStatus && <Pill value={t.returnStatus} label={`return ${t.returnStatus.replace('_', ' ')}`} />}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/invoice/${t._id}`}
                        target="_blank"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[#F2541B] hover:bg-[#FFF1EA]"
                      >
                        <FileText className="h-3.5 w-3.5" /> Bill
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
            <span>{data.total} transaction{data.total === 1 ? '' : 's'}</span>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className={btn.ghost + ' px-2 py-1'} aria-label="Previous page">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span>
                Page {page} of {data.pages}
              </span>
              <button disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} className={btn.ghost + ' px-2 py-1'} aria-label="Next page">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {open && (
        <Modal title={`Order #${open.code}`} onClose={() => setOpen(null)}>
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-1.5">
              <Pill value={open.payment} />
              <Pill value="plain" label={`order ${open.orderStatus}`} />
              {open.returnStatus && <Pill value={open.returnStatus} label={`return ${open.returnStatus.replace('_', ' ')}`} />}
            </div>
            <div>
              <p className="font-semibold text-gray-900">{open.customer}</p>
              <p className="text-gray-500">{[open.mobile, open.email].filter(Boolean).join(' · ')}</p>
              <p className="text-gray-500">{open.address}</p>
            </div>
            <ul className="space-y-1.5 rounded-2xl bg-gray-50 p-3">
              {open.items.map((it, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span className="text-gray-600">
                    {it.name} · {it.unit} × {it.quantity}
                  </span>
                  <span className="font-medium">{inr(it.price * it.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1">
              <Row k="Items" v={inr(open.itemsTotal)} />
              {open.discount > 0 && <Row k={`Discount${open.couponCode ? ` (${open.couponCode})` : ''}`} v={`− ${inr(open.discount)}`} />}
              <Row k="Delivery" v={open.deliveryFee > 0 ? inr(open.deliveryFee) : 'Free'} />
              <Row k="Total" v={inr(open.total)} bold />
              {open.refunded > 0 && <Row k="Refunded" v={`− ${inr(open.refunded)}`} />}
            </dl>
            <div className="text-xs text-gray-500">
              {open.method === 'online' ? 'Online (Razorpay)' : 'Cash on delivery'}
              {open.txnId && ` · ${open.txnId}`}
              {open.paidAt && ` · paid ${when(open.paidAt, true)}`}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link href={`/invoice/${open._id}`} target="_blank" className={btn.primary}>
                <FileText className="h-4 w-4" /> View / download bill
              </Link>
              {open.isPaid && open.refunded < open.total && (
                <button
                  onClick={() => {
                    setRefundFor(open)
                    setOpen(null)
                  }}
                  className={btn.ghost}
                >
                  <RotateCcw className="h-4 w-4" /> Refund
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}

      {refundFor && (
        <RefundDialog
          txn={refundFor}
          onClose={() => setRefundFor(null)}
          onDone={() => {
            setRefundFor(null)
            load()
            onChanged()
          }}
        />
      )}
    </div>
  )
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? 'border-t border-gray-200 pt-1 font-bold text-gray-900' : 'text-gray-600'}`}>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  )
}

function RefundDialog({ txn, onClose, onDone }: { txn: Txn; onClose: () => void; onDone: () => void }) {
  const left = Math.round((txn.total - txn.refunded) * 100) / 100
  const auto = txn.method === 'online' && !!txn.txnId
  const [amount, setAmount] = useState(String(left))
  const [reason, setReason] = useState('')
  const [method, setMethod] = useState(auto ? 'auto' : 'upi')
  const [ref, setRef] = useState('')
  const [busy, setBusy] = useState(false)
  const [requestId] = useState(() => Math.random().toString(36).slice(2))

  const submit = async () => {
    const n = Number(amount)
    if (!(n > 0) || n > left) return toast.error(`Enter an amount between ₹1 and ${inr(left)}`)
    if (reason.trim().length < 3) return toast.error('Add a reason')
    if (method !== 'auto' && method !== 'cash' && ref.trim().length < 4) return toast.error('Add the UPI / bank reference number')
    setBusy(true)
    try {
      const { data } = await axios.post('/api/admin/finance/refund', { orderId: txn._id, amount: n, reason, method, ref, requestId })
      toast.success(data.message)
      onDone()
    } catch (e) {
      toast.error(errMsg(e, 'Refund failed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Refund order #${txn.code}`} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Amount" hint={`Up to ${inr(left)} can still be refunded`}>
          <input type="number" min={1} max={left} value={amount} onChange={(e) => setAmount(e.target.value)} className={input} />
        </Field>
        <Field label="Reason">
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="e.g. Pack arrived damaged" className={input} />
        </Field>
        <Field label="How">
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={input}>
            {auto && <option value="auto">Automatic — back to the customer’s card / UPI (Razorpay)</option>}
            <option value="upi">I paid by UPI</option>
            <option value="bank">I paid by bank transfer</option>
            <option value="cash">I paid in cash</option>
          </select>
        </Field>
        {method !== 'auto' && (
          <Field label="Reference" hint="UPI / bank transaction id — kept for your records">
            <input value={ref} onChange={(e) => setRef(e.target.value)} maxLength={60} className={input} />
          </Field>
        )}
        <button onClick={submit} disabled={busy} className={btn.primary + ' w-full py-3'}>
          {busy ? 'Processing…' : `Refund ${inr(Number(amount) || 0)}`}
        </button>
      </div>
    </Modal>
  )
}


