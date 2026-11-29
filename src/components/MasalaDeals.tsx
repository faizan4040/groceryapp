'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { DEFAULT_DEALS, type DealBlock, type DealCard, type DealsConfig } from '@/lib/masalaDeals'

export type UsableCoupon = { code: string; summary: string }

/** "Buy 1, Get 1 **FREE**" → bold part */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return <>{parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <b key={i} className="font-black">{p.slice(2, -2)}</b> : <React.Fragment key={i}>{p}</React.Fragment>))}</>
}

function CodeChip({ code, color, summary, invalid }: { code: string; color: string; summary?: string; invalid?: boolean }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      localStorage.setItem('lazzatbits:coupon', code) // checkout pre-fills it
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch { /* clipboard blocked */ }
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy coupon code ${code}`}
      className={`group/chip relative inline-flex cursor-pointer items-center gap-1.5 bg-white px-4 py-1 text-[19px] font-semibold text-neutral-900 shadow-[0_6px_14px_-6px_rgba(0,0,0,0.45)] transition hover:-translate-y-0.5 active:scale-95 ${invalid ? 'outline-2 outline-dashed outline-red-500' : ''}`}
    >
      <span className="font-medium opacity-80">Code:</span>
      <span className="font-black tracking-wide" style={{ color }}>{code}</span>
      <span
        className={`pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white transition ${invalid ? 'bg-red-600 opacity-100' : 'bg-neutral-950'} ${
          invalid ? '' : copied ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0 group-hover/chip:translate-y-0 group-hover/chip:opacity-100'
        }`}
      >
        {invalid ? 'Not a live coupon' : copied ? 'Copied ✓ — paste at checkout' : summary ? `${summary} · tap to copy` : 'Tap to copy'}
      </span>
    </button>
  )
}

const TEXT_CLS: Record<string, string> = {
  eyebrow: 'text-sm font-extrabold uppercase tracking-wider sm:text-base',
  light: 'text-[26px] font-light leading-tight sm:text-[29px]',
  heading: 'font-heading text-[34px] font-extrabold uppercase leading-none sm:text-[38px]',
  large: 'font-heading text-[56px] font-black uppercase leading-[0.95] sm:text-[62px]',
  huge: 'font-heading text-[84px] font-black uppercase leading-[0.9] drop-shadow-[0_4px_0_rgba(0,0,0,0.12)] sm:text-[94px]',
  script: 'font-hand -mt-1 -rotate-3 text-[56px] leading-none sm:text-[62px]',
  note: 'mt-3 text-[10px] font-bold',
}

function Block({ b, card, coupons, preview }: { b: DealBlock; card: DealCard; coupons: UsableCoupon[] | null; preview: boolean }) {
  const color = b.tone === 'accent' ? card.accent : card.ink

  if (b.type === 'space') return <span className="block h-6" aria-hidden />

  if (b.type === 'coupon') {
    if (!b.code) return null
    const match = coupons?.find((c) => c.code === b.code)
    const invalid = coupons !== null && !match
    if (invalid && !preview) return null // never show customers a dead code
    return <div className="my-2"><CodeChip code={b.code} color={card.chip} summary={match?.summary} invalid={invalid} /></div>
  }

  if (b.type === 'button') {
    const cls = 'mt-3 inline-flex w-full max-w-[250px] items-center justify-center gap-1.5 bg-white py-3 text-lg font-semibold text-neutral-900 transition hover:bg-neutral-950 hover:text-white'
    return preview
      ? <span className={cls}><Rich text={b.text || 'Shop now'} /></span>
      : <Link href={b.href} className={cls}><Rich text={b.text || 'Shop now'} /></Link>
  }

  return <p className={TEXT_CLS[b.type]} style={{ color }}><Rich text={b.text} /></p>
}

/** "Masala Deals" — coupon cards, fully editable from Admin → Website → Masala Deals. */
export default function MasalaDeals({ config = DEFAULT_DEALS, coupons = null, preview = false }: {
  config?: DealsConfig
  /** live coupon codes; coupon chips for codes not in this list are hidden (null = don't check) */
  coupons?: UsableCoupon[] | null
  preview?: boolean
}) {
  const c = config
  if (!c.enabled || c.cards.length === 0) return null

  return (
    <section id="deals" className={preview ? '' : 'mx-auto w-[95%] max-w-[1600px] scroll-mt-32 px-2 pt-16 md:pt-24'} aria-labelledby="deals-title">
      <div className="flex items-end justify-between gap-4">
        <h2 id="deals-title" className="font-heading text-[30px] font-extrabold leading-none tracking-tight sm:text-[42px] md:text-[48px]" style={{ color: c.titleColor }}>
          {c.title}
        </h2>
        {c.subtitle && <p className="hidden text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500 sm:block">{c.subtitle}</p>}
      </div>

      {/* mobile: swipe row · desktop: grid */}
      <ul
        className={`-mx-2 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-2 pb-4 pt-8 [scrollbar-width:none] sm:gap-4 md:mt-8 lg:mx-0 lg:grid lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0 ${
          c.cards.length >= 4 ? 'lg:grid-cols-4' : c.cards.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
        }`}
      >
        {c.cards.map((d) => (
          <li key={d.id} className="w-[78%] shrink-0 snap-start sm:w-[46%] md:w-[38%] lg:w-auto">
            <article
              className="group relative isolate flex aspect-[3/4] h-full w-full flex-col items-center justify-center overflow-hidden rounded-[22px] px-4 text-center shadow-[0_18px_30px_-18px_rgba(0,0,0,0.5)] transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_28px_40px_-18px_rgba(0,0,0,0.6)]"
              style={{ background: `linear-gradient(160deg, ${d.bgFrom} 0%, ${d.bgTo} 100%)`, color: d.ink }}
            >
              <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 flex select-none flex-col justify-between py-2 font-heading font-black uppercase leading-[0.85]">
                {d.watermark.map((w, k) => (
                  <span key={k} className="whitespace-nowrap text-[104px] text-black opacity-[0.1] sm:text-[118px]" style={{ transform: `translateX(${k % 2 === 0 ? '-8%' : '12%'})` }}>
                    {w}
                  </span>
                ))}
              </div>
              <span className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_20%,rgba(255,255,255,0.22),transparent_60%)]" />

              <div className="flex flex-col items-center">
                {d.blocks.map((b) => <Block key={b.id} b={b} card={d} coupons={coupons} preview={preview} />)}
              </div>

              <span className="absolute bottom-3 right-3 text-[9px] font-bold uppercase tracking-widest opacity-60 [writing-mode:vertical-rl]">LazzatBits</span>
            </article>
          </li>
        ))}
      </ul>
    </section>
  )
}
