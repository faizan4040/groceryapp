'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Truck } from 'lucide-react'

export type DeliveryChargeValue = { enabled: boolean; fee: string }

/** Product form block: should this product add a delivery charge, and how much? */
export default function DeliveryChargeField({
  value,
  onChange,
}: {
  value: DeliveryChargeValue
  onChange: (v: DeliveryChargeValue) => void
}) {
  const [defaults, setDefaults] = useState<{ fee: number; freeAbove: number; on: boolean } | null>(null)

  useEffect(() => {
    fetch('/api/admin/finance/settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.settings && setDefaults({ fee: d.settings.defaultDeliveryFee, freeAbove: d.settings.freeDeliveryAbove, on: d.settings.deliveryEnabled }))
      .catch(() => {})
  }, [])

  const feeError = value.fee !== '' && (!Number.isFinite(Number(value.fee)) || Number(value.fee) < 0 || Number(value.fee) > 1000)

  return (
    <div className="rounded-2xl border border-gray-100 bg-gray-50/60 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF1EA] text-[#F2541B]">
          <Truck className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-800">Delivery charge</p>
          <p className="text-[11px] text-gray-500">
            {defaults && !defaults.on
              ? 'Delivery charges are switched off for the whole store in Finance → Settings.'
              : `The order pays the highest delivery charge among its products${defaults?.freeAbove ? ` · free above ₹${defaults.freeAbove}` : ''}.`}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={value.enabled}
          aria-label="Charge delivery for this product"
          onClick={() => onChange({ ...value, enabled: !value.enabled })}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${value.enabled ? 'bg-[#F2541B]' : 'bg-gray-300'}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${value.enabled ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </div>

      {value.enabled ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-gray-600">Charge ₹</span>
          <input
            type="number"
            min={0}
            max={1000}
            value={value.fee}
            onChange={(e) => onChange({ ...value, fee: e.target.value })}
            placeholder={defaults ? String(defaults.fee) : '49'}
            className={`w-28 rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-[#F2541B] ${feeError ? 'border-red-400' : 'border-gray-200'}`}
          />
          <span className="text-[11px] text-gray-400">
            Leave empty to use the default{defaults ? ` (₹${defaults.fee})` : ''}.{' '}
            <Link href="/admin/payments?tab=settings" className="font-semibold text-[#F2541B] hover:underline">
              Change default
            </Link>
          </span>
          {feeError && <p className="w-full text-[11px] text-red-500">Enter ₹0 – ₹1000</p>}
        </div>
      ) : (
        <p className="mt-3 text-xs font-medium text-gray-600">Free delivery for this product — no delivery charge is added because of it.</p>
      )}
    </div>
  )
}

export const deliveryPayload = (v: DeliveryChargeValue) => JSON.stringify({ enabled: v.enabled, fee: v.enabled && v.fee !== '' ? Number(v.fee) : null })
