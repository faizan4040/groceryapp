'use client'

import React, { useEffect, useState } from 'react'
import { Check, Eye, EyeOff, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import PromoBanner from '@/components/PromoBanner'
import { ColorInput, Field, ImagePicker, Section, Slider, Text, Toggle } from '@/components/admin/formKit'
import { LIBRARY_IMAGES } from '@/lib/heroSlides'
import { DEFAULT_PROMO, MAX_PROMO_FEATURES, PROMO_ICONS, type PromoConfig, type PromoFeature } from '@/lib/promoBanner'

const PRESETS: { name: string; v: Partial<PromoConfig> }[] = [
  { name: 'Dark cocoa', v: { bgFrom: '#140A05', bgTo: '#2E1609', glow: '#7A3A12', gold1: '#F7DDA0', gold2: '#D49A3A', textColor: '#F6EAD7', buttonBg: '#FBEFD9', buttonText: '#1A0E08' } },
  { name: 'Midnight', v: { bgFrom: '#05070D', bgTo: '#16202E', glow: '#2B4A6F', gold1: '#F7DDA0', gold2: '#D49A3A', textColor: '#EEF2F7', buttonBg: '#F7DDA0', buttonText: '#05070D' } },
  { name: 'Chilli maroon', v: { bgFrom: '#1F0505', bgTo: '#4A0A0C', glow: '#B3170F', gold1: '#FFE3A3', gold2: '#E0A43A', textColor: '#FFF1E6', buttonBg: '#FFE3A3', buttonText: '#2A0606' } },
  { name: 'Forest', v: { bgFrom: '#06140C', bgTo: '#123222', glow: '#2F6B3C', gold1: '#F3E3A8', gold2: '#C9A447', textColor: '#EEF6EF', buttonBg: '#F3E3A8', buttonText: '#06140C' } },
  { name: 'Cream light', v: { bgFrom: '#FBF3E6', bgTo: '#F1DFC4', glow: '#F7C98A', gold1: '#B57A1E', gold2: '#7A4A0E', textColor: '#2A170B', buttonBg: '#2A170B', buttonText: '#FBF3E6' } },
]

export default function PromoEditor({ initial }: { initial: PromoConfig }) {
  const [c, setC] = useState<PromoConfig>(initial)
  const [saved, setSaved] = useState(JSON.stringify(initial))
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' | 'ok' | 'error'; msg?: string }>({ kind: 'idle' })
  const dirty = JSON.stringify(c) !== saved

  useEffect(() => {
    if (!dirty) return
    const fn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', fn)
    return () => window.removeEventListener('beforeunload', fn)
  }, [dirty])

  const set = <K extends keyof PromoConfig>(k: K, v: PromoConfig[K]) => setC((p) => ({ ...p, [k]: v }))
  const setFeature = (i: number, f: Partial<PromoFeature>) => set('features', c.features.map((x, j) => (j === i ? { ...x, ...f } : x)))

  const save = async () => {
    setStatus({ kind: 'saving' })
    try {
      const res = await fetch('/api/admin/site/promo', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setStatus({ kind: 'error', msg: data.message || 'Could not save.' }); return }
      setC(data.promo)
      setSaved(JSON.stringify(data.promo))
      setStatus({ kind: 'ok', msg: 'Saved — the home page is updated.' })
      setTimeout(() => setStatus({ kind: 'idle' }), 3000)
    } catch { setStatus({ kind: 'error', msg: 'Network error.' }) }
  }
  const reset = async () => {
    if (!window.confirm('Restore the original promo banner? This is saved immediately.')) return
    setStatus({ kind: 'saving' })
    const res = await fetch('/api/admin/site/promo', { method: 'DELETE' }).catch(() => null)
    if (!res?.ok) { setStatus({ kind: 'error', msg: 'Could not reset.' }); return }
    setC(DEFAULT_PROMO)
    setSaved(JSON.stringify(DEFAULT_PROMO))
    setStatus({ kind: 'ok', msg: 'Default banner restored.' })
    setTimeout(() => setStatus({ kind: 'idle' }), 3000)
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Promo Banner</h2>
          <p className="mt-1 text-sm text-neutral-500">The brand banner under the spice ticker — text and button on the left, product image on the right.</p>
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
          <p className="flex items-center gap-2 text-sm font-semibold text-neutral-800"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Live preview</p>
          <button
            onClick={() => set('enabled', !c.enabled)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${c.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-neutral-100 text-neutral-600'}`}
          >
            {c.enabled ? <><Eye size={13} /> Shown on site</> : <><EyeOff size={13} /> Hidden on site</>}
          </button>
        </div>
        <div className={`p-4 md:p-6 ${c.enabled ? '' : 'opacity-40'}`}>
          <PromoBanner config={{ ...c, enabled: true }} preview />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Brand name" hint="The logo-style title at the top left.">
          <Toggle on={c.showBrand} onChange={(v) => set('showBrand', v)} label="Show brand name" />
          {c.showBrand && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Title"><Text value={c.brandTitle} onChange={(v) => set('brandTitle', v)} maxLength={30} /></Field>
              <Field label="Subtitle (between lines)"><Text value={c.brandSub} onChange={(v) => set('brandSub', v.toUpperCase())} maxLength={20} /></Field>
              <Toggle on={c.showTm} onChange={(v) => set('showTm', v)} label="Show ™ mark" />
            </div>
          )}
        </Section>

        <Section title="Headline & text">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Headline line 1"><Text value={c.headline1} onChange={(v) => set('headline1', v)} maxLength={40} /></Field>
            <Field label="Headline line 2 (gold)"><Text value={c.headline2} onChange={(v) => set('headline2', v)} maxLength={40} /></Field>
          </div>
          <Field label="Description">
            <textarea value={c.text} onChange={(e) => set('text', e.target.value)} maxLength={200} rows={2} className="w-full resize-none rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#F2541B] focus:outline-none focus:ring-4 focus:ring-[#F2541B]/10" />
          </Field>
        </Section>

        <Section title="Feature badges" hint={`Small icon + two-line labels under the text (up to ${MAX_PROMO_FEATURES}).`}>
          {c.features.map((f, i) => (
            <div key={i} className="space-y-3 rounded-xl border border-neutral-100 bg-neutral-50/60 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-neutral-800">Badge {i + 1}</span>
                <button onClick={() => set('features', c.features.filter((_, j) => j !== i))} className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-red-600 hover:underline"><Trash2 size={13} /> Remove</button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PROMO_ICONS.map((ic) => (
                  <button
                    key={ic.value}
                    onClick={() => setFeature(i, { icon: ic.value })}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${f.icon === ic.value ? 'border-[#F2541B] bg-[#FFF1EA] text-[#D9430E]' : 'border-neutral-200 text-neutral-600 hover:border-neutral-400'}`}
                  >
                    {ic.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Text value={f.line1} onChange={(v) => setFeature(i, { line1: v })} placeholder="Line 1" maxLength={24} />
                <Text value={f.line2} onChange={(v) => setFeature(i, { line2: v })} placeholder="Line 2" maxLength={24} />
              </div>
            </div>
          ))}
          {c.features.length < MAX_PROMO_FEATURES && (
            <button
              onClick={() => set('features', [...c.features, { icon: 'award', line1: 'New', line2: 'Badge' }])}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-200 py-3 text-sm font-semibold text-neutral-500 hover:border-[#F2541B] hover:text-[#F2541B]"
            >
              <Plus size={16} /> Add badge
            </button>
          )}
        </Section>

        <div className="space-y-5">
          <Section title="Button" hint="Link to a page on your site (e.g. /#shop) or a full https:// URL.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Button text"><Text value={c.button.label} onChange={(v) => set('button', { ...c.button, label: v })} maxLength={30} /></Field>
              <Field label="Button link"><Text value={c.button.href} onChange={(v) => set('button', { ...c.button, href: v })} placeholder="/#shop" /></Field>
            </div>
          </Section>

          <Section title="Right-side image" hint="A wide product photo works best (about 2:1 or wider).">
            <ImagePicker value={c.image} onChange={(v) => set('image', v)} library={['/banners/pure-spices-real-taste.png', ...LIBRARY_IMAGES]} />
            <Slider label="Image focus — which part stays in view" value={c.imagePosition} min={0} max={100} unit="%" onChange={(v) => set('imagePosition', v)} />
            <Field label="Image description (for SEO & screen readers)"><Text value={c.imageAlt} onChange={(v) => set('imageAlt', v)} maxLength={160} /></Field>
          </Section>
        </div>

        <Section title="Colours" hint="Pick a preset or set each colour." className="xl:col-span-2">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p.name} onClick={() => setC((cur) => ({ ...cur, ...p.v }))} className="flex cursor-pointer items-center gap-2 rounded-full border border-neutral-200 py-1 pl-1 pr-3 text-xs font-semibold text-neutral-700 hover:border-neutral-900">
                <span className="h-6 w-6 rounded-full" style={{ background: `linear-gradient(135deg, ${p.v.bgFrom}, ${p.v.bgTo} 60%, ${p.v.gold2})` }} />
                {p.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Field label="Background start"><ColorInput value={c.bgFrom} onChange={(v) => set('bgFrom', v)} /></Field>
            <Field label="Background end"><ColorInput value={c.bgTo} onChange={(v) => set('bgTo', v)} /></Field>
            <Field label="Glow"><ColorInput value={c.glow} onChange={(v) => set('glow', v)} /></Field>
            <Field label="Text"><ColorInput value={c.textColor} onChange={(v) => set('textColor', v)} /></Field>
            <Field label="Gold light"><ColorInput value={c.gold1} onChange={(v) => set('gold1', v)} /></Field>
            <Field label="Gold dark"><ColorInput value={c.gold2} onChange={(v) => set('gold2', v)} /></Field>
            <Field label="Button"><ColorInput value={c.buttonBg} onChange={(v) => set('buttonBg', v)} /></Field>
            <Field label="Button text"><ColorInput value={c.buttonText} onChange={(v) => set('buttonText', v)} /></Field>
          </div>
          <Toggle on={c.showLeaves} onChange={(v) => set('showLeaves', v)} label="Decorative leaves" />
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
