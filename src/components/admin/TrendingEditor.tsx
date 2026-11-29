'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Film, Loader2, Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react'
import StoryBand from '@/components/BestSeller'
import { ColorInput, Field, ImagePicker, Section, Text, inputCls } from '@/components/admin/formKit'
import { DEFAULT_TRENDING, MAX_REELS, newReelId, type ReelEntry, type ReelProduct, type ResolvedReel, type TrendingConfig } from '@/lib/trendingReels'

/* ───────────── video upload with progress ───────────── */
function VideoPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [progress, setProgress] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const upload = (file: File) => {
    setErr('')
    if (!file.type.startsWith('video/')) { setErr('Please choose a video (MP4 or WebM).'); return }
    if (file.size > 50 * 1024 * 1024) { setErr('Video must be under 50 MB.'); return }
    const fd = new FormData()
    fd.append('video', file)
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/admin/upload-video')
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100)) }
    xhr.onload = () => {
      setProgress(null)
      try {
        const data = JSON.parse(xhr.responseText)
        if (xhr.status === 200 && data.url) onChange(data.url)
        else setErr(data.message || 'Upload failed.')
      } catch { setErr('Upload failed.') }
    }
    xhr.onerror = () => { setProgress(null); setErr('Network error.') }
    setProgress(0)
    xhr.send(fd)
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={progress !== null}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#F2541B] disabled:opacity-60"
        >
          {progress !== null ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
          {progress !== null ? (progress < 100 ? `Uploading ${progress}%` : 'Processing…') : value ? 'Replace video' : 'Upload video'}
        </button>
        <span className="text-[11px] text-neutral-400">MP4/WebM, vertical 9:16, max 50 MB</span>
        <input ref={fileRef} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = '' }} />
      </div>
      {progress !== null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100"><div className="h-full bg-[#F2541B] transition-all" style={{ width: `${progress}%` }} /></div>
      )}
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="…or paste a video URL (https://…mp4)" className={`${inputCls} py-1.5 text-xs`} />
      {err && <p className="text-xs text-red-600">{err}</p>}
    </div>
  )
}

