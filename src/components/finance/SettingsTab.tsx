'use client'

import { useEffect, useState } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Building2, Landmark, Receipt, Save, Truck, Wallet, Zap } from 'lucide-react'
import { Card, Field, btn, errMsg, input } from './ui'

type S = {
  businessName: string
  address: string
  state: string
  phone: string
  email: string
  gstin: string
  gstRate: number | string
  upiId: string
  deliveryEnabled: boolean
  defaultDeliveryFee: number | string
  freeDeliveryAbove: number | string
  holdHours: number | string
  returnWindowDays: number | string
  bankAccountName: string
  bankAccountNumber: string
  bankIfsc: string
  bankName: string
}

export default function SettingsTab({ onSaved }: { onSaved: () => void }) {
  const [s, setS] = useState<S | null>(null)
  const [payouts, setPayouts] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    axios
      .get('/api/admin/finance/settings')
      .then(({ data }) => {
        setS(data.settings)
        setPayouts(data.payoutsConfigured)
      })
      .catch((e) => toast.error(errMsg(e, 'Could not load settings')))
  }, [])

  if (!s) return <div className="h-64 animate-pulse rounded-3xl bg-white" />

  const set = (k: keyof S) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setS({ ...s, [k]: e.target.value })

  const save = async () => {
    setSaving(true)
    try {
      const { data } = await axios.put('/api/admin/finance/settings', s)
      setS(data.settings)
      toast.success('Settings saved')
      onSaved()
    } catch (e) {
      toast.error(errMsg(e, 'Could not save'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="grid gap-6 lg:grid-cols-2">
        <Section icon={Building2} title="Business details" sub="Printed on every bill and statement">
          <Field label="Business name">
            <input value={s.businessName} onChange={set('businessName')} className={input} />
          </Field>
          <Field label="Address">
            <textarea value={s.address} onChange={set('address')} rows={2} className={input} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="State" hint="Same state as the customer → CGST + SGST, else IGST">
              <input value={s.state} onChange={set('state')} placeholder="Maharashtra" className={input} />
            </Field>
            <Field label="Phone">
              <input value={s.phone} onChange={set('phone')} className={input} />
            </Field>
          </div>
          <Field label="Email">
            <input value={s.email} onChange={set('email')} type="email" className={input} />
          </Field>
        </Section>

        <Section icon={Receipt} title="GST & billing">
          <Field label="GSTIN" hint="Leave empty if you are not GST registered — bills then show no tax breakup">
            <input value={s.gstin} onChange={(e) => setS({ ...s, gstin: e.target.value.toUpperCase() })} maxLength={15} placeholder="27ABCDE1234F1Z5" className={input + ' font-mono uppercase'} />
          </Field>
          <Field label="GST rate (%)" hint="Included in your selling prices. Spices are usually 5%.">
            <input type="number" min={0} max={28} value={s.gstRate} onChange={set('gstRate')} className={input} />
          </Field>
          <Field label="UPI ID" hint="Unpaid cash-on-delivery bills show a “scan to pay” QR with this UPI ID">
            <input value={s.upiId} onChange={set('upiId')} placeholder="lazzatbits@okhdfcbank" className={input} />
          </Field>
        </Section>

        <Section icon={Truck} title="Delivery charges" sub="Each product can also turn delivery charge on/off or set its own fee (product form)">
          <label className="flex items-center gap-3 rounded-2xl bg-gray-50 p-3">
            <input type="checkbox" checked={s.deliveryEnabled} onChange={(e) => setS({ ...s, deliveryEnabled: e.target.checked })} className="h-4 w-4 accent-[#F2541B]" />
            <span className="text-sm font-semibold text-gray-800">Charge delivery on orders</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Default delivery fee (₹)" hint="Used by products without their own fee">
              <input type="number" min={0} value={s.defaultDeliveryFee} onChange={set('defaultDeliveryFee')} disabled={!s.deliveryEnabled} className={input} />
            </Field>
            <Field label="Free delivery above (₹)" hint="0 = never free">
              <input type="number" min={0} value={s.freeDeliveryAbove} onChange={set('freeDeliveryAbove')} disabled={!s.deliveryEnabled} className={input} />
            </Field>
          </div>
        </Section>

        <Section icon={Wallet} title="Wallet & returns">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Hold before withdrawal (hours)" hint="Each payment becomes withdrawable after this">
              <input type="number" min={0} max={720} value={s.holdHours} onChange={set('holdHours')} className={input} />
            </Field>
            <Field label="Return window (days)" hint="Customers can ask for a return this long after delivery">
              <input type="number" min={0} max={60} value={s.returnWindowDays} onChange={set('returnWindowDays')} className={input} />
            </Field>
          </div>
        </Section>

        <Section icon={Landmark} title="Bank account for withdrawals" className="lg:col-span-2">
          <p
            className={`flex items-start gap-2 rounded-2xl p-3 text-xs ${payouts ? 'bg-[#FFF1EA] text-[#8A3215]' : 'bg-gray-50 text-gray-600'}`}
          >
            <Zap className="mt-0.5 h-4 w-4 shrink-0" />
            {payouts
              ? 'RazorpayX is connected — withdrawals are sent to this account automatically.'
              : 'Manual mode: withdrawals are recorded and you mark them paid with the UTR. For automatic bank transfers add RAZORPAYX_ACCOUNT_NUMBER (and optionally RAZORPAYX_KEY_ID / RAZORPAYX_KEY_SECRET) to the server environment.'}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Account holder name">
              <input value={s.bankAccountName} onChange={set('bankAccountName')} className={input} />
            </Field>
            <Field label="Bank name">
              <input value={s.bankName} onChange={set('bankName')} placeholder="HDFC Bank" className={input} />
            </Field>
            <Field label="Account number">
              <input value={s.bankAccountNumber} onChange={(e) => setS({ ...s, bankAccountNumber: e.target.value.replace(/\D/g, '') })} inputMode="numeric" maxLength={18} className={input + ' font-mono'} />
            </Field>
            <Field label="IFSC">
              <input value={s.bankIfsc} onChange={(e) => setS({ ...s, bankIfsc: e.target.value.toUpperCase() })} maxLength={11} placeholder="HDFC0001234" className={input + ' font-mono uppercase'} />
            </Field>
          </div>
        </Section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-100 bg-white/90 p-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
        <button onClick={save} disabled={saving} className={btn.primary + ' w-full py-3 md:w-auto md:px-8'}>
          <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save settings'}
        </button>
      </div>
    </div>
  )
}

function Section({
  icon: Icon,
  title,
  sub,
  className = '',
  children,
}: {
  icon: React.ElementType
  title: string
  sub?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <Card className={`space-y-4 ${className}`}>
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#FFF1EA] text-[#F2541B]">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-bold text-gray-900">{title}</p>
          {sub && <p className="text-xs text-gray-500">{sub}</p>}
        </div>
      </div>
      {children}
    </Card>
  )
}
