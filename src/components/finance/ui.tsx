'use client'

import React, { useEffect } from 'react'
import { X } from 'lucide-react'
import axios from 'axios'

export const inr = (n: number, decimals = false) =>
  `₹${(Number(n) || 0).toLocaleString('en-IN', decimals ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 2 })}`

export const when = (d?: string | Date | null, withTime = false) =>
  d
    ? new Date(d).toLocaleString('en-IN', withTime ? { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' })
    : '—'

export const errMsg = (e: unknown, fallback = 'Something went wrong') =>
  (axios.isAxiosError(e) ? (e.response?.data as { message?: string })?.message : null) || fallback

export const btn = {
  primary:
    'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F2541B] px-4 py-2 text-sm font-bold text-white hover:bg-[#D9430E] disabled:opacity-50 disabled:cursor-not-allowed transition-colors',
  ghost:
    'inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:border-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors',
  danger:
    'inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-red-600 hover:bg-red-100 disabled:opacity-50 transition-colors',
}

export const input =
  'w-full rounded-xl border border-gray-200 bg-gray-50/60 px-3 py-2.5 text-sm outline-none transition-all focus:border-[#F2541B] focus:bg-white focus:ring-4 focus:ring-[#FFF1EA]'

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-gray-100 bg-white p-5 shadow-sm ${className}`}>{children}</div>
}

export function Stat({
  label,
  value,
  sub,
  icon: Icon,
  tone = 'plain',
}: {
  label: string
  value: string
  sub?: React.ReactNode
  icon?: React.ElementType
  tone?: 'plain' | 'brand' | 'warn' | 'bad'
}) {
  const tones = {
    plain: 'bg-gray-50 text-gray-500',
    brand: 'bg-[#FFF1EA] text-[#F2541B]',
    warn: 'bg-amber-50 text-amber-600',
    bad: 'bg-red-50 text-red-500',
  }
  return (
    <Card className="flex items-start gap-3">
      {Icon && (
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{label}</p>
        <p className="mt-0.5 truncate text-xl font-black text-gray-900">{value}</p>
        {sub && <div className="mt-0.5 text-xs text-gray-500">{sub}</div>}
      </div>
    </Card>
  )
}

const PILL: Record<string, string> = {
  paid: 'bg-[#FFF1EA] text-[#D9430E] border-[#F2541B]/20',
  'cod pending': 'bg-amber-50 text-amber-700 border-amber-100',
  'awaiting payment': 'bg-gray-100 text-gray-500 border-gray-200',
  refunded: 'bg-violet-50 text-violet-700 border-violet-100',
  'partially refunded': 'bg-violet-50 text-violet-700 border-violet-100',
  cancelled: 'bg-red-50 text-red-600 border-red-100',
  // returns
  requested: 'bg-amber-50 text-amber-700 border-amber-100',
  approved: 'bg-sky-50 text-sky-700 border-sky-100',
  picked_up: 'bg-sky-50 text-sky-700 border-sky-100',
  received: 'bg-sky-50 text-sky-700 border-sky-100',
  rejected: 'bg-red-50 text-red-600 border-red-100',
  // withdrawals
  processing: 'bg-amber-50 text-amber-700 border-amber-100',
  failed: 'bg-red-50 text-red-600 border-red-100',
}

export function Pill({ value, label }: { value: string; label?: string }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
        PILL[value] ?? 'bg-gray-100 text-gray-600 border-gray-200'
      }`}
    >
      {label ?? value.replace('_', ' ')}
    </span>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="text-lg font-bold text-gray-900">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-gray-400">{hint}</span>}
    </label>
  )
}

export function Empty({ icon: Icon, children }: { icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-3xl border border-gray-100 bg-white px-6 py-16 text-center text-gray-400">
      <Icon className="h-10 w-10 opacity-40" />
      <div className="text-sm font-medium">{children}</div>
    </div>
  )
}
