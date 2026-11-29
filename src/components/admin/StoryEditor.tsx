'use client'

import React, { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Copy, Eye, EyeOff, Flame, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import IngredientsStory from '@/components/IngredientsStory'
import { ColorInput, Field, ImagePicker, Section, Slider, Text, Toggle } from '@/components/admin/formKit'
import {
  BLANK_SPICE, DEFAULT_STORY, MAX_STORY_PROMISES, MAX_STORY_SPICES, STORY_ICONS, newStoryId,
  type StoryConfig, type StoryPromise, type StorySpice,
} from '@/lib/ingredientsStory'

export default function StoryEditor({ initial }: { initial: StoryConfig }) {
  const [c, setC] = useState<StoryConfig>(initial)
  const [saved, setSaved] = useState(JSON.stringify(initial))
  const [sel, setSel] = useState(0)
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' | 'ok' | 'error'; msg?: string }>({ kind: 'idle' })
  const dirty = JSON.stringify(c) !== saved
  const n = c.spices.length
  const cur = c.spices[Math.min(sel, n - 1)]

  useEffect(() => {
    if (!dirty) return
    const fn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', fn)
    return () => window.removeEventListener('beforeunload', fn)
  }, [dirty])

  const set = <K extends keyof StoryConfig>(k: K, v: StoryConfig[K]) => setC((p) => ({ ...p, [k]: v }))
  const setSpice = (patch: Partial<StorySpice>) => set('spices', c.spices.map((x, i) => (i === sel ? { ...x, ...patch } : x)))
  const setPromise = (i: number, patch: Partial<StoryPromise>) => set('promises', c.promises.map((x, j) => (j === i ? { ...x, ...patch } : x)))

  const addSpice = () => { if (n < MAX_STORY_SPICES) { set('spices', [...c.spices, BLANK_SPICE()]); setSel(n) } }
  const dupSpice = () => {
    if (n >= MAX_STORY_SPICES) return
    const spices = [...c.spices]
    spices.splice(sel + 1, 0, { ...structuredClone(c.spices[sel]), id: newStoryId() })
    set('spices', spices)
    setSel(sel + 1)
  }
  const delSpice = () => {
    if (n <= 1 || !window.confirm(`Delete "${cur.name}"?`)) return
    set('spices', c.spices.filter((_, i) => i !== sel))
    setSel((s) => Math.max(0, Math.min(s, n - 2)))
  }
  const moveSpice = (d: -1 | 1) => {
    const to = sel + d
    if (to < 0 || to >= n) return
    const spices = [...c.spices]
    ;[spices[sel], spices[to]] = [spices[to], spices[sel]]
    set('spices', spices)
    setSel(to)
  }

  const save = async () => {
    setStatus({ kind: 'saving' })
    try {
      const res = await fetch('/api/admin/site/story', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setStatus({ kind: 'error', msg: data.message || 'Could not save.' }); return }
      setC(data.story)
      setSaved(JSON.stringify(data.story))
      setStatus({ kind: 'ok', msg: 'Saved — the home page is updated.' })
      setTimeout(() => setStatus({ kind: 'idle' }), 3000)
    } catch { setStatus({ kind: 'error', msg: 'Network error.' }) }
  }
  const reset = async () => {
    if (!window.confirm('Restore the original section? This is saved immediately.')) return
    setStatus({ kind: 'saving' })
    const res = await fetch('/api/admin/site/story', { method: 'DELETE' }).catch(() => null)
    if (!res?.ok) { setStatus({ kind: 'error', msg: 'Could not reset.' }); return }
    setC(DEFAULT_STORY); setSaved(JSON.stringify(DEFAULT_STORY)); setSel(0)
    setStatus({ kind: 'ok', msg: 'Default restored.' })
    setTimeout(() => setStatus({ kind: 'idle' }), 3000)
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Spice Story</h2>
          <p className="mt-1 text-sm text-neutral-500">The “Real spices. Real process.” section with the auto-playing spice slider.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={reset} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:border-neutral-900"><RotateCcw size={15} /> Reset to default</button>
          <a href="/" target="_blank" className="inline-flex h-10 items-center rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:border-neutral-900">View live</a>
        </div>
      </div>

      {/* preview */}
      <div className="overflow-hidden rounded-[24px] border border-neutral-100">
        <div className="flex items-center justify-between border-b border-black/5 bg-white px-5 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-neutral-800"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Live preview</p>
          <button onClick={() => set('enabled', !c.enabled)} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${c.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-neutral-100 text-neutral-600'}`}>
            {c.enabled ? <><Eye size={13} /> Shown on site</> : <><EyeOff size={13} /> Hidden on site</>}
          </button>
        </div>
        <div className={c.enabled ? '' : 'opacity-40'}>
          <IngredientsStory config={c} preview />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Left side — text">
          <Field label="Small label (pill)"><Text value={c.eyebrow} onChange={(v) => set('eyebrow', v)} maxLength={50} /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Headline line 1"><Text value={c.line1} onChange={(v) => set('line1', v)} maxLength={30} /></Field>
            <Field label="Line 2"><Text value={c.line2} onChange={(v) => set('line2', v)} maxLength={30} /></Field>
            <Field label="Line 2 — gradient words"><Text value={c.highlight} onChange={(v) => set('highlight', v)} maxLength={30} /></Field>
          </div>
          <Field label="Paragraph">
            <textarea value={c.text} onChange={(e) => set('text', e.target.value)} maxLength={300} rows={3} className="w-full resize-none rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#F2541B] focus:outline-none focus:ring-4 focus:ring-[#F2541B]/10" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Main button text"><Text value={c.primary.label} onChange={(v) => set('primary', { ...c.primary, label: v })} maxLength={30} /></Field>
            <Field label="Main button link"><Text value={c.primary.href} onChange={(v) => set('primary', { ...c.primary, href: v })} /></Field>
          </div>
          <Toggle on={!!c.secondary} onChange={(on) => set('secondary', on ? { label: 'Our story', href: '/aboutus' } : null)} label="Second button" />
          {c.secondary && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Second button text"><Text value={c.secondary.label} onChange={(v) => set('secondary', { ...c.secondary!, label: v })} maxLength={30} /></Field>
              <Field label="Second button link"><Text value={c.secondary.href} onChange={(v) => set('secondary', { ...c.secondary!, href: v })} /></Field>
            </div>
          )}
        </Section>

        <div className="space-y-5">
          <Section title="Promise cards" hint={`The small cards under the buttons (up to ${MAX_STORY_PROMISES}).`}>
            {c.promises.map((p, i) => (
              <div key={i} className="space-y-2.5 rounded-xl border border-neutral-100 bg-neutral-50/60 p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {STORY_ICONS.map((ic) => (
                    <button key={ic.value} onClick={() => setPromise(i, { icon: ic.value })} className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-semibold ${p.icon === ic.value ? 'border-[#F2541B] bg-[#FFF1EA] text-[#D9430E]' : 'border-neutral-200 text-neutral-600'}`}>{ic.label}</button>
                  ))}
                  <button onClick={() => set('promises', c.promises.filter((_, j) => j !== i))} aria-label="Remove" className="ml-auto grid h-7 w-7 cursor-pointer place-items-center rounded-md text-red-500 hover:bg-red-50"><Trash2 size={14} /></button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Text value={p.title} onChange={(v) => setPromise(i, { title: v })} placeholder="Title" maxLength={30} />
                  <Text value={p.text} onChange={(v) => setPromise(i, { text: v })} placeholder="Short text" maxLength={60} />
                </div>
              </div>
            ))}
            {c.promises.length < MAX_STORY_PROMISES && (
              <button onClick={() => set('promises', [...c.promises, { icon: 'award', title: 'New promise', text: 'Short description' }])} className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-200 py-2.5 text-sm font-semibold text-neutral-500 hover:border-[#F2541B] hover:text-[#F2541B]"><Plus size={15} /> Add card</button>
            )}
          </Section>

          <Section title="Colours & timing">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Field label="Section background"><ColorInput value={c.bgColor} onChange={(v) => set('bgColor', v)} /></Field>
              <Field label="Headline"><ColorInput value={c.headColor} onChange={(v) => set('headColor', v)} /></Field>
              <Field label="Buttons & icons"><ColorInput value={c.buttonColor} onChange={(v) => set('buttonColor', v)} /></Field>
              <Field label="Gradient start"><ColorInput value={c.gradFrom} onChange={(v) => set('gradFrom', v)} /></Field>
              <Field label="Gradient end"><ColorInput value={c.gradTo} onChange={(v) => set('gradTo', v)} /></Field>
            </div>
            <Slider label="Seconds per spice" value={c.duration} min={2} max={15} step={0.5} unit="s" onChange={(v) => set('duration', v)} />
          </Section>
        </div>

        {/* spices */}
        <Section title={`Spice slider (${n}/${MAX_STORY_SPICES})`} hint="Each spice gets its own colour, image and info card." className="xl:col-span-2">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {c.spices.map((s, i) => (
              <button key={s.id} onClick={() => setSel(i)} className={`grid h-16 w-16 shrink-0 cursor-pointer place-items-center rounded-xl ring-2 ring-offset-2 transition ${i === sel ? 'ring-[#F2541B]' : 'ring-transparent hover:ring-neutral-300'}`} style={{ backgroundColor: s.bg }} title={s.name}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.img} alt="" className="h-11 w-11 object-contain" />
              </button>
            ))}
            {n < MAX_STORY_SPICES && <button onClick={addSpice} aria-label="Add spice" className="grid h-16 w-16 shrink-0 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-neutral-200 text-neutral-400 hover:border-[#F2541B] hover:text-[#F2541B]"><Plus size={20} /></button>}
          </div>
          {cur && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-semibold text-neutral-500">{cur.name}:</span>
                <button onClick={() => moveSpice(-1)} disabled={sel === 0} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-semibold text-neutral-700 hover:border-neutral-900 disabled:opacity-30"><ArrowLeft size={13} /> Earlier</button>
                <button onClick={() => moveSpice(1)} disabled={sel >= n - 1} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-semibold text-neutral-700 hover:border-neutral-900 disabled:opacity-30">Later <ArrowRight size={13} /></button>
                <button onClick={dupSpice} disabled={n >= MAX_STORY_SPICES} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-semibold text-neutral-700 hover:border-neutral-900 disabled:opacity-30"><Copy size={13} /> Duplicate</button>
                <button onClick={delSpice} disabled={n <= 1} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-30"><Trash2 size={13} /> Delete</button>
              </div>

              <div key={cur.id} className="grid gap-5 lg:grid-cols-2">
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Name"><Text value={cur.name} onChange={(v) => setSpice({ name: v })} maxLength={30} /></Field>
                    <Field label="Sub-name (English · हिंदी)"><Text value={cur.local} onChange={(v) => setSpice({ local: v })} maxLength={50} /></Field>
                  </div>
                  <Field label="Flavour tags" note="Separate with commas — up to 4.">
                    <Text value={cur.notes.join(', ')} onChange={(v) => setSpice({ notes: v.split(',').map((x) => x.trimStart()).slice(0, 4) })} />
                  </Field>
                  <Field label="Best in"><Text value={cur.pairs} onChange={(v) => setSpice({ pairs: v })} maxLength={60} /></Field>
                  <Field label="Heat level">
                    <div className="flex items-center gap-1">
                      {[0, 1, 2, 3, 4, 5].map((h) => (
                        <button key={h} onClick={() => setSpice({ heat: h })} className={`flex h-9 cursor-pointer items-center gap-0.5 rounded-lg border px-2.5 text-xs font-semibold ${cur.heat === h ? 'border-[#E4553A] bg-[#FFF1EA] text-[#E4553A]' : 'border-neutral-200 text-neutral-500'}`}>
                          {h === 0 ? 'None' : <>{h} <Flame size={12} /></>}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Slide colour"><ColorInput value={cur.bg} onChange={(v) => setSpice({ bg: v })} /></Field>
                    <Field label="Label colour"><ColorInput value={cur.ink} onChange={(v) => setSpice({ ink: v })} /></Field>
                  </div>
                </div>
                <Field label="Spice image (transparent PNG looks best)"><ImagePicker value={cur.img} onChange={(v) => setSpice({ img: v })} /></Field>
              </div>
            </>
          )}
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
            {dirty && <button onClick={() => { setC(JSON.parse(saved)); setSel(0) }} className="h-10 cursor-pointer rounded-xl px-4 text-sm font-semibold text-neutral-600 hover:bg-neutral-100">Discard</button>}
            <button onClick={save} disabled={!dirty || status.kind === 'saving'} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#F2541B] px-5 text-sm font-semibold text-white shadow-md shadow-[#F2541B]/25 transition hover:bg-[#D9430E] disabled:cursor-not-allowed disabled:opacity-50">
              {status.kind === 'saving' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save changes
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
