'use client'

import React, { useRef, useState } from 'react'
import { ImagePlus, Loader2, Upload } from 'lucide-react'
import { LIBRARY_IMAGES } from '@/lib/heroSlides'

/* Shared form controls for the admin Website editors. */

export function Section({ title, hint, children, className = '' }: { title: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-neutral-100 bg-white p-5 ${className}`}>
      <h3 className="text-[15px] font-bold text-neutral-900">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-neutral-500">{hint}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  )
}

export function Field({ label, children, note }: { label: string; children: React.ReactNode; note?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-neutral-700">{label}</span>
      {children}
      {note && <span className="mt-1 block text-[11px] text-neutral-400">{note}</span>}
    </label>
  )
}

export const inputCls = 'w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#F2541B] focus:outline-none focus:ring-4 focus:ring-[#F2541B]/10'

export function Text({ value, onChange, placeholder, maxLength }: { value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number }) {
  return <input value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputCls} />
}

export function ColorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white p-1.5 pr-3 focus-within:border-[#F2541B]">
      <input type="color" value={value.length === 4 ? `#${[...value.slice(1)].map((c) => c + c).join('')}` : value.slice(0, 7)} onChange={(e) => onChange(e.target.value)} className="h-8 w-10 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
      <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={9} className="w-full min-w-0 bg-transparent font-mono text-xs uppercase text-neutral-700 focus:outline-none" />
    </div>
  )
}

export function Slider({ label, value, min, max, step = 1, unit = '', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-[12px] font-medium text-neutral-600">
        {label} <span className="font-mono text-neutral-900">{value}{unit}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[#F2541B]" />
    </label>
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-neutral-700">
      <span className={`relative h-6 w-11 rounded-full transition ${on ? 'bg-[#F2541B]' : 'bg-neutral-200'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  )
}

export function ImagePicker({ value, onChange, compact = false, library = LIBRARY_IMAGES }: { value: string; onChange: (v: string) => void; compact?: boolean; library?: string[] }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const upload = async (file: File) => {
    setErr('')
    if (!file.type.startsWith('image/')) { setErr('Please choose an image.'); return }
    if (file.size > 5 * 1024 * 1024) { setErr('Image must be under 5 MB.'); return }
    setBusy(true)
    try {
      const fd = new FormData()
      fd.append('image', file)
      const res = await fetch('/api/admin/home-banner/upload', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.url) onChange(data.url)
      else setErr(data.message || 'Upload failed.')
    } catch { setErr('Network error.') } finally { setBusy(false) }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-3">
        <span className={`grid shrink-0 place-items-center overflow-hidden rounded-xl bg-[repeating-conic-gradient(#f3f3f3_0_25%,#fff_0_50%)] [background-size:16px_16px] ring-1 ring-neutral-200 ${compact ? 'h-14 w-14' : 'h-20 w-20'}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="" className="h-full w-full object-contain p-1" /> : <ImagePlus size={20} className="text-neutral-400" />}
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-700 transition hover:border-neutral-900 disabled:opacity-60"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} {busy ? 'Uploading…' : 'Upload image'}
          </button>
          <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="…or paste an image URL" className={`${inputCls} py-1.5 text-xs`} />
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = '' }} />
      </div>
      {err && <p className="text-xs text-red-600">{err}</p>}
      <div className="flex flex-wrap gap-1.5">
        {library.map((src) => (
          <button
            key={src}
            type="button"
            onClick={() => onChange(src)}
            title={src}
            className={`h-10 w-10 cursor-pointer overflow-hidden rounded-lg bg-[#FFF6F1] p-1 ring-2 transition ${value === src ? 'ring-[#F2541B]' : 'ring-transparent hover:ring-neutral-300'}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="h-full w-full object-contain" />
          </button>
        ))}
      </div>
    </div>
  )
}
