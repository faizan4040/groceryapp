'use client'

import React, { useEffect, useState } from 'react'
import {
  ArrowLeft, ArrowRight, Check, Copy, Loader2, Minus, Pause, Play, Plus, RotateCcw, Save, Trash2,
} from 'lucide-react'
import HomeHero from '@/components/Herosection'
import { ColorInput, Field, ImagePicker, Section, Slider, Text, Toggle, inputCls } from '@/components/admin/formKit'
import {
  BLANK_SLIDE, DEFAULT_BANNER, MAX_FLOATS, MAX_SLIDES, MIN_SLIDES, newSlideId, slideBackground,
  type HeroBanner, type HeroFloat, type HeroSlide,
} from '@/lib/heroSlides'

const PRESETS: { name: string; bg: HeroSlide['bg']; ink: string; accent: string }[] = [
  { name: 'Saffron', bg: { from: '#F5B700', via: '#FFCB2E', to: '#FFE27A', angle: 120 }, ink: '#111111', accent: '#ffffff' },
  { name: 'Haldi', bg: { from: '#E8890C', via: '#F6A21A', to: '#FFC35A', angle: 120 }, ink: '#ffffff', accent: '#1A1100' },
  { name: 'Chilli', bg: { from: '#B3121B', via: '#D81E26', to: '#F0463F', angle: 120 }, ink: '#ffffff', accent: '#FFD23F' },
  { name: 'Clove', bg: { from: '#3B0F14', via: '#5C1A1B', to: '#7A2A22', angle: 120 }, ink: '#ffffff', accent: '#F5B700' },
  { name: 'Curry leaf', bg: { from: '#0F3D2E', via: '#17583F', to: '#1F7552', angle: 120 }, ink: '#ffffff', accent: '#FFD166' },
  { name: 'Rose', bg: { from: '#C2185B', via: '#E5006D', to: '#FF3D8B', angle: 120 }, ink: '#ffffff', accent: '#111111' },
]

/* ───────────────────────────── form bits ───────────────────────────── */

/* ───────────────────────────── editor ───────────────────────────── */

