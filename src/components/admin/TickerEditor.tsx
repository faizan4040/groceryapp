'use client'

import React, { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import SpiceTicker from '@/components/SpiceTicker'
import { ColorInput, Field, Section, Slider, Text, Toggle, inputCls } from '@/components/admin/formKit'
import {
  DEFAULT_TICKER, TICKER_FONTS, TICKER_LIMITS, TICKER_SEPARATORS, TICKER_SIZES, TICKER_STYLES, type TickerConfig,
} from '@/lib/spiceTicker'

const PRESETS: { name: string; v: Partial<TickerConfig> }[] = [
  { name: 'Chilli red', v: { bg: '#DC2626', text: '#FFFFFF', border: '#0A0A0A', separatorColor: '#F2C14E', bg2: '#0A0A0A', text2: '#F2C14E' } },
  { name: 'Saffron', v: { bg: '#FFC72C', text: '#0A0A0A', border: '#0A0A0A', separatorColor: '#DC2626', bg2: '#0A0A0A', text2: '#FFC72C' } },
  { name: 'Midnight', v: { bg: '#0A0A0A', text: '#FFFFFF', border: '#FFC72C', separatorColor: '#FFC72C', bg2: '#DC2626', text2: '#FFFFFF' } },
  { name: 'Cream', v: { bg: '#FBF3E6', text: '#4A0A0C', border: '#4A0A0C', separatorColor: '#E07A1F', bg2: '#4A0A0C', text2: '#FBF3E6' } },
  { name: 'Curry leaf', v: { bg: '#17583F', text: '#FFFFFF', border: '#0A0A0A', separatorColor: '#FFD166', bg2: '#FFD166', text2: '#17583F' } },
  { name: 'Haldi', v: { bg: '#F6A21A', text: '#1A1100', border: '#1A1100', separatorColor: '#FFFFFF', bg2: '#1A1100', text2: '#F6A21A' } },
]

function Choice<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`cursor-pointer rounded-xl border px-3 py-2.5 text-left transition ${value === o.value ? 'border-[#F2541B] bg-[#FFF1EA] ring-2 ring-[#F2541B]/20' : 'border-neutral-200 hover:border-neutral-400'}`}
        >
          <span className="block text-[13px] font-semibold text-neutral-900">{o.label}</span>
          {o.hint && <span className="block text-[11px] text-neutral-500">{o.hint}</span>}
        </button>
      ))}
    </div>
  )
}

