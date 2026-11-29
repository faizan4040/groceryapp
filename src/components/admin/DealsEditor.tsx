'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Copy, Eye, EyeOff, Loader2, Plus, RotateCcw, Save, Ticket, Trash2 } from 'lucide-react'
import MasalaDeals, { type UsableCoupon } from '@/components/MasalaDeals'
import { ColorInput, Field, Section, Text, inputCls } from '@/components/admin/formKit'
import {
  BLANK_CARD, DEAL_BLOCKS, DEFAULT_DEALS, MAX_DEAL_BLOCKS, MAX_DEAL_CARDS, block, newDealId,
  type DealBlock, type DealBlockType, type DealCard, type DealsConfig,
} from '@/lib/masalaDeals'

const PRESETS: { name: string; v: Pick<DealCard, 'bgFrom' | 'bgTo' | 'ink' | 'accent' | 'chip'> }[] = [
  { name: 'Turmeric', v: { bgFrom: '#FFB800', bgTo: '#F59E0B', ink: '#1A1100', accent: '#FFFFFF', chip: '#C2410C' } },
  { name: 'Lal mirch', v: { bgFrom: '#E11D2E', bgTo: '#B3121B', ink: '#FFFFFF', accent: '#FFD23F', chip: '#B3121B' } },
  { name: 'Cardamom', v: { bgFrom: '#17704D', bgTo: '#0F4C35', ink: '#FFFFFF', accent: '#FFD166', chip: '#0F4C35' } },
  { name: 'Garam', v: { bgFrom: '#6B1D22', bgTo: '#3D0E12', ink: '#FFFFFF', accent: '#F5B700', chip: '#6B1D22' } },
  { name: 'Midnight', v: { bgFrom: '#1F2937', bgTo: '#0A0A0A', ink: '#FFFFFF', accent: '#FFC72C', chip: '#0A0A0A' } },
  { name: 'Rose', v: { bgFrom: '#E5006D', bgTo: '#C2185B', ink: '#FFFFFF', accent: '#FFE27A', chip: '#C2185B' } },
  { name: 'Cream', v: { bgFrom: '#FBF3E6', bgTo: '#F1DFC4', ink: '#2A170B', accent: '#C2410C', chip: '#C2410C' } },
]

const TEXT_TYPES: DealBlockType[] = ['eyebrow', 'light', 'heading', 'large', 'huge', 'script', 'note']