export default function HomeBannerEditor({ initial }: { initial: HeroBanner }) {
  const [draft, setDraft] = useState<HeroBanner>(initial)
  const [saved, setSaved] = useState<string>(JSON.stringify(initial))
  const [sel, setSel] = useState(0)
  const [autoplay, setAutoplay] = useState(false)
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' | 'ok' | 'error'; msg?: string }>({ kind: 'idle' })

  const dirty = JSON.stringify(draft) !== saved
  const n = draft.slides.length
  const cur = draft.slides[Math.min(sel, n - 1)]

  // warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return
    const fn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', fn)
    return () => window.removeEventListener('beforeunload', fn)
  }, [dirty])

  /* ── mutations ── */
  const patch = (fn: (s: HeroSlide) => HeroSlide) =>
    setDraft((d) => ({ ...d, slides: d.slides.map((s, i) => (i === sel ? fn(s) : s)) }))
  const set = <K extends keyof HeroSlide>(key: K, value: HeroSlide[K]) => patch((s) => ({ ...s, [key]: value }))

  const setCount = (target: number) => {
    const t = Math.min(MAX_SLIDES, Math.max(MIN_SLIDES, target))
    setDraft((d) => {
      if (t > d.slides.length) return { ...d, slides: [...d.slides, ...Array.from({ length: t - d.slides.length }, BLANK_SLIDE)] }
      return { ...d, slides: d.slides.slice(0, t) }
    })
    setSel((s) => Math.min(s, t - 1))
  }
  const move = (dir: -1 | 1) => {
    const to = sel + dir
    if (to < 0 || to >= n) return
    setDraft((d) => {
      const slides = [...d.slides]
      ;[slides[sel], slides[to]] = [slides[to], slides[sel]]
      return { ...d, slides }
    })
    setSel(to)
  }
  const duplicate = () => {
    if (n >= MAX_SLIDES) return
    setDraft((d) => {
      const slides = [...d.slides]
      slides.splice(sel + 1, 0, { ...structuredClone(d.slides[sel]), id: newSlideId() })
      return { ...d, slides }
    })
    setSel(sel + 1)
  }
  const remove = () => {
    if (n <= MIN_SLIDES) return
    if (!window.confirm(`Delete slide ${sel + 1}?`)) return
    setDraft((d) => ({ ...d, slides: d.slides.filter((_, i) => i !== sel) }))
    setSel((s) => Math.max(0, Math.min(s, n - 2)))
  }
  const setFloat = (k: number, f: Partial<HeroFloat>) => set('floats', cur.floats.map((x, i) => (i === k ? { ...x, ...f } : x)))

  /* ── persistence ── */
  const save = async () => {
    setStatus({ kind: 'saving' })
    try {
      const res = await fetch('/api/admin/home-banner', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setStatus({ kind: 'error', msg: data.message || 'Could not save.' }); return }
      setDraft(data.banner)
      setSaved(JSON.stringify(data.banner))
      setStatus({ kind: 'ok', msg: 'Saved — the home page is updated.' })
      setTimeout(() => setStatus({ kind: 'idle' }), 3000)
    } catch { setStatus({ kind: 'error', msg: 'Network error.' }) }
  }
  const resetToDefault = async () => {
    if (!window.confirm('Replace all slides with the original default banner? This is saved immediately.')) return
    setStatus({ kind: 'saving' })
    const res = await fetch('/api/admin/home-banner', { method: 'DELETE' }).catch(() => null)
    if (!res?.ok) { setStatus({ kind: 'error', msg: 'Could not reset.' }); return }
    setDraft(DEFAULT_BANNER)
    setSaved(JSON.stringify(DEFAULT_BANNER))
    setSel(0)
    setStatus({ kind: 'ok', msg: 'Default banner restored.' })
    setTimeout(() => setStatus({ kind: 'idle' }), 3000)
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 pb-24">
      {/* header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Home Banner</h2>
          <p className="mt-1 text-sm text-neutral-500">Edit the slider at the top of your home page. The preview below is exactly what visitors will see.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={resetToDefault} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:border-neutral-900">
            <RotateCcw size={15} /> Reset to default
          </button>
          <a href="/" target="_blank" className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:border-neutral-900">
            View live
          </a>
        </div>
      </div>

      {/* live preview */}
      <div className="overflow-hidden rounded-[24px] border border-neutral-100 bg-[#F6F4F0]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 bg-white px-5 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-neutral-800">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Live preview
            <span className="font-normal text-neutral-400">· slide {Math.min(sel, n - 1) + 1} of {n}</span>
          </p>
          <button onClick={() => setAutoplay((a) => !a)} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-200">
            {autoplay ? <><Pause size={13} /> Stop autoplay</> : <><Play size={13} /> Play slideshow</>}
          </button>
        </div>
        <HomeHero banner={draft} activeIndex={sel} onIndexChange={setSel} autoplay={autoplay} preview />
      </div>

      {/* slides bar */}
      <div className="rounded-2xl border border-neutral-100 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-[13px] font-semibold text-neutral-700">Number of slides</span>
            <div className="flex items-center rounded-xl border border-neutral-200">
              <button onClick={() => setCount(n - 1)} disabled={n <= MIN_SLIDES} aria-label="Fewer slides" className="grid h-9 w-9 cursor-pointer place-items-center text-neutral-600 hover:text-neutral-900 disabled:opacity-30"><Minus size={15} /></button>
              <input
                type="number" min={MIN_SLIDES} max={MAX_SLIDES} value={n}
                onChange={(e) => setCount(Number(e.target.value) || MIN_SLIDES)}
                className="h-9 w-12 border-x border-neutral-200 text-center text-sm font-bold focus:outline-none"
              />
              <button onClick={() => setCount(n + 1)} disabled={n >= MAX_SLIDES} aria-label="More slides" className="grid h-9 w-9 cursor-pointer place-items-center text-neutral-600 hover:text-neutral-900 disabled:opacity-30"><Plus size={15} /></button>
            </div>
            <span className="text-xs text-neutral-400">max {MAX_SLIDES}</span>
          </div>
          <div className="w-full max-w-xs">
            <Slider label="Seconds per slide" value={draft.duration} min={2} max={20} step={0.5} unit="s" onChange={(v) => setDraft((d) => ({ ...d, duration: v }))} />
          </div>
        </div>

        <div className="mt-4 flex gap-2.5 overflow-x-auto pb-1">
          {draft.slides.map((s, i) => (
            <button
              key={s.id}
              onClick={() => setSel(i)}
              className={`group relative h-16 w-28 shrink-0 cursor-pointer overflow-hidden rounded-xl text-left ring-2 ring-offset-2 transition ${i === sel ? 'ring-[#F2541B]' : 'ring-transparent hover:ring-neutral-300'}`}
              style={{ background: slideBackground(s.bg), color: s.ink }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.hero} alt="" className="absolute -bottom-1 right-0 h-12 w-12 object-contain" />
              <span className="relative block p-2 text-[10px] font-bold leading-tight">
                {i + 1}. <span className="line-clamp-2">{s.lines[0] || s.highlight || 'Slide'}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold text-neutral-500">Slide {Math.min(sel, n - 1) + 1}:</span>
          <button onClick={() => move(-1)} disabled={sel === 0} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-semibold text-neutral-700 hover:border-neutral-900 disabled:opacity-30"><ArrowLeft size={13} /> Move left</button>
          <button onClick={() => move(1)} disabled={sel >= n - 1} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-semibold text-neutral-700 hover:border-neutral-900 disabled:opacity-30">Move right <ArrowRight size={13} /></button>
          <button onClick={duplicate} disabled={n >= MAX_SLIDES} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-semibold text-neutral-700 hover:border-neutral-900 disabled:opacity-30"><Copy size={13} /> Duplicate</button>
          <button onClick={remove} disabled={n <= MIN_SLIDES} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-30"><Trash2 size={13} /> Delete</button>
        </div>
      </div>

      {/* slide form */}
      {cur && (
        <div key={cur.id} className="grid gap-5 xl:grid-cols-2">
          <Section title="Text" hint="Left side of the slide.">
            <Field label="Small label (pill above the headline)"><Text value={cur.tag} onChange={(v) => set('tag', v)} maxLength={50} /></Field>
            <Field label="Headline" note="One line per row — up to 4 rows.">
              <textarea
                value={cur.lines.join('\n')}
                onChange={(e) => set('lines', e.target.value.split('\n').slice(0, 4))}
                rows={3}
                className={`${inputCls} resize-none`}
              />
            </Field>
            <Field label="Highlighted last line (accent colour)"><Text value={cur.highlight} onChange={(v) => set('highlight', v)} maxLength={60} /></Field>
            <Field label="Description"><textarea value={cur.text} onChange={(e) => set('text', e.target.value)} maxLength={280} rows={3} className={`${inputCls} resize-none`} /></Field>
            <Field label="Background word (big faded text)" note="Up to 12 letters."><Text value={cur.watermark} onChange={(v) => set('watermark', v.toUpperCase())} maxLength={12} /></Field>
          </Section>

          <Section title="Buttons & offer" hint="Links can be a page on your site (e.g. /#shop, /blog) or a full https:// URL.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Main button text"><Text value={cur.cta.label} onChange={(v) => set('cta', { ...cur.cta, label: v })} maxLength={40} /></Field>
              <Field label="Main button link"><Text value={cur.cta.href} onChange={(v) => set('cta', { ...cur.cta, href: v })} placeholder="/#shop" /></Field>
            </div>
            <div className="border-t border-neutral-100 pt-4">
              <Toggle on={!!cur.cta2} onChange={(on) => set('cta2', on ? { label: 'Learn more', href: '/aboutus' } : null)} label="Second button" />
              {cur.cta2 && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Second button text"><Text value={cur.cta2.label} onChange={(v) => set('cta2', { ...cur.cta2!, label: v })} maxLength={40} /></Field>
                  <Field label="Second button link"><Text value={cur.cta2.href} onChange={(v) => set('cta2', { ...cur.cta2!, href: v })} /></Field>
                </div>
              )}
            </div>
            <div className="border-t border-neutral-100 pt-4">
              <Toggle on={!!cur.code} onChange={(on) => set('code', on ? { label: 'Code', code: 'SAVE10' } : null)} label="Show a coupon code" />
              {cur.code && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Label"><Text value={cur.code.label} onChange={(v) => set('code', { ...cur.code!, label: v })} maxLength={20} /></Field>
                  <Field label="Code"><Text value={cur.code.code} onChange={(v) => set('code', { ...cur.code!, code: v.toUpperCase() })} maxLength={20} /></Field>
                </div>
              )}
            </div>
          </Section>

          <Section title="Colours" hint="Pick a preset or set your own gradient.">
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  onClick={() => patch((s) => ({ ...s, bg: p.bg, ink: p.ink, accent: p.accent }))}
                  className="flex cursor-pointer items-center gap-2 rounded-full border border-neutral-200 py-1 pl-1 pr-3 text-xs font-semibold text-neutral-700 hover:border-neutral-900"
                >
                  <span className="h-6 w-6 rounded-full" style={{ background: slideBackground(p.bg) }} /> {p.name}
                </button>
              ))}
            </div>
            <div className="h-12 rounded-xl ring-1 ring-black/5" style={{ background: slideBackground(cur.bg) }} />
            <div className="grid grid-cols-3 gap-3">
              <Field label="Start"><ColorInput value={cur.bg.from} onChange={(v) => set('bg', { ...cur.bg, from: v })} /></Field>
              <Field label="Middle"><ColorInput value={cur.bg.via} onChange={(v) => set('bg', { ...cur.bg, via: v })} /></Field>
              <Field label="End"><ColorInput value={cur.bg.to} onChange={(v) => set('bg', { ...cur.bg, to: v })} /></Field>
            </div>
            <Slider label="Gradient angle" value={cur.bg.angle} min={0} max={360} unit="°" onChange={(v) => set('bg', { ...cur.bg, angle: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Text colour"><ColorInput value={cur.ink} onChange={(v) => set('ink', v)} /></Field>
              <Field label="Accent colour"><ColorInput value={cur.accent} onChange={(v) => set('accent', v)} /></Field>
            </div>
          </Section>

          <Section title="Main image" hint="The big product image on the right. Transparent PNGs look best.">
            <ImagePicker value={cur.hero} onChange={(v) => set('hero', v)} />
          </Section>

          <Section title="Floating images" hint={`Small images around the main one (up to ${MAX_FLOATS}). Position is in % of the image area.`} className="xl:col-span-2">
            <div className="grid gap-4 lg:grid-cols-2">
              {cur.floats.map((f, k) => (
                <div key={k} className="space-y-3 rounded-xl border border-neutral-100 bg-neutral-50/60 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-neutral-800">Image {k + 1}</span>
                    <button onClick={() => set('floats', cur.floats.filter((_, i) => i !== k))} className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-red-600 hover:underline"><Trash2 size={13} /> Remove</button>
                  </div>
                  <ImagePicker compact value={f.src} onChange={(v) => setFloat(k, { src: v })} />
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                    <Slider label="Left" value={f.x} min={-10} max={95} unit="%" onChange={(v) => setFloat(k, { x: v })} />
                    <Slider label="Top" value={f.y} min={-10} max={95} unit="%" onChange={(v) => setFloat(k, { y: v })} />
                    <Slider label="Size" value={f.w} min={5} max={50} unit="%" onChange={(v) => setFloat(k, { w: v })} />
                    <Slider label="Rotation" value={f.r} min={-180} max={180} unit="°" onChange={(v) => setFloat(k, { r: v })} />
                  </div>
                </div>
              ))}
              {cur.floats.length < MAX_FLOATS && (
                <button
                  onClick={() => set('floats', [...cur.floats, { src: '/ingredients/chilli.png', x: 70, y: 10, w: 20, r: 0, d: 1 }])}
                  className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-200 text-sm font-semibold text-neutral-500 transition hover:border-[#F2541B] hover:text-[#F2541B]"
                >
                  <Plus size={20} /> Add floating image
                </button>
              )}
            </div>
          </Section>
        </div>
      )}

      {/* sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur lg:left-[260px]">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-3 md:px-8">
          <p className="text-sm">
            {status.kind === 'error' ? <span className="text-red-600">{status.msg}</span>
              : status.kind === 'ok' ? <span className="inline-flex items-center gap-1.5 text-emerald-600"><Check size={15} /> {status.msg}</span>
              : dirty ? <span className="inline-flex items-center gap-2 font-medium text-amber-600"><span className="h-2 w-2 rounded-full bg-amber-500" /> You have unsaved changes</span>
              : <span className="text-neutral-400">All changes saved</span>}
          </p>
          <div className="flex items-center gap-2">
            {dirty && (
              <button onClick={() => { setDraft(JSON.parse(saved)); setSel(0) }} className="h-10 cursor-pointer rounded-xl px-4 text-sm font-semibold text-neutral-600 hover:bg-neutral-100">
                Discard
              </button>
            )}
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
