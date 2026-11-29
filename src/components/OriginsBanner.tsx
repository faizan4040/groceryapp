'use client'

import React, { useState } from 'react'
import Link from 'next/link'

type Deal = {
  id: string
  bg: string
  ink: string // main text colour
  accent: string // highlight text colour
  chipText: string // coupon code colour on the white chip
  watermark: string[] // 3 big faded lines behind the text
  body: React.ReactNode
}

/* ─────────────────────────────────────────────
   Copyable coupon chip (white box, like the reference)
   ───────────────────────────────────────────── */
function CodeChip({ code, color, size = 'md' }: { code: string; color: string; size?: 'md' | 'lg' }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard blocked — ignore */
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy coupon code ${code}`}
      className={`group/chip relative inline-flex cursor-pointer items-center gap-1.5 bg-white font-semibold text-neutral-900 shadow-[0_6px_14px_-6px_rgba(0,0,0,0.45)] transition hover:-translate-y-0.5 active:scale-95 ${
        size === 'lg' ? 'px-5 py-1.5 text-[26px]' : 'px-4 py-1 text-[19px]'
      }`}
    >
      <span className="font-medium opacity-80">Code:</span>
      <span className="font-black tracking-wide" style={{ color }}>{code}</span>
      <span
        className={`pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-neutral-950 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white transition ${
          copied ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 group-hover/chip:opacity-100 group-hover/chip:translate-y-0'
        }`}
      >
        {copied ? 'Copied ✓' : 'Tap to copy'}
      </span>
    </button>
  )
}

const DEALS: Deal[] = [
  /* 1 — turmeric gold */
  {
    id: 'bogo',
    bg: 'linear-gradient(160deg,#FFB800 0%,#F59E0B 100%)',
    ink: '#1A1100',
    accent: '#fff',
    chipText: '#C2410C',
    watermark: ['MASALA', 'SALE', 'MASALA'],
    body: (
      <>
        <p className="font-heading text-[34px] font-extrabold uppercase leading-none sm:text-[38px]">Buy 1, Get 1</p>
        <p className="mt-1 font-heading text-[86px] font-black uppercase leading-[0.9] text-white drop-shadow-[0_4px_0_rgba(0,0,0,0.12)] sm:text-[96px]">Free</p>
        <div className="mt-3"><CodeChip code="BOGO" color="#C2410C" size="lg" /></div>
        <p className="mt-6 text-lg font-extrabold uppercase leading-tight">Extra 5% off</p>
        <p className="text-base font-light leading-tight">for first-time app users</p>
      </>
    ),
  },

  /* 2 — lal mirch red */
  {
    id: 'b2g1',
    bg: 'linear-gradient(160deg,#E11D2E 0%,#B3121B 100%)',
    ink: '#fff',
    accent: '#FFD23F',
    chipText: '#B3121B',
    watermark: ['LAL', 'MIRCH', 'LAL'],
    body: (
      <>
        <p className="text-[27px] font-light leading-none sm:text-[30px]">Buy 2, Get 1</p>
        <p className="mt-1 font-heading text-[86px] font-black uppercase leading-[0.9] sm:text-[96px]">Free</p>
        <div className="mt-2"><CodeChip code="B2G1" color="#B3121B" /></div>

        <p className="mt-9 text-[27px] font-light leading-none sm:text-[30px]">Buy 1 &amp; Get</p>
        <p className="mt-1 font-heading text-[58px] font-black uppercase leading-[0.95] sm:text-[64px]" style={{ color: '#FFD23F' }}>50% off</p>
        <p className="text-sm font-light">on the 2<sup>nd</sup> pack</p>
        <div className="mt-2"><CodeChip code="B1G50" color="#B3121B" /></div>
      </>
    ),
  },

  /* 3 — cardamom green */
  {
    id: 'final',
    bg: 'linear-gradient(160deg,#17704D 0%,#0F4C35 100%)',
    ink: '#fff',
    accent: '#FFD166',
    chipText: '#0F4C35',
    watermark: ['FRESH', 'FLAVOUR', 'FRESH'],
    body: (
      <>
        <p className="font-heading text-[40px] font-black uppercase leading-[0.9] sm:text-[44px]">The final</p>
        <p className="font-hand -mt-1 -rotate-3 text-[56px] leading-none sm:text-[62px]" style={{ color: '#FFD166' }}>Call</p>

        <p className="mt-6 text-sm font-extrabold uppercase tracking-wider sm:text-base">All masalas at flat</p>
        <p className="font-heading text-[84px] font-black leading-[0.95] sm:text-[92px]">₹99</p>

        <Link
          href="/#shop"
          className="mt-3 inline-flex w-full max-w-[250px] items-center justify-center gap-2 bg-white py-3 text-lg font-light text-neutral-900 transition hover:bg-neutral-950 hover:text-white"
        >
          Shop <b className="font-black">Now</b> <span aria-hidden>▸</span>
        </Link>
        <p className="mt-6 text-[10px] font-bold">Opened packs can&apos;t be returned. *T&amp;C apply</p>
      </>
    ),
  },

  /* 4 — garam masala maroon */
  {
    id: 'winter',
    bg: 'linear-gradient(160deg,#6B1D22 0%,#3D0E12 100%)',
    ink: '#fff',
    accent: '#F5B700',
    chipText: '#6B1D22',
    watermark: ['GARAM', 'MASALA', 'GARAM'],
    body: (
      <>
        <p className="text-[17px] font-light sm:text-lg">Winter flavours. Warmer prices.</p>

        <p className="mt-3 text-[30px] font-light leading-none sm:text-[33px]">
          Buy 1, Get 1 <b className="font-black">FREE</b>
        </p>
        <div className="mt-1.5"><CodeChip code="BOGO" color="#6B1D22" /></div>

        <p className="mt-4 text-[30px] font-light leading-none sm:text-[33px]">
          Buy 2, Get 1 <b className="font-black">FREE</b>
        </p>
        <div className="mt-1.5"><CodeChip code="B2G1" color="#6B1D22" /></div>

        <Link
          href="/#shop"
          className="mt-5 inline-flex w-full max-w-[250px] items-center justify-center bg-white py-2.5 text-lg font-semibold text-neutral-900 transition hover:bg-amber-400"
        >
          Add to cart
        </Link>
      </>
    ),
  },
]

export default function SpiceDeals() {
  return (
    <section id="deals" className="mx-auto w-[95%] max-w-[1600px] scroll-mt-32 px-2 pt-16 md:pt-24" aria-labelledby="deals-title">
      <div className="flex items-end justify-between gap-4">
        <h2 id="deals-title" data-anim="lines" className="font-heading text-[30px] font-extrabold leading-none tracking-tight text-neutral-900 sm:text-[42px] md:text-[48px]">
          Masala Deals
        </h2>
        <p className="hidden text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500 sm:block">Limited time · Tap a code to copy</p>
      </div>

      {/* mobile: swipe row · desktop: 4-up grid */}
      <ul
        className="-mx-2 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-2 pb-4 sm:gap-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0 md:mt-8"
        style={{ scrollbarWidth: 'none' }}
      >
        {DEALS.map((d) => (
          <li key={d.id} data-anim="up" className="w-[78%] shrink-0 snap-start sm:w-[46%] md:w-[38%] lg:w-auto">
            <article
              className="group relative isolate flex aspect-[3/4] h-full w-full flex-col items-center justify-center overflow-hidden rounded-[22px] px-4 text-center shadow-[0_18px_30px_-18px_rgba(0,0,0,0.5)] transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_28px_40px_-18px_rgba(0,0,0,0.6)]"
              style={{ background: d.bg, color: d.ink }}
            >
              {/* giant faded watermark lines (no images) */}
              <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 flex select-none flex-col justify-between py-2 font-heading font-black uppercase leading-[0.85]">
                {d.watermark.map((w, k) => (
                  <span
                    key={k}
                    className="whitespace-nowrap text-[104px] opacity-[0.1] transition-transform duration-[900ms] ease-out sm:text-[118px]"
                    style={{ color: '#000', transform: `translateX(${k % 2 === 0 ? '-8%' : '12%'})` }}
                  >
                    {w}
                  </span>
                ))}
              </div>

              {/* soft light */}
              <span className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_20%,rgba(255,255,255,0.22),transparent_60%)]" />

              <div className="flex flex-col items-center">{d.body}</div>

              {/* tiny tag, bottom-right */}
              <span className="absolute bottom-3 right-3 text-[9px] font-bold uppercase tracking-widest opacity-60 [writing-mode:vertical-rl]">LazzatBits</span>
            </article>
          </li>
        ))}
      </ul>
    </section>
  )
}