/* ───────────── searchable product picker ───────────── */
function ProductPicker({ value, products, onChange }: { value: string; products: ReelProduct[]; onChange: (id: string) => void }) {
  const [q, setQ] = useState('')
  const current = products.find((p) => p.id === value)
  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (t ? products.filter((p) => p.name.toLowerCase().includes(t)) : products).slice(0, 30)
  }, [q, products])

  return (
    <div className="space-y-2">
      {current ? (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.image} alt="" className="h-10 w-10 rounded-lg bg-white object-contain p-0.5" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-neutral-900">{current.name}</span>
            <span className="text-xs text-neutral-500">₹{current.price}{current.unit ? ` · ${current.unit}` : ''}</span>
          </span>
          <button onClick={() => onChange('')} className="cursor-pointer px-2 text-xs font-semibold text-red-600 hover:underline">Remove</button>
        </div>
      ) : (
        <p className="text-xs text-neutral-500">{value ? 'The linked product no longer exists — pick another.' : 'No product linked — the video plays without a shop card.'}</p>
      )}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products to link…" className={`${inputCls} py-1.5 text-xs`} />
      {q && (
        <div className="max-h-48 overflow-y-auto rounded-xl border border-neutral-100 bg-white">
          {list.length === 0 && <p className="px-3 py-2 text-xs text-neutral-400">No products match.</p>}
          {list.map((p) => (
            <button key={p.id} onClick={() => { onChange(p.id); setQ('') }} className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#FFF3EC]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image} alt="" className="h-8 w-8 rounded-md bg-neutral-50 object-contain" />
              <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
              <span className="text-xs text-neutral-500">₹{p.price}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ───────────── editor ───────────── */
export default function TrendingEditor({ initial, products }: { initial: TrendingConfig; products: ReelProduct[] }) {
  const [c, setC] = useState<TrendingConfig>(initial)
  const [saved, setSaved] = useState(JSON.stringify(initial))
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' | 'ok' | 'error'; msg?: string }>({ kind: 'idle' })
  const dirty = JSON.stringify(c) !== saved
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])

  useEffect(() => {
    if (!dirty) return
    const fn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', fn)
    return () => window.removeEventListener('beforeunload', fn)
  }, [dirty])

  const set = <K extends keyof TrendingConfig>(k: K, v: TrendingConfig[K]) => setC((p) => ({ ...p, [k]: v }))
  const setReel = (i: number, r: Partial<ReelEntry>) => set('reels', c.reels.map((x, j) => (j === i ? { ...x, ...r } : x)))
  const moveReel = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= c.reels.length) return
    const reels = [...c.reels]
    ;[reels[i], reels[j]] = [reels[j], reels[i]]
    set('reels', reels)
  }
  const addReel = () => { if (c.reels.length < MAX_REELS) set('reels', [...c.reels, { id: newReelId(), video: '', poster: '', productId: '', label: '' }]) }
  const delReel = (i: number) => { if (window.confirm(`Remove video ${i + 1}?`)) set('reels', c.reels.filter((_, j) => j !== i)) }

  const resolved: ResolvedReel[] = c.reels.filter((r) => r.video).map((r) => ({ id: r.id, video: r.video, poster: r.poster, label: r.label, product: byId.get(r.productId) ?? null }))
  const withoutVideo = c.reels.filter((r) => !r.video).length

  const save = async () => {
    setStatus({ kind: 'saving' })
    try {
      const res = await fetch('/api/admin/site/trending', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setStatus({ kind: 'error', msg: data.message || 'Could not save.' }); return }
      setC(data.trending)
      setSaved(JSON.stringify(data.trending))
      setStatus({ kind: 'ok', msg: 'Saved — the home page is updated.' })
      setTimeout(() => setStatus({ kind: 'idle' }), 3000)
    } catch { setStatus({ kind: 'error', msg: 'Network error.' }) }
  }
  const reset = async () => {
    if (!window.confirm('Remove all videos and restore the default settings? This is saved immediately.')) return
    setStatus({ kind: 'saving' })
    const res = await fetch('/api/admin/site/trending', { method: 'DELETE' }).catch(() => null)
    if (!res?.ok) { setStatus({ kind: 'error', msg: 'Could not reset.' }); return }
    setC(DEFAULT_TRENDING); setSaved(JSON.stringify(DEFAULT_TRENDING))
    setStatus({ kind: 'ok', msg: 'Reset done.' })
    setTimeout(() => setStatus({ kind: 'idle' }), 3000)
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Trending Videos</h2>
          <p className="mt-1 text-sm text-neutral-500">Short videos with a linked product. The section only appears on the home page when at least one video is added.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={reset} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:border-neutral-900"><RotateCcw size={15} /> Reset</button>
          <a href="/" target="_blank" className="inline-flex h-10 items-center rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:border-neutral-900">View live</a>
        </div>
      </div>

      {/* preview */}
      <div className="overflow-hidden rounded-[24px] border border-neutral-100 bg-[#F6F4F0]">
        <div className="flex items-center justify-between border-b border-black/5 bg-white px-5 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-neutral-800"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Live preview</p>
          <button onClick={() => set('enabled', !c.enabled)} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${c.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-neutral-100 text-neutral-600'}`}>
            {c.enabled ? <><Eye size={13} /> Shown on site</> : <><EyeOff size={13} /> Hidden on site</>}
          </button>
        </div>
        {resolved.length === 0 ? (
          <div className="grid place-items-center gap-2 px-6 py-16 text-center">
            <Film size={32} className="text-neutral-300" />
            <p className="font-semibold text-neutral-700">No videos yet — this section is hidden on the home page.</p>
            <p className="text-sm text-neutral-500">Add a video below and it will appear here and on the site after you save.</p>
          </div>
        ) : (
          <div className={c.enabled ? '' : 'opacity-40'}>
            <StoryBand config={{ ...c, enabled: true }} reels={resolved} preview />
          </div>
        )}
      </div>

      <Section title="Section text & strip">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Title"><Text value={c.title} onChange={(v) => set('title', v)} maxLength={60} /></Field>
          <Field label="Subtitle"><Text value={c.subtitle} onChange={(v) => set('subtitle', v)} maxLength={140} /></Field>
          <Field label="Tilted strip text" note="Leave empty to hide the strip."><Text value={c.tickerText} onChange={(v) => set('tickerText', v)} maxLength={60} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Strip colour"><ColorInput value={c.tickerBg} onChange={(v) => set('tickerBg', v)} /></Field>
            <Field label="Strip text"><ColorInput value={c.tickerInk} onChange={(v) => set('tickerInk', v)} /></Field>
          </div>
        </div>
      </Section>

      <Section title={`Videos (${c.reels.length}/${MAX_REELS})`} hint="Shown in this order. Link a product so customers can add it to cart straight from the video.">
        {withoutVideo > 0 && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">{withoutVideo} card{withoutVideo > 1 ? 's have' : ' has'} no video yet — {withoutVideo > 1 ? 'they' : 'it'} won’t be saved until a video is added.</p>}
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {c.reels.map((r, i) => (
            <div key={r.id} className="space-y-3 rounded-2xl border border-neutral-100 bg-neutral-50/60 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-neutral-800">Video {i + 1}</span>
                <div className="flex items-center">
                  <button onClick={() => moveReel(i, -1)} disabled={i === 0} aria-label="Move earlier" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-neutral-500 hover:bg-white disabled:opacity-25"><ArrowLeft size={14} /></button>
                  <button onClick={() => moveReel(i, 1)} disabled={i === c.reels.length - 1} aria-label="Move later" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-neutral-500 hover:bg-white disabled:opacity-25"><ArrowRight size={14} /></button>
                  <button onClick={() => delReel(i)} aria-label="Remove" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-red-500 hover:bg-red-50"><Trash2 size={14} /></button>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="aspect-[9/16] w-24 shrink-0 overflow-hidden rounded-xl bg-neutral-200">
                  {r.video
                    ? <video src={r.video} poster={r.poster || undefined} muted loop playsInline autoPlay className="h-full w-full object-cover" />
                    : <div className="grid h-full place-items-center text-neutral-400"><Film size={22} /></div>}
                </div>
                <div className="min-w-0 flex-1"><VideoPicker value={r.video} onChange={(v) => setReel(i, { video: v })} /></div>
              </div>

              <Field label="Linked product"><ProductPicker value={r.productId} products={products} onChange={(id) => setReel(i, { productId: id })} /></Field>
              <Field label="Small caption (optional)"><Text value={r.label} onChange={(v) => setReel(i, { label: v })} maxLength={40} placeholder="e.g. 30-second tadka" /></Field>
              <details className="text-xs">
                <summary className="cursor-pointer font-semibold text-neutral-600">Cover image (optional)</summary>
                <div className="mt-2"><ImagePicker compact value={r.poster} onChange={(v) => setReel(i, { poster: v })} library={[]} /></div>
              </details>
            </div>
          ))}
          {c.reels.length < MAX_REELS && (
            <button onClick={addReel} className="flex min-h-48 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-200 text-sm font-semibold text-neutral-500 transition hover:border-[#F2541B] hover:text-[#F2541B]">
              <Plus size={22} /> Add video
            </button>
          )}
        </div>
        {products.length === 0 && <p className="text-xs text-neutral-500">No products in your catalogue yet — <Link href="/admin/grocery/add-grocery" className="font-semibold text-[#F2541B] hover:underline">add one</Link> to link it to a video.</p>}
      </Section>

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
            <button onClick={save} disabled={!dirty || status.kind === 'saving'} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#F2541B] px-5 text-sm font-semibold text-white shadow-md shadow-[#F2541B]/25 transition hover:bg-[#D9430E] disabled:cursor-not-allowed disabled:opacity-50">
              {status.kind === 'saving' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save changes
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