export default function DealsEditor({ initial, coupons }: { initial: DealsConfig; coupons: UsableCoupon[] }) {
  const [c, setC] = useState<DealsConfig>(initial)
  const [saved, setSaved] = useState(JSON.stringify(initial))
  const [sel, setSel] = useState(0)
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' | 'ok' | 'error'; msg?: string }>({ kind: 'idle' })
  const dirty = JSON.stringify(c) !== saved
  const n = c.cards.length
  const card = c.cards[Math.min(sel, n - 1)]
  const live = new Set(coupons.map((x) => x.code))
  const deadCodes = [...new Set(c.cards.flatMap((cd) => cd.blocks.filter((b) => b.type === 'coupon' && b.code && !live.has(b.code)).map((b) => b.code)))]

  useEffect(() => {
    if (!dirty) return
    const fn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', fn)
    return () => window.removeEventListener('beforeunload', fn)
  }, [dirty])

  /* ── card mutations ── */
  const patchCard = (fn: (d: DealCard) => DealCard) => setC((p) => ({ ...p, cards: p.cards.map((d, i) => (i === sel ? fn(d) : d)) }))
  const setCard = <K extends keyof DealCard>(k: K, v: DealCard[K]) => patchCard((d) => ({ ...d, [k]: v }))
  const addCard = () => { if (n >= MAX_DEAL_CARDS) return; setC((p) => ({ ...p, cards: [...p.cards, BLANK_CARD()] })); setSel(n) }
  const dupCard = () => {
    if (n >= MAX_DEAL_CARDS) return
    setC((p) => {
      const cards = [...p.cards]
      const copy = structuredClone(p.cards[sel])
      cards.splice(sel + 1, 0, { ...copy, id: newDealId(), blocks: copy.blocks.map((b) => ({ ...b, id: newDealId() })) })
      return { ...p, cards }
    })
    setSel(sel + 1)
  }
  const delCard = () => {
    if (!window.confirm(`Delete card ${sel + 1}?`)) return
    setC((p) => ({ ...p, cards: p.cards.filter((_, i) => i !== sel) }))
    setSel((s) => Math.max(0, Math.min(s, n - 2)))
  }
  const moveCard = (d: -1 | 1) => {
    const to = sel + d
    if (to < 0 || to >= n) return
    setC((p) => { const cards = [...p.cards]; [cards[sel], cards[to]] = [cards[to], cards[sel]]; return { ...p, cards } })
    setSel(to)
  }

  /* ── block mutations ── */
  const setBlock = (i: number, b: Partial<DealBlock>) => setCard('blocks', card.blocks.map((x, j) => (j === i ? { ...x, ...b } : x)))
  const moveBlock = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= card.blocks.length) return
    const blocks = [...card.blocks]
    ;[blocks[i], blocks[j]] = [blocks[j], blocks[i]]
    setCard('blocks', blocks)
  }
  const addBlock = (type: DealBlockType) => {
    if (card.blocks.length >= MAX_DEAL_BLOCKS) return
    const defaults: Partial<Record<DealBlockType, DealBlock>> = {
      coupon: block('coupon', '', { code: coupons[0]?.code ?? '' }),
      button: block('button', 'Shop now'),
      huge: block('huge', 'FREE'),
      large: block('large', '50% OFF'),
    }
    setCard('blocks', [...card.blocks, defaults[type] ?? block(type, type === 'space' ? '' : 'New text')])
  }

  /* ── persistence ── */
  const save = async () => {
    setStatus({ kind: 'saving' })
    try {
      const res = await fetch('/api/admin/site/deals', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setStatus({ kind: 'error', msg: data.message || 'Could not save.' }); return }
      setC(data.deals)
      setSaved(JSON.stringify(data.deals))
      setStatus({ kind: 'ok', msg: 'Saved — the home page is updated.' })
      setTimeout(() => setStatus({ kind: 'idle' }), 3000)
    } catch { setStatus({ kind: 'error', msg: 'Network error.' }) }
  }
  const reset = async () => {
    if (!window.confirm('Restore the original Masala Deals cards? This is saved immediately.')) return
    setStatus({ kind: 'saving' })
    const res = await fetch('/api/admin/site/deals', { method: 'DELETE' }).catch(() => null)
    if (!res?.ok) { setStatus({ kind: 'error', msg: 'Could not reset.' }); return }
    setC(DEFAULT_DEALS); setSaved(JSON.stringify(DEFAULT_DEALS)); setSel(0)
    setStatus({ kind: 'ok', msg: 'Default deals restored.' })
    setTimeout(() => setStatus({ kind: 'idle' }), 3000)
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Masala Deals</h2>
          <p className="mt-1 text-sm text-neutral-500">Offer cards with tap-to-copy coupon codes. Codes are checked against your real coupons.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={reset} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:border-neutral-900"><RotateCcw size={15} /> Reset to default</button>
          <a href="/#deals" target="_blank" className="inline-flex h-10 items-center rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:border-neutral-900">View live</a>
        </div>
      </div>

      {/* coupon health */}
      <div className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 ${deadCodes.length ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50'}`}>
        <div className="flex items-start gap-3">
          {deadCodes.length ? <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-600" /> : <Ticket size={20} className="mt-0.5 shrink-0 text-emerald-600" />}
          <div className="text-sm">
            {deadCodes.length ? (
              <>
                <p className="font-semibold text-amber-900">These codes are not live coupons, so they are hidden from customers: {deadCodes.join(', ')}</p>
                <p className="text-amber-800">Create them in Coupons (or pick a live code below) to show them on the site.</p>
              </>
            ) : (
              <p className="font-semibold text-emerald-900">Every code on your cards is a live coupon. ✓</p>
            )}
            <p className="mt-1.5 text-neutral-600">
              Live coupons: {coupons.length ? coupons.map((x) => <span key={x.code} className="mr-2 inline-block rounded bg-white px-1.5 py-0.5 font-mono text-xs font-bold text-neutral-800 ring-1 ring-black/5">{x.code} <span className="font-sans font-normal text-neutral-500">{x.summary}</span></span>) : <span className="italic">none yet</span>}
            </p>
          </div>
        </div>
        <Link href="/admin/coupons" className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-[#F2541B]"><Plus size={15} /> Create coupon</Link>
      </div>

      {/* preview */}
      <div className="overflow-hidden rounded-[24px] border border-neutral-100 bg-[#F6F4F0]">
        <div className="flex items-center justify-between border-b border-black/5 bg-white px-5 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-neutral-800"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Live preview <span className="font-normal text-neutral-400">· red dashed codes are hidden on the site</span></p>
          <button onClick={() => setC((p) => ({ ...p, enabled: !p.enabled }))} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${c.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-neutral-100 text-neutral-600'}`}>
            {c.enabled ? <><Eye size={13} /> Shown on site</> : <><EyeOff size={13} /> Hidden on site</>}
          </button>
        </div>
        <div className={`p-5 md:p-8 ${c.enabled ? '' : 'opacity-40'}`}>
          <MasalaDeals config={{ ...c, enabled: true }} coupons={coupons} preview />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.6fr]">
        <div className="space-y-5">
          <Section title="Section heading">
            <Field label="Title"><Text value={c.title} onChange={(v) => setC((p) => ({ ...p, title: v }))} maxLength={40} /></Field>
            <Field label="Small text on the right"><Text value={c.subtitle} onChange={(v) => setC((p) => ({ ...p, subtitle: v }))} maxLength={80} /></Field>
            <Field label="Title colour"><ColorInput value={c.titleColor} onChange={(v) => setC((p) => ({ ...p, titleColor: v }))} /></Field>
          </Section>

          {card && (
            <Section title={`Card ${Math.min(sel, n - 1) + 1} — colours`}>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button key={p.name} onClick={() => patchCard((d) => ({ ...d, ...p.v }))} className="flex cursor-pointer items-center gap-2 rounded-full border border-neutral-200 py-1 pl-1 pr-3 text-xs font-semibold text-neutral-700 hover:border-neutral-900">
                    <span className="h-6 w-6 rounded-full" style={{ background: `linear-gradient(160deg, ${p.v.bgFrom}, ${p.v.bgTo})` }} /> {p.name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Background top"><ColorInput value={card.bgFrom} onChange={(v) => setCard('bgFrom', v)} /></Field>
                <Field label="Background bottom"><ColorInput value={card.bgTo} onChange={(v) => setCard('bgTo', v)} /></Field>
                <Field label="Main text"><ColorInput value={card.ink} onChange={(v) => setCard('ink', v)} /></Field>
                <Field label="Accent text"><ColorInput value={card.accent} onChange={(v) => setCard('accent', v)} /></Field>
                <Field label="Coupon code colour"><ColorInput value={card.chip} onChange={(v) => setCard('chip', v)} /></Field>
              </div>
              <Field label="Faded background words (up to 3)">
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((k) => (
                    <input key={k} value={card.watermark[k] ?? ''} maxLength={10} onChange={(e) => { const w = [...card.watermark]; w[k] = e.target.value.toUpperCase(); setCard('watermark', w.map((x) => x ?? '')) }} className={inputCls} />
                  ))}
                </div>
              </Field>
            </Section>
          )}
        </div>

        <div className="space-y-5">
          {/* cards bar */}
          <div className="rounded-2xl border border-neutral-100 bg-white p-4">
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {c.cards.map((d, i) => (
                <button key={d.id} onClick={() => setSel(i)} className={`h-20 w-16 shrink-0 cursor-pointer rounded-xl text-sm font-black ring-2 ring-offset-2 transition ${i === sel ? 'ring-[#F2541B]' : 'ring-transparent hover:ring-neutral-300'}`} style={{ background: `linear-gradient(160deg, ${d.bgFrom}, ${d.bgTo})`, color: d.ink }}>
                  {i + 1}
                </button>
              ))}
              {n < MAX_DEAL_CARDS && (
                <button onClick={addCard} className="grid h-20 w-16 shrink-0 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-neutral-200 text-neutral-400 hover:border-[#F2541B] hover:text-[#F2541B]" aria-label="Add card"><Plus size={20} /></button>
              )}
            </div>
            {card && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-semibold text-neutral-500">Card {Math.min(sel, n - 1) + 1}:</span>
                <button onClick={() => moveCard(-1)} disabled={sel === 0} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-semibold text-neutral-700 hover:border-neutral-900 disabled:opacity-30"><ArrowLeft size={13} /> Left</button>
                <button onClick={() => moveCard(1)} disabled={sel >= n - 1} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-semibold text-neutral-700 hover:border-neutral-900 disabled:opacity-30">Right <ArrowRight size={13} /></button>
                <button onClick={dupCard} disabled={n >= MAX_DEAL_CARDS} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-semibold text-neutral-700 hover:border-neutral-900 disabled:opacity-30"><Copy size={13} /> Duplicate</button>
                <button onClick={delCard} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"><Trash2 size={13} /> Delete</button>
              </div>
            )}
          </div>

          {card ? (
            <Section title={`Card ${Math.min(sel, n - 1) + 1} — content`} hint="Blocks stack from top to bottom. Wrap words in **double stars** to make them bold.">
              <div className="space-y-2">
                {card.blocks.map((b, i) => (
                  <div key={b.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-100 bg-neutral-50/60 p-2.5">
                    <select value={b.type} onChange={(e) => setBlock(i, { type: e.target.value as DealBlockType })} className="h-9 rounded-lg border border-neutral-200 bg-white px-2 text-xs font-semibold text-neutral-700 focus:border-[#F2541B] focus:outline-none">
                      {DEAL_BLOCKS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>

                    {TEXT_TYPES.includes(b.type) && (
                      <>
                        <input value={b.text} maxLength={80} onChange={(e) => setBlock(i, { text: e.target.value })} className={`${inputCls} h-9 min-w-40 flex-1 py-0`} />
                        <button onClick={() => setBlock(i, { tone: b.tone === 'ink' ? 'accent' : 'ink' })} title="Switch text colour" className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2 text-[11px] font-semibold text-neutral-600">
                          <span className="h-4 w-4 rounded-full ring-1 ring-black/10" style={{ background: b.tone === 'ink' ? card.ink : card.accent }} />
                          {b.tone === 'ink' ? 'Main' : 'Accent'}
                        </button>
                      </>
                    )}

                    {b.type === 'coupon' && (
                      <div className="flex min-w-40 flex-1 items-center gap-2">
                        <input
                          list={`codes-${b.id}`}
                          value={b.code}
                          onChange={(e) => setBlock(i, { code: e.target.value.toUpperCase().trim() })}
                          placeholder="CODE"
                          className={`${inputCls} h-9 py-0 font-mono uppercase ${b.code && !live.has(b.code) ? 'border-amber-400' : ''}`}
                        />
                        <datalist id={`codes-${b.id}`}>{coupons.map((x) => <option key={x.code} value={x.code}>{x.summary}</option>)}</datalist>
                        {b.code && (live.has(b.code)
                          ? <span className="shrink-0 text-[11px] font-semibold text-emerald-600">✓ live</span>
                          : <span className="shrink-0 text-[11px] font-semibold text-amber-600">not a coupon</span>)}
                      </div>
                    )}

                    {b.type === 'button' && (
                      <>
                        <input value={b.text} maxLength={80} onChange={(e) => setBlock(i, { text: e.target.value })} placeholder="Button text" className={`${inputCls} h-9 min-w-28 flex-1 py-0`} />
                        <input value={b.href} onChange={(e) => setBlock(i, { href: e.target.value })} placeholder="/#shop" className={`${inputCls} h-9 w-36 py-0`} />
                      </>
                    )}

                    {b.type === 'space' && <span className="flex-1 text-xs text-neutral-400">Adds a little space</span>}

                    <div className="ml-auto flex items-center">
                      <button onClick={() => moveBlock(i, -1)} disabled={i === 0} aria-label="Move up" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-neutral-500 hover:bg-white disabled:opacity-25"><ArrowUp size={14} /></button>
                      <button onClick={() => moveBlock(i, 1)} disabled={i === card.blocks.length - 1} aria-label="Move down" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-neutral-500 hover:bg-white disabled:opacity-25"><ArrowDown size={14} /></button>
                      <button onClick={() => setCard('blocks', card.blocks.filter((_, j) => j !== i))} aria-label="Remove" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-red-500 hover:bg-red-50"><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
              {card.blocks.length < MAX_DEAL_BLOCKS && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-neutral-500">Add a block</p>
                  <div className="flex flex-wrap gap-1.5">
                    {DEAL_BLOCKS.map((t) => (
                      <button key={t.value} onClick={() => addBlock(t.value)} title={t.hint} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-neutral-700 hover:border-[#F2541B] hover:text-[#D9430E]">
                        <Plus size={12} /> {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Section>
          ) : (
            <p className="rounded-2xl border border-dashed border-neutral-200 p-8 text-center text-sm text-neutral-500">No cards — add one above.</p>
          )}
        </div>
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
