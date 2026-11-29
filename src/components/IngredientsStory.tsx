'use client'

import React, { useCallback, useRef, useState } from 'react'
import Link from 'next/link'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import {
  ArrowRight, Award, ChevronLeft, ChevronRight, Flame, FlaskConical, Gem, Heart, Leaf, Pause, Play, ShieldCheck, Sparkles, Sprout, Truck,
} from 'lucide-react'
import { DEFAULT_STORY, type StoryConfig } from '@/lib/ingredientsStory'
import type { PromoIcon } from '@/lib/promoBanner'

const ICON: Record<PromoIcon, React.ElementType> = {
  leaf: Leaf, shield: ShieldCheck, gem: Gem, flame: Flame, award: Award,
  truck: Truck, heart: Heart, sparkles: Sparkles, sprout: Sprout, flask: FlaskConical,
}

gsap.registerPlugin(useGSAP, ScrollTrigger)

/* ───────────────────────── component ───────────────────────── */

/** "Real spices, real process" story block with an auto-playing spice slider — sits on top of the footer. */
export default function IngredientsStory({ config = DEFAULT_STORY, preview = false }: { config?: StoryConfig; preview?: boolean }) {
  const SPICES = config.spices
  const N = SPICES.length
  const DURATION = config.duration
  const scope = useRef<HTMLElement>(null)
  const [rawIndex, setIndex] = useState(0)
  const index = Math.min(rawIndex, N - 1)
  const [manualPause, setManualPause] = useState(false)

  const prevRef = useRef(0)
  const dirRef = useRef(1)
  const tlRef = useRef<gsap.core.Timeline | null>(null)
  const progressRef = useRef<gsap.core.Tween | null>(null)
  const hoverRef = useRef(false)
  const visibleRef = useRef(false)
  const manualRef = useRef(false)
  const dragX = useRef<number | null>(null)

  /** play the progress bar only when on screen, not hovered and not paused by the user */
  const syncPlayback = useCallback(() => {
    const p = progressRef.current
    if (!p) return
    if (visibleRef.current && !hoverRef.current && !manualRef.current) p.resume()
    else p.pause()
  }, [])

  const go = useCallback((target: number, dir?: number) => {
    setIndex((cur) => {
      const next = (target + N) % N
      if (next === cur) return cur
      dirRef.current = dir ?? (next > cur ? 1 : -1)
      return next
    })
  }, [N])

  const next = useCallback(() => setIndex((i) => { dirRef.current = 1; return (Math.min(i, N - 1) + 1) % N }), [N])
  const prev = useCallback(() => setIndex((i) => { dirRef.current = -1; return (Math.min(i, N - 1) - 1 + N) % N }), [N])

  /* one-time setup: entrance reveal, ambient motion, visibility tracking */
  useGSAP(() => {
    const mm = gsap.matchMedia()

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('[data-word]', {
        yPercent: 110, rotate: 4, duration: 1, ease: 'power4.out', stagger: 0.08,
        scrollTrigger: { trigger: '[data-headline]', start: 'top 85%' },
      })
      gsap.from('[data-reveal]', {
        y: 30, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.1,
        scrollTrigger: { trigger: '[data-headline]', start: 'top 80%' },
      })
      gsap.from('[data-promise]', {
        y: 24, autoAlpha: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08,
        scrollTrigger: { trigger: '[data-promises]', start: 'top 90%' },
      })
      gsap.from('[data-stage]', {
        scale: 0.92, autoAlpha: 0, duration: 1.1, ease: 'expo.out',
        scrollTrigger: { trigger: '[data-stage]', start: 'top 85%' },
      })
      gsap.from('[data-thumb]', {
        y: 20, autoAlpha: 0, duration: 0.5, ease: 'back.out(2)', stagger: 0.05,
        scrollTrigger: { trigger: '[data-thumbs]', start: 'top 95%' },
      })
      gsap.to('[data-ring]', { rotate: 360, duration: 40, ease: 'none', repeat: -1 })
      gsap.to('[data-ring-rev]', { rotate: -360, duration: 60, ease: 'none', repeat: -1 })
      gsap.to('[data-float-a]', { y: -14, rotate: 8, duration: 3.2, yoyo: true, repeat: -1, ease: 'sine.inOut' })
      gsap.to('[data-float-b]', { y: 12, rotate: -10, duration: 3.8, yoyo: true, repeat: -1, ease: 'sine.inOut' })
    })

    ScrollTrigger.create({
      trigger: '[data-stage]',
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => { visibleRef.current = self.isActive; syncPlayback() },
    })
  }, { scope })

  /* slide change: animate out → in, then restart the progress bar */
  useGSAP(() => {
    const from = prevRef.current
    const to = index
    const slides = gsap.utils.toArray<HTMLElement>('[data-slide]')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    tlRef.current?.progress(1)

    if (from !== to && slides[from] && slides[to]) {
      const out = slides[from]
      const inn = slides[to]
      const d = dirRef.current
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tlRef.current = tl

      tl.to('[data-stage-bg]', { backgroundColor: SPICES[to].bg, duration: reduce ? 0.01 : 0.9, ease: 'power2.inOut' }, 0)

      if (reduce) {
        tl.set(out, { autoAlpha: 0 }).set(inn, { autoAlpha: 1 })
        tl.set(inn.querySelectorAll('[data-img],[data-mark],[data-txt],[data-heat]'), { clearProps: 'all' })
      } else {
        tl.to(out.querySelector('[data-img]'), { xPercent: -45 * d, rotate: -28 * d, scale: 0.55, autoAlpha: 0, duration: 0.55, ease: 'power2.in' }, 0)
          .to(out.querySelector('[data-mark]'), { xPercent: -12 * d, autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, 0)
          .to(out.querySelectorAll('[data-txt]'), { y: -18, autoAlpha: 0, duration: 0.3, stagger: 0.03, ease: 'power2.in' }, 0)
          .set(out, { autoAlpha: 0 })
          .set(inn, { autoAlpha: 1 }, 0.3)
          .fromTo(inn.querySelector('[data-img]'),
            { xPercent: 45 * d, rotate: 32 * d, scale: 0.55, autoAlpha: 0 },
            { xPercent: 0, rotate: 0, scale: 1, autoAlpha: 1, duration: 1.05, ease: 'back.out(1.5)' }, 0.32)
          .fromTo(inn.querySelector('[data-mark]'),
            { xPercent: 12 * d, autoAlpha: 0 },
            { xPercent: 0, autoAlpha: 1, duration: 0.9 }, 0.35)
          .fromTo(inn.querySelectorAll('[data-txt]'),
            { y: 26, autoAlpha: 0 },
            { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.07 }, 0.5)
          .fromTo(inn.querySelectorAll('[data-heat]'),
            { scale: 0, rotate: -30 },
            { scale: 1, rotate: 0, duration: 0.35, stagger: 0.05, ease: 'back.out(3)' }, 0.8)
      }
    }
    else if (slides[to]) {
      // first run or the list changed: just show the current slide
      slides.forEach((el, i) => gsap.set(el, { autoAlpha: i === to ? 1 : 0 }))
      gsap.set('[data-stage-bg]', { backgroundColor: SPICES[to].bg })
    }
    prevRef.current = to

    progressRef.current?.kill()
    progressRef.current = gsap.fromTo('[data-progress]', { scaleX: 0 }, {
      scaleX: 1, duration: DURATION, ease: 'none', paused: true,
      onComplete: next,
    })
    syncPlayback()
  }, { scope, dependencies: [index, N, DURATION] })

  const togglePause = () => {
    manualRef.current = !manualRef.current
    setManualPause(manualRef.current)
    syncPlayback()
  }

  const s = SPICES[index]
  const btn = (href: string, cls: string, style: React.CSSProperties, children: React.ReactNode) =>
    preview ? <span className={cls} style={style}>{children}</span> : <Link href={href} className={cls} style={style}>{children}</Link>

  return (
    <section ref={scope} className={`relative overflow-hidden isolate ${preview ? '' : 'mt-16 md:mt-24'}`} style={{ backgroundColor: config.bgColor }} aria-labelledby="ingredients-title">
      {/* soft background glow */}
      <div aria-hidden className="pointer-events-none absolute -left-40 top-10 -z-10 h-[520px] w-[520px] rounded-full bg-[#F7D9A8]/60 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-32 bottom-0 -z-10 h-[420px] w-[420px] rounded-full bg-[#F3B9A0]/40 blur-3xl" />

      <div className="mx-auto grid w-[95%] max-w-[1500px] items-stretch gap-10 px-2 py-12 md:py-16 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-14">
        {/* ── left: story — top lines up with the slider, promises line up with its bottom ── */}
        <div className="flex flex-col lg:pb-[80px]">
          <p data-reveal className="inline-flex items-center gap-2 rounded-full border border-[#6B1214]/15 bg-white/70 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#6B1214]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E4553A]" /> {config.eyebrow}
          </p>

          <h2 id="ingredients-title" data-headline className="mt-4 font-serif text-[40px] leading-[0.95] tracking-tight sm:text-[52px] xl:text-[62px]">
            {[
              config.line1.split(' ').filter(Boolean).map((w) => ({ w, hi: false })),
              [...config.line2.split(' ').filter(Boolean).map((w) => ({ w, hi: false })), ...config.highlight.split(' ').filter(Boolean).map((w) => ({ w, hi: true }))],
            ].filter((l) => l.length).map((line, li) => (
              <span key={li} className="block">
                {line.map(({ w, hi }, wi) => (
                  <React.Fragment key={wi}>
                  {wi > 0 && ' '}
                  <span className="inline-block overflow-hidden pb-[0.08em] pr-[0.06em] align-bottom">
                    <span
                      data-word
                      className={`inline-block ${hi ? 'bg-clip-text italic text-transparent' : ''}`}
                      style={hi ? { backgroundImage: `linear-gradient(90deg, ${config.gradFrom}, ${config.gradTo})` } : { color: config.headColor }}
                    >
                      {w}
                    </span>
                  </span>
                  </React.Fragment>
                ))}
              </span>
            ))}
          </h2>

          {config.text && <p data-reveal className="mt-5 max-w-md text-[15px] leading-relaxed text-neutral-700">{config.text}</p>}

          <div data-reveal className="mt-7 flex flex-wrap items-center gap-3">
            {btn(config.primary.href, 'group inline-flex items-center gap-2.5 rounded-full py-3 pl-6 pr-5 font-semibold text-white shadow-lg transition hover:brightness-110', { backgroundColor: config.buttonColor },
              <>{config.primary.label} <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" /></>)}
            {config.secondary && btn(config.secondary.href, 'inline-flex items-center rounded-full border px-6 py-3 font-semibold transition hover:bg-white', { color: config.buttonColor, borderColor: `${config.buttonColor}40` }, config.secondary.label)}
          </div>

          {config.promises.length > 0 && <ul data-promises className="mt-8 grid grid-cols-2 gap-3 lg:mt-auto lg:pt-8">
            {config.promises.map(({ icon, title, text }) => { const Icon = ICON[icon] ?? Leaf; return (
              <li key={title} data-promise className="flex items-start gap-3 rounded-2xl border border-[#6B1214]/10 bg-white/70 p-3 backdrop-blur-sm sm:p-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[#F4C9A8]" style={{ backgroundColor: config.buttonColor }}>
                  <Icon size={18} strokeWidth={1.6} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-neutral-900">{title}</span>
                  <span className="block text-xs leading-snug text-neutral-500">{text}</span>
                </span>
              </li>
            ) })}
          </ul>}
        </div>

        {/* ── right: auto slider ────────────────────────── */}
        <div
          onMouseEnter={() => { hoverRef.current = true; syncPlayback() }}
          onMouseLeave={() => { hoverRef.current = false; syncPlayback() }}
          aria-roledescription="carousel"
          aria-label="Our spices"
        >
          <div
            data-stage
            className="@container relative h-[400px] touch-pan-y select-none overflow-hidden rounded-[28px] shadow-[0_40px_70px_-35px_rgba(60,15,5,0.6)] sm:h-[460px] lg:h-[520px] xl:h-[540px] lg:rounded-[40px]"
            onPointerDown={(e) => { dragX.current = e.clientX }}
            onPointerUp={(e) => {
              if (dragX.current === null) return
              const dx = e.clientX - dragX.current
              dragX.current = null
              if (Math.abs(dx) > 50) (dx < 0 ? next : prev)()
            }}
          >
            {/* colour + light */}
            <div data-stage-bg className="absolute inset-0" style={{ backgroundColor: SPICES[0].bg }} />
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_60%_40%,rgba(255,255,255,0.45),transparent_55%)]" />
            <div aria-hidden className="absolute inset-0 opacity-[0.12] mix-blend-overlay bg-[repeating-radial-gradient(circle_at_30%_20%,#000_0_1px,transparent_1px_4px)]" />

            {/* rotating rings */}
            <div aria-hidden data-ring className="absolute left-1/2 top-[38%] h-[64%] aspect-square -translate-x-1/2 -translate-y-1/2 sm:top-[42%] rounded-full border-2 border-dashed border-white/40" />
            <div aria-hidden data-ring-rev className="absolute left-1/2 top-[38%] h-[46%] aspect-square -translate-x-1/2 -translate-y-1/2 sm:top-[42%] rounded-full border border-white/50">
              <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-white/80" />
            </div>

            {/* slides */}
            {SPICES.map((sp, i) => (
              <div
                key={sp.name}
                data-slide
                aria-hidden={i !== index}
                className={`absolute inset-0 ${i === 0 ? '' : 'invisible opacity-0'}`}
              >
                {/* big faded name — wrapper centres it, inner span is what GSAP animates */}
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-5 flex justify-center px-[4%] sm:top-6">
                  <span
                    data-mark
                    className="block whitespace-nowrap font-display font-extrabold uppercase leading-none tracking-tighter text-white/35 [text-shadow:0_2px_20px_rgba(0,0,0,0.08)]"
                    style={{ fontSize: `min(112px, ${(150 / Math.max(sp.name.length, 4)).toFixed(1)}cqw)` }}
                  >
                    {sp.name}
                  </span>
                </div>

                {/* product image — fits inside the free area above the info card, always centred */}
                <div className="pointer-events-none absolute inset-x-0 top-[16%] bottom-[40%] flex items-center justify-center sm:bottom-[32%]">
                  <div data-img className="flex h-full w-[64%] max-w-[360px] items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sp.img}
                      alt={sp.name}
                      loading={i === 0 ? 'eager' : 'lazy'}
                      className="max-h-full max-w-full object-contain drop-shadow-[0_30px_30px_rgba(0,0,0,0.35)]"
                    />
                  </div>
                </div>

                {/* info card */}
                <div className="absolute inset-x-4 bottom-4 rounded-3xl bg-white/85 p-4 shadow-xl backdrop-blur-md sm:inset-x-auto sm:left-5 sm:bottom-5 sm:w-[310px] sm:p-4">
                  <p data-txt className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: sp.ink }}>{sp.local}</p>
                  <h3 data-txt className="mt-1 font-serif text-3xl leading-none text-neutral-950 sm:text-[34px]">{sp.name}</h3>
                  <div data-txt className="mt-3 flex flex-wrap gap-1.5">
                    {sp.notes.map((n) => (
                      <span key={n} className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ backgroundColor: `${sp.bg}55`, color: sp.ink }}>{n}</span>
                    ))}
                  </div>
                  <div data-txt className="mt-3 flex items-center justify-between gap-3 border-t border-black/5 pt-3">
                    <span className="min-w-0 text-xs text-neutral-600">
                      <span className="font-semibold text-neutral-900">Best in:</span> {sp.pairs}
                    </span>
                    <span className="flex shrink-0 items-center gap-0.5" aria-label={`Heat ${sp.heat} of 5`}>
                      {Array.from({ length: 5 }, (_, h) => (
                        <Flame key={h} data-heat size={14} className={h < sp.heat ? 'fill-[#E4553A] text-[#E4553A]' : 'text-neutral-300'} />
                      ))}
                    </span>
                  </div>
                </div>
              </div>
            ))}

            {/* floating accents */}
            <span aria-hidden data-float-a className="absolute right-[9%] top-[22%] h-5 w-5 rounded-full bg-white/60" />
            <span aria-hidden data-float-b className="absolute left-[10%] top-[34%] h-3 w-3 rounded-full bg-white/70" />

            {/* controls */}
            <div className="absolute right-4 top-4 flex items-center gap-2 sm:right-6 sm:top-6">
              <span className="mr-1 rounded-full bg-black/20 px-3 py-1.5 font-display text-xs font-bold text-white backdrop-blur">
                {String(index + 1).padStart(2, '0')} <span className="opacity-60">/ {String(N).padStart(2, '0')}</span>
              </span>
              <button onClick={togglePause} aria-label={manualPause ? 'Play slideshow' : 'Pause slideshow'} className="grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-white/85 text-neutral-900 shadow transition hover:bg-white">
                {manualPause ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
              </button>
            </div>
            <div className="absolute bottom-6 right-6 hidden items-center gap-2 sm:flex">
              <button onClick={prev} aria-label="Previous spice" className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-white/85 text-neutral-900 shadow transition hover:bg-neutral-950 hover:text-white">
                <ChevronLeft size={18} />
              </button>
              <button onClick={next} aria-label="Next spice" className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-white/85 text-neutral-900 shadow transition hover:bg-neutral-950 hover:text-white">
                <ChevronRight size={18} />
              </button>
            </div>

            {/* progress */}
            <div className="absolute inset-x-0 bottom-0 h-1 bg-black/10">
              <span data-progress className="block h-full origin-left scale-x-0 bg-white/90" />
            </div>
          </div>

          {/* thumbnails */}
          <div data-thumbs className="mt-4 flex h-[64px] items-center gap-2 overflow-x-auto px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:justify-center" role="tablist" aria-label="Choose a spice">
            {SPICES.map((sp, i) => (
              <button
                key={sp.name}
                data-thumb
                role="tab"
                aria-selected={i === index}
                aria-label={sp.name}
                onClick={() => go(i)}
                className={`group relative grid h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-xl transition-all duration-300 ${
                  i === index ? 'scale-110 ring-2 ring-[#4A0A0C] ring-offset-2 ring-offset-[#FBF3E6]' : 'opacity-70 hover:opacity-100'
                }`}
                style={{ backgroundColor: sp.bg }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sp.img} alt="" className="h-9 w-9 object-contain transition-transform group-hover:scale-110" />
              </button>
            ))}
          </div>
          <p className="sr-only" aria-live="polite">{`${s.name}, ${s.local}`}</p>
        </div>
      </div>
    </section>
  )
}
