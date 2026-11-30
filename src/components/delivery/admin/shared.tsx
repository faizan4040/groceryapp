'use client'

export type Partner = {
  _id: string
  name: string
  type: 'shiprocket' | 'manual'
  active: boolean
  isDefault: boolean
  config: Record<string, unknown>
  lastTest: { at: string; ok: boolean; message: string } | null
  hasSecret: boolean
  webhook: { url: string; token: string } | null
  openShipments?: number
}

export const SHIP_LABEL: Record<string, string> = {
  booked: 'Booked',
  awb_assigned: 'AWB assigned',
  pickup_scheduled: 'Pickup scheduled',
  picked_up: 'Picked up',
  in_transit: 'In transit',
  out_for_delivery: 'Out for delivery',
  failed_attempt: 'Attempt failed',
  delivered: 'Delivered',
  rto: 'Returning (RTO)',
  rto_delivered: 'Returned to store',
  cancelled: 'Cancelled',
  lost: 'Lost / damaged',
}

const TONE: Record<string, string> = {
  booked: 'bg-gray-100 text-gray-600 border-gray-200',
  awb_assigned: 'bg-gray-100 text-gray-700 border-gray-200',
  pickup_scheduled: 'bg-amber-50 text-amber-700 border-amber-100',
  picked_up: 'bg-sky-50 text-sky-700 border-sky-100',
  in_transit: 'bg-sky-50 text-sky-700 border-sky-100',
  out_for_delivery: 'bg-[#FFF1EA] text-[#D9430E] border-[#F2541B]/20',
  failed_attempt: 'bg-red-50 text-red-600 border-red-100',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  rto: 'bg-red-50 text-red-600 border-red-100',
  rto_delivered: 'bg-gray-100 text-gray-600 border-gray-200',
  cancelled: 'bg-gray-100 text-gray-500 border-gray-200',
  lost: 'bg-red-50 text-red-700 border-red-200',
}

export function ShipPill({ status }: { status: string }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${TONE[status] ?? TONE.booked}`}>
      {SHIP_LABEL[status] ?? status}
    </span>
  )
}

export function PageHead({ icon: Icon, title, sub, children }: { icon: React.ElementType; title: string; sub: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FFF1EA]">
          <Icon className="h-6 w-6 text-[#F2541B]" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">{title}</h1>
          <p className="text-xs text-gray-400">{sub}</p>
        </div>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}
