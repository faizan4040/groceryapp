'use client'

import { useState } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Minus, Package, Plus, X } from 'lucide-react'

type Item = { name: string; price: number; unit: string; quantity: number; image?: string }

/** Customer picks which delivered items to send back, how many, and why. */
export default function ReturnRequestDialog({
  orderId,
  code,
  items,
  alreadyReturned,
  reasons,
  onClose,
  onDone,
}: {
  orderId: string
  code: string
  items: Item[]
  alreadyReturned: Map<number, number>
  reasons: string[]
  onClose: () => void
  onDone: () => void
}) {
  const [qty, setQty] = useState<Record<number, number>>({})
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)

  const maxFor = (i: number) => Math.max(0, items[i].quantity - (alreadyReturned.get(i) ?? 0))
  const chosen = Object.entries(qty).filter(([, q]) => q > 0)
  const value = chosen.reduce((n, [i, q]) => n + items[Number(i)].price * q, 0)

  const submit = async () => {
    if (chosen.length === 0) return toast.error('Choose at least one item')
    if (!reason) return toast.error('Choose a reason')
    if (reason === 'Other' && details.trim().length < 5) return toast.error('Tell us a little about the problem')
    setBusy(true)
    try {
      const { data } = await axios.post('/api/returns', {
        orderId,
        items: chosen.map(([index, quantity]) => ({ index: Number(index), quantity })),
        reason,
        details: details.trim(),
      })
      toast.success(data.message)
      onDone()
    } catch (e) {
      toast.error((axios.isAxiosError(e) && e.response?.data?.message) || 'Could not submit the return')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/40 sm:place-items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Return items" className="max-h-[92vh] w-full overflow-y-auto rounded-t-[26px] bg-white p-5 sm:max-w-lg sm:rounded-[26px] sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-heading text-xl font-extrabold text-neutral-950">Return items</h3>
            <p className="text-xs text-neutral-500">Order #{code}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-2 text-neutral-400 hover:bg-neutral-100">
            <X size={18} />
          </button>
        </div>

        <p className="mb-2 text-sm font-semibold text-neutral-800">Which items?</p>
        <ul className="space-y-2">
          {items.map((it, i) => {
            const max = maxFor(i)
            const q = qty[i] ?? 0
            return (
              <li key={i} className={`flex items-center gap-3 rounded-2xl border p-2.5 ${q > 0 ? 'border-[#E4553A] bg-[#FFF6F2]' : 'border-[#EFE6D8]'} ${max === 0 ? 'opacity-50' : ''}`}>
                <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#F6F1EA]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {it.image ? <img src={it.image} alt="" className="h-full w-full object-contain p-1" /> : <Package size={16} className="text-neutral-400" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-neutral-900">{it.name}</span>
                  <span className="text-xs text-neutral-500">{max === 0 ? 'Already returned' : `${it.unit} · bought ${it.quantity}`}</span>
                </span>
                {max > 0 && (
                  <span className="flex items-center gap-1">
                    <button type="button" aria-label={`Fewer ${it.name}`} disabled={q === 0} onClick={() => setQty({ ...qty, [i]: q - 1 })} className="grid h-8 w-8 place-items-center rounded-full border border-[#E8DCCB] disabled:opacity-30">
                      <Minus size={14} />
                    </button>
                    <span className="w-6 text-center text-sm font-bold">{q}</span>
                    <button type="button" aria-label={`More ${it.name}`} disabled={q >= max} onClick={() => setQty({ ...qty, [i]: q + 1 })} className="grid h-8 w-8 place-items-center rounded-full border border-[#E8DCCB] disabled:opacity-30">
                      <Plus size={14} />
                    </button>
                  </span>
                )}
              </li>
            )
          })}
        </ul>

        <p className="mb-2 mt-5 text-sm font-semibold text-neutral-800">What went wrong?</p>
        <div className="flex flex-wrap gap-2">
          {reasons.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${reason === r ? 'border-[#E4553A] bg-[#E4553A] text-white' : 'border-[#E8DCCB] text-neutral-700 hover:border-neutral-900'}`}
            >
              {r}
            </button>
          ))}
        </div>
        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder={reason === 'Other' ? 'Please describe the problem' : 'Anything else we should know? (optional)'}
          className="mt-3 w-full rounded-2xl border border-[#E8DCCB] px-3 py-2.5 text-sm outline-none focus:border-[#E4553A]"
        />

        <div className="mt-4 rounded-2xl bg-[#FDFAF5] p-3 text-xs text-neutral-600">
          Items worth <b className="text-neutral-900">₹{Math.round(value).toLocaleString('en-IN')}</b> selected. After we approve and collect them, the refund goes back to your original payment method
          (online payments) or to you by UPI/bank (cash orders). Any coupon discount is shared across the items; delivery charges are not refunded.
        </div>

        <button onClick={submit} disabled={busy || chosen.length === 0 || !reason} className="mt-4 w-full cursor-pointer rounded-full bg-[#E4553A] py-3.5 text-sm font-bold text-white disabled:opacity-50">
          {busy ? 'Sending…' : 'Request return'}
        </button>
      </div>
    </div>
  )
}