export default function TickerEditor({ initial }: { initial: TickerConfig }) {
  const [c, setC] = useState<TickerConfig>(initial)
  const [saved, setSaved] = useState(JSON.stringify(initial))
  const [newItem, setNewItem] = useState('')
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' | 'ok' | 'error'; msg?: string }>({ kind: 'idle' })
  const dirty = JSON.stringify(c) !== saved

  useEffect(() => {
    if (!dirty) return
    const fn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', fn)
    return () => window.removeEventListener('beforeunload', fn)
  }, [dirty])

  const set = <K extends keyof TickerConfig>(k: K, v: TickerConfig[K]) => setC((p) => ({ ...p, [k]: v }))
  const setItem = (i: number, v: string) => set('items', c.items.map((x, j) => (j === i ? v : x)))
  const moveItem = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= c.items.length) return
    const items = [...c.items]
    ;[items[i], items[j]] = [items[j], items[i]]
    set('items', items)
  }
  const addItem = () => {
    const parts = newItem.split(',').map((s) => s.trim()).filter(Boolean)
    if (!parts.length) return
    set('items', [...c.items, ...parts].slice(0, TICKER_LIMITS.maxItems))
    setNewItem('')
  }

  const save = async () => {
    setStatus({ kind: 'saving' })
    try {
      const body = { ...c, items: c.items.map((s) => s.trim()).filter(Boolean) }
      const res = await fetch('/api/admin/site/ticker', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setStatus({ kind: 'error', msg: data.message || 'Could not save.' }); return }
      setC(data.ticker)
      setSaved(JSON.stringify(data.ticker))
      setStatus({ kind: 'ok', msg: 'Saved — the home page is updated.' })
      setTimeout(() => setStatus({ kind: 'idle' }), 3000)
    } catch { setStatus({ kind: 'error', msg: 'Network error.' }) }
  }
  const reset = async () => {
    if (!window.confirm('Restore the original spice ticker? This is saved immediately.')) return
    setStatus({ kind: 'saving' })
    const res = await fetch('/api/admin/site/ticker', { method: 'DELETE' }).catch(() => null)
    if (!res?.ok) { setStatus({ kind: 'error', msg: 'Could not reset.' }); return }
    setC(DEFAULT_TICKER)
    setSaved(JSON.stringify(DEFAULT_TICKER))
    setStatus({ kind: 'ok', msg: 'Default ticker restored.' })
    setTimeout(() => setStatus({ kind: 'idle' }), 3000)
  }

  const preview = { ...c, items: c.items.map((s) => s.trim()).filter(Boolean) }
  const tilted = c.style === 'tilted' || c.style === 'double'

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Spice Ticker</h2>
          <p className="mt-1 text-sm text-neutral-500">The scrolling strip of spice names under the home banner.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={reset} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:border-neutral-900">
            <RotateCcw size={15} /> Reset to default
          </button>
          <a href="/" target="_blank" className="inline-flex h-10 items-center rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:border-neutral-900">View live</a>
        </div>
      </div>

      {/* preview */}
      <div className="overflow-hidden rounded-[24px] border border-neutral-100 bg-[#F6F4F0]">
        <div className="flex items-center justify-between border-b border-black/5 bg-white px-5 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-neutral-800">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Live preview
          </p>
          <button
            onClick={() => set('enabled', !c.enabled)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${c.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-neutral-100 text-neutral-600'}`}
          >
            {c.enabled ? <><Eye size={13} /> Shown on site</> : <><EyeOff size={13} /> Hidden on site</>}
          </button>
        </div>
        <div className="py-8">
          {c.enabled ? <SpiceTicker config={preview} className="" /> : (
            <div className="relative opacity-40">
              <SpiceTicker config={{ ...preview, enabled: true }} className="" />
              <p className="absolute inset-0 grid place-items-center text-sm font-bold text-neutral-900">Hidden — visitors won’t see this strip</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* words */}
        <Section title="Words" hint={`What scrolls past — up to ${TICKER_LIMITS.maxItems}. Add several at once by separating them with commas.`}>
          <div className="flex gap-2">
            <input
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addItem() } }}
              placeholder="e.g. Ajwain, Hing, Saunf"
              className={inputCls}
            />
            <button onClick={addItem} disabled={c.items.length >= TICKER_LIMITS.maxItems} className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white hover:bg-[#F2541B] disabled:opacity-40">
              <Plus size={15} /> Add
            </button>
          </div>
          <ul className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
            {c.items.map((it, i) => (
              <li key={i} className="flex items-center gap-1.5">
                <span className="w-6 shrink-0 text-right text-xs font-semibold text-neutral-400">{i + 1}</span>
                <input value={it} maxLength={TICKER_LIMITS.maxItemLength} onChange={(e) => setItem(i, e.target.value)} className={`${inputCls} py-2`} />
                <button onClick={() => moveItem(i, -1)} disabled={i === 0} aria-label="Move up" className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100 disabled:opacity-25"><ArrowUp size={15} /></button>
                <button onClick={() => moveItem(i, 1)} disabled={i === c.items.length - 1} aria-label="Move down" className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100 disabled:opacity-25"><ArrowDown size={15} /></button>
                <button onClick={() => set('items', c.items.filter((_, j) => j !== i))} disabled={c.items.length <= 1} aria-label="Remove" className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-25"><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        </Section>

        <div className="space-y-5">
          {/* design */}
          <Section title="Strip design">
            <Choice value={c.style} options={TICKER_STYLES} onChange={(v) => set('style', v)} />
            {tilted && <Slider label="Tilt angle" value={c.tilt} min={-8} max={8} step={0.5} unit="°" onChange={(v) => set('tilt', v)} />}
            <Slider label="Border thickness" value={c.borderWidth} min={0} max={6} unit="px" onChange={(v) => set('borderWidth', v)} />
          </Section>

          {/* text */}
          <Section title="Text style">
            <Field label="Font">
              <Choice value={c.font} options={TICKER_FONTS} onChange={(v) => set('font', v)} />
            </Field>
            <Field label="Size">
              <Choice value={c.size} options={TICKER_SIZES} onChange={(v) => set('size', v)} />
            </Field>
            <div className="flex flex-wrap gap-6">
              <Toggle on={c.italic} onChange={(v) => set('italic', v)} label="Italic" />
              <Toggle on={c.uppercase} onChange={(v) => set('uppercase', v)} label="ALL CAPS" />
            </div>
          </Section>
        </div>

        {/* colours */}
        <Section title="Colours" hint="Pick a preset or set each colour.">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p.name} onClick={() => setC((cur) => ({ ...cur, ...p.v }))} className="flex cursor-pointer items-center gap-2 rounded-full border border-neutral-200 py-1 pl-1 pr-3 text-xs font-semibold text-neutral-700 hover:border-neutral-900">
                <span className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold" style={{ background: p.v.bg, color: p.v.text, boxShadow: `inset 0 0 0 2px ${p.v.border}` }}>A</span>
                {p.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Background"><ColorInput value={c.bg} onChange={(v) => set('bg', v)} /></Field>
            <Field label="Text"><ColorInput value={c.text} onChange={(v) => set('text', v)} /></Field>
            <Field label="Border"><ColorInput value={c.border} onChange={(v) => set('border', v)} /></Field>
            <Field label="Separator"><ColorInput value={c.separatorColor} onChange={(v) => set('separatorColor', v)} /></Field>
          </div>
          {c.style === 'double' && (
            <div className="grid grid-cols-2 gap-3 border-t border-neutral-100 pt-4">
              <Field label="Back strip background"><ColorInput value={c.bg2} onChange={(v) => set('bg2', v)} /></Field>
              <Field label="Back strip text"><ColorInput value={c.text2} onChange={(v) => set('text2', v)} /></Field>
            </div>
          )}
        </Section>

        {/* motion + separator */}
        <Section title="Separator & motion">
          <Field label="Separator between words">
            <div className="flex flex-wrap gap-2">
              {TICKER_SEPARATORS.map((s) => (
                <button
                  key={s.value}
                  onClick={() => set('separator', s.value)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${c.separator === s.value ? 'border-[#F2541B] bg-[#FFF1EA] text-[#D9430E]' : 'border-neutral-200 text-neutral-700 hover:border-neutral-400'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </Field>
          {c.separator === 'custom' && (
            <Field label="Custom separator" note="A symbol or emoji, up to 6 characters."><Text value={c.separatorText} onChange={(v) => set('separatorText', v)} maxLength={6} /></Field>
          )}
          <Slider label="Speed — seconds per loop (lower = faster)" value={c.speed} min={8} max={150} onChange={(v) => set('speed', v)} />
          <Field label="Direction">
            <div className="grid grid-cols-2 gap-2">
              {(['left', 'right'] as const).map((d) => (
                <button key={d} onClick={() => set('direction', d)} className={`cursor-pointer rounded-xl border py-2.5 text-sm font-semibold transition ${c.direction === d ? 'border-[#F2541B] bg-[#FFF1EA] text-[#D9430E]' : 'border-neutral-200 text-neutral-700 hover:border-neutral-400'}`}>
                  {d === 'left' ? '← Scroll left' : 'Scroll right →'}
                </button>
              ))}
            </div>
          </Field>
          <Toggle on={c.pauseOnHover} onChange={(v) => set('pauseOnHover', v)} label="Pause when the mouse is over it" />
        </Section>
      </div>

      {/* save bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur lg:left-[260px]">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-3 md:px-8">
          <p className="text-sm">
            {status.kind === 'error' ? <span className="text-red-600">{status.msg}</span>
              : status.kind === 'ok' ? <span className="inline-flex items-center gap-1.5 text-emerald-600"><Check size={15} /> {status.msg}</span>
              : dirty ? <span className="inline-flex items-center gap-2 font-medium text-amber-600"><span className="h-2 w-2 rounded-full bg-amber-500" /> You have unsaved changes</span>
              : <span className="text-neutral-400">All changes saved</span>}
          </p>
          <div className="flex items-center gap-2">
            {dirty && <button onClick={() => setC(JSON.parse(saved))} className="h-10 cursor-pointer rounded-xl px-4 text-sm font-semibold text-neutral-600 hover:bg-neutral-100">Discard</button>}
            <button
              onClick={save}
              disabled={!dirty || status.kind === 'saving'}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#F2541B] px-5 text-sm font-semibold text-white shadow-md shadow-[#F2541B]/25 transition hover:bg-[#D9430E] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status.kind === 'saving' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save changes
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
