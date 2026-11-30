'use client'

import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { ArrowDownToLine, Building2, CheckCircle2, Landmark, RefreshCcw, Wallet, XCircle, Zap } from 'lucide-react'
import { Card, Empty, Field, Modal, Pill, Stat, btn, errMsg, inr, input, when } from './ui'
import type { Overview } from './OverviewTab'

type W = {
  _id: string
  amount: number
  status: string
  mode: 'razorpayx' | 'manual'
  payoutId?: string
  utr?: string
  failureReason?: string
  note?: string
  bank: { name: string; accountNumber: string; ifsc: string; bankName?: string }
  createdAt: string
  paidAt?: string
}

export default function WalletTab({ data, onChanged, go }: { data: Overview; onChanged: () => void; go: (t: string) => void }) {
  const w = data.wallet
  const [list, setList] = useState<W[] | null>(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [markPaid, setMarkPaid] = useState<W | null>(null)

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/admin/finance/withdrawals')
      setList(data.withdrawals)
    } catch (e) {
      toast.error(errMsg(e, 'Could not load withdrawals'))
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const withdraw = async () => {
    const n = Number(amount)
    if (!(n >= 1)) return toast.error('Enter an amount')
    if (n > w.available) return toast.error(`Only ${inr(w.available)} is available right now`)
    setBusy(true)
    try {
      const { data } = await axios.post('/api/admin/finance/withdrawals', { amount: n, note })
      toast.success(data.message, { duration: 6000 })
      setAmount('')
      setNote('')
      load()
      onChanged()
    } catch (e) {
      toast.error(errMsg(e, 'Withdrawal failed'), { duration: 6000 })
      load()
      onChanged()
    } finally {
      setBusy(false)
    }
  }

  const act = async (item: W, action: string, extra: Record<string, string> = {}) => {
    if (action === 'cancel' && !window.confirm(`Cancel this ${inr(item.amount)} withdrawal? The money goes back to your wallet.`)) return
    try {
      const { data } = await axios.patch(`/api/admin/finance/withdrawals/${item._id}`, { action, ...extra })
      toast.success(data.message)
      setMarkPaid(null)
      load()
      onChanged()
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Wallet} tone="brand" label="Withdrawable now" value={inr(w.available)} sub={`Released ${data.settings.holdHours} h after payment`} />
        <Stat
          icon={RefreshCcw}
          tone="warn"
          label="On hold"
          value={inr(w.onHold)}
          sub={w.nextRelease ? `${inr(w.nextRelease.amount)} frees up ${when(w.nextRelease.at, true)}` : 'Nothing waiting'}
        />
        <Stat icon={Building2} label="Total in wallet" value={inr(w.balance)} sub="Available + on hold" />
        <Stat icon={Landmark} label="Sent to bank" value={inr(w.withdrawn)} sub={`Refunds paid ${inr(w.refunds)}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <p className="flex items-center gap-2 text-sm font-bold text-gray-900">
            <ArrowDownToLine className="h-4 w-4 text-[#F2541B]" /> Withdraw to bank
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
            {data.payoutsConfigured ? (
              <>
                <Zap className="h-3.5 w-3.5 text-[#F2541B]" /> Instant bank transfer through RazorpayX
              </>
            ) : (
              <>Manual mode — you transfer the money, then mark it paid with the UTR</>
            )}
          </p>

          {!data.settings.bankReady ? (
            <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
              Add your bank account first.{' '}
              <button onClick={() => go('settings')} className="font-bold underline">
                Open settings
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <Field label="Amount">
                <div className="flex gap-2">
                  <input type="number" min={1} max={w.available} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className={input} />
                  <button type="button" onClick={() => setAmount(String(Math.max(0, w.available)))} className={btn.ghost}>
                    Max
                  </button>
                </div>
              </Field>
              <Field label="Note (optional)">
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className={input} />
              </Field>
              <button onClick={withdraw} disabled={busy || w.available < 1} className={btn.primary + ' w-full py-3'}>
                {busy ? 'Sending…' : w.available < 1 ? 'Nothing to withdraw yet' : `Withdraw ${inr(Number(amount) || 0)}`}
              </button>
            </div>
          )}
          <p className="mt-4 text-[11px] leading-relaxed text-gray-400">
            Online payments land in the wallet instantly; cash orders when the delivery is completed. Each payment can be withdrawn {data.settings.holdHours} hours later.
            Cash on delivery money is with your delivery partner until you collect it.
          </p>
        </Card>

        <Card className="p-0">
          <p className="px-5 pt-5 text-sm font-bold text-gray-900">Withdrawal history</p>
          {list === null ? (
            <div className="m-5 h-24 animate-pulse rounded-2xl bg-gray-50" />
          ) : list.length === 0 ? (
            <div className="p-5">
              <Empty icon={Landmark}>No withdrawals yet</Empty>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-gray-50">
              {list.map((x) => (
                <li key={x._id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-gray-900">{inr(x.amount)}</p>
                    <p className="truncate text-xs text-gray-500">
                      {when(x.createdAt, true)} · {x.bank.bankName || 'Bank'} ••••{x.bank.accountNumber?.slice(-4)}
                      {x.utr ? ` · UTR ${x.utr}` : ''}
                    </p>
                    {x.failureReason && <p className="text-xs text-red-500">{x.failureReason}</p>}
                  </div>
                  <Pill value={x.status} />
                  {(x.status === 'requested' || x.status === 'processing') && (
                    <div className="flex gap-1.5">
                      {x.mode === 'razorpayx' ? (
                        <button onClick={() => act(x, 'refresh')} className={btn.ghost + ' px-2.5 py-1.5 text-xs'}>
                          <RefreshCcw className="h-3.5 w-3.5" /> Refresh
                        </button>
                      ) : (
                        <button onClick={() => setMarkPaid(x)} className={btn.ghost + ' px-2.5 py-1.5 text-xs'}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Mark paid
                        </button>
                      )}
                      {x.status === 'requested' && (
                        <button onClick={() => act(x, 'cancel')} className={btn.danger + ' px-2.5 py-1.5 text-xs'}>
                          <XCircle className="h-3.5 w-3.5" /> Cancel
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {markPaid && <MarkPaid item={markPaid} onClose={() => setMarkPaid(null)} onSave={(utr) => act(markPaid, 'mark_paid', { utr })} />}
    </div>
  )
}

function MarkPaid({ item, onClose, onSave }: { item: W; onClose: () => void; onSave: (utr: string) => void }) {
  const [utr, setUtr] = useState('')
  return (
    <Modal title={`Mark ${inr(item.amount)} as paid`} onClose={onClose}>
      <p className="mb-4 text-sm text-gray-600">
        Send {inr(item.amount)} to {item.bank.name} — A/c {item.bank.accountNumber}, IFSC {item.bank.ifsc}. Then enter the bank’s UTR / reference number.
      </p>
      <Field label="UTR / reference">
        <input value={utr} onChange={(e) => setUtr(e.target.value)} maxLength={40} className={input} autoFocus />
      </Field>
      <button onClick={() => onSave(utr.trim())} disabled={utr.trim().length < 6} className={btn.primary + ' mt-4 w-full py-3'}>
        Mark as paid
      </button>
    </Modal>
  )
}
