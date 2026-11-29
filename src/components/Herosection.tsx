'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import { getSocket } from '@/lib/socket'
import Ninja from './Ninja'
import { DEFAULT_BANNER, slideBackground, type HeroBanner } from '@/lib/heroSlides'

gsap.registerPlugin(useGSAP)

export type HeroProduct = { _id: string; name: string; image: string }



type HeroProps = {
  products?: HeroProduct[]
  /** slides + timing; defaults to the built-in banner */
  banner?: HeroBanner
  /** controlled slide index (admin preview) */
  activeIndex?: number
  onIndexChange?: (i: number) => void
  autoplay?: boolean
  /** preview mode: links don't navigate, no live-tracking socket */
  preview?: boolean
}

export default function HomeHero({ products = [], banner = DEFAULT_BANNER, activeIndex, onIndexChange, autoplay = true, preview = false }: HeroProps) {
  const SLIDES = banner.slides
  const N = SLIDES.length
  const DURATION = banner.duration
  const scope = useRef<HTMLElement>(null)
  const prevRef = useRef(-1)
  const timer = useRef<gsap.core.Tween | null>(null)
  const [internal, setInternal] = useState(0)
  const index = Math.min(Math.max(activeIndex ?? internal, 0), N - 1)
  const indexRef = useRef(index)
  const { userData } = useSelector((s: RootState) => s.user)

  useEffect(() => { indexRef.current = index }, [index])

  // keep the live-tracking socket identity that the old hero set up
  useEffect(() => {
    if (preview || !userData?._id) return
    const socket = getSocket()
    socket.emit('identity', userData._id)
  }, [userData, preview])

  const go = useCallback((i: number) => {
    const n = ((i % N) + N) % N
    if (onIndexChange) onIndexChange(n)
    else setInternal(n)
  }, [N, onIndexChange])
  const next = useCallback(() => go(indexRef.current + 1), [go])
  const prev = useCallback(() => go(indexRef.current - 1), [go])

  /* slide change: transition + entry animation + autoplay progress */
  useGSAP(
    () => {
      const root = scope.current!
      const q = gsap.utils.selector(root)
      const slides = q('[data-slide]') as HTMLElement[]
      const cur = slides[index]
      const old = prevRef.current >= 0 && prevRef.current !== index ? slides[prevRef.current] ?? null : null
      const first = prevRef.current < 0
      prevRef.current = index

      gsap.set(slides, { autoAlpha: 0, zIndex: 0 })
      if (old) gsap.set(old, { autoAlpha: 1, zIndex: 1 })
      gsap.set(cur, { autoAlpha: 1, zIndex: 2 })

      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const c = gsap.utils.selector(cur)
        const tl = gsap.timeline({ defaults: { ease: 'power4.out' } })

        if (!first) {
          tl.fromTo(cur, { clipPath: 'circle(0% at 78% 55%)' }, { clipPath: 'circle(150% at 78% 55%)', duration: 1.1, ease: 'power3.inOut', clearProps: 'clipPath' }, 0)
          if (old) tl.to(old, { autoAlpha: 0, duration: 0.3, delay: 0.9 }, 0)
        }
        const t0 = first ? 0 : 0.35
        tl.from(c('[data-watermark]'), { xPercent: 12, autoAlpha: 0, duration: 1.4 }, t0)
          .from(c('[data-blob]'), { scale: 0.2, autoAlpha: 0, duration: 1.1, ease: 'back.out(1.5)' }, t0)
          .from(c('[data-hero-img]'), { scale: 0.4, rotate: -35, autoAlpha: 0, y: 80, duration: 1.1, ease: 'back.out(1.6)' }, t0 + 0.1)
          .from(c('[data-float]'), { scale: 0, rotate: () => gsap.utils.random(-120, 120), autoAlpha: 0, duration: 0.9, stagger: 0.1, ease: 'back.out(1.8)' }, t0 + 0.25)
          .from(c('[data-tag]'), { y: 20, autoAlpha: 0, duration: 0.6 }, t0)
          .from(c('[data-line]'), { yPercent: 115, duration: 0.9, stagger: 0.09 }, t0 + 0.1)
          .from(c('[data-fade]'), { y: 24, autoAlpha: 0, duration: 0.7, stagger: 0.08 }, t0 + 0.45)

        // gentle idle float on product art
        gsap.to(c('[data-hero-img]'), { y: -14, rotate: 2, duration: 2.6, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1.4 })
        return () => { tl.kill() }
      })
      mm.add('(prefers-reduced-motion: reduce)', () => { gsap.set(cur, { autoAlpha: 1 }) })

      // autoplay progress on the active dot
      const bars = q('[data-progress]')
      gsap.set(bars, { scaleX: 0 })
      timer.current?.kill()
      timer.current = autoplay && N > 1
        ? gsap.fromTo(bars[index], { scaleX: 0 }, { scaleX: 1, duration: DURATION, ease: 'none', onComplete: next })
        : null
      if (!timer.current && bars[index]) gsap.set(bars[index], { scaleX: 1 })

      return () => { timer.current?.kill(); mm.revert() }
    },
    { scope, dependencies: [index, N, autoplay, DURATION] },
  )

  /* mouse parallax + pause on hover (bound once) */
  useGSAP(
    () => {
      const root = scope.current!
      const onMove = (e: PointerEvent) => {
        const r = root.getBoundingClientRect()
        const nx = (e.clientX - r.left) / r.width - 0.5
        const ny = (e.clientY - r.top) / r.height - 0.5
        root.querySelectorAll<HTMLElement>('[data-depth]').forEach((el) => {
          const d = Number(el.dataset.depth)
          gsap.to(el, { x: nx * 46 * d, y: ny * 32 * d, duration: 0.9, ease: 'power3.out', overwrite: 'auto' })
        })
      }
      const pause = () => timer.current?.pause()
      const play = () => timer.current?.play()
      root.addEventListener('pointermove', onMove)
      root.addEventListener('pointerenter', pause)
      root.addEventListener('pointerleave', play)
      return () => {
        root.removeEventListener('pointermove', onMove)
        root.removeEventListener('pointerenter', pause)
        root.removeEventListener('pointerleave', play)
      }
    },
    { scope },
  )

  /* ninja idle bounce */
  useGSAP(
    () => {
      gsap.fromTo('[data-ninja]', { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, delay: 1, ease: 'back.out(1.8)' })
      gsap.to('[data-ninja]', { y: -8, duration: 1.4, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 2 })
    },
    { scope },
  )

  return (
    <section ref={scope} onClickCapture={preview ? (e) => { if ((e.target as HTMLElement).closest('a')) e.preventDefault() } : undefined} aria-roledescription="carousel" aria-label="LazzatBits featured spices" className="relative bg-[#F6F4F0] px-3 pt-3 pb-4 sm:px-6 sm:pt-5 sm:pb-6 lg:px-10">
      {/* rounded premium frame — every corner curved */}
      <div className="relative isolate overflow-hidden rounded-[28px] sm:rounded-[44px] h-[620px] sm:h-[min(80svh,680px)] sm:min-h-[560px] shadow-[0_30px_60px_-25px_rgba(0,0,0,0.45)] ring-1 ring-black/5">
        {SLIDES.map((s, i) => (
          <article
            key={s.id}
            data-slide
            aria-hidden={i !== index}
            aria-label={`${i + 1} of ${N}`}
            className="absolute inset-0 invisible"
            style={{ background: slideBackground(s.bg), color: s.ink }}
          >
            {/* soft light + grain */}
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_40%,rgba(255,255,255,0.28),transparent_60%)]" />
            <div className="pointer-events-none absolute inset-0 opacity-[0.07] mix-blend-overlay [background-image:url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22120%22 height=%22120%22><filter id=%22n%22><feTurbulence baseFrequency=%220.9%22/></filter><rect width=%22120%22 height=%22120%22 filter=%22url(%23n)%22/></svg>')]" />

            {/* giant watermark word */}
            <div
              data-watermark
              className="pointer-events-none select-none absolute -right-6 top-1/2 -translate-y-1/2 font-heading font-black uppercase leading-none text-[34vw] sm:text-[22vw] whitespace-nowrap opacity-[0.09]"
              style={{ color: s.ink === '#111' ? '#000' : '#000' }}
            >
              {s.watermark}
            </div>

            <div className="relative flex h-full flex-col sm:flex-row">
              {/* ── copy ── */}
              <div className="relative z-10 flex flex-1 flex-col justify-center px-6 pt-9 sm:w-[54%] sm:flex-none sm:px-14 sm:pt-0 lg:pl-20">
                <span data-tag className="mb-4 inline-flex w-fit items-center gap-2 rounded-full bg-black/15 px-3.5 py-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-[0.18em] backdrop-blur-sm ring-1 ring-white/25">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.accent === '#111' ? '#fff' : s.accent }} />
                  {s.tag}
                </span>

                <h2 className="font-heading uppercase leading-[0.95] text-[34px] sm:text-[52px] lg:text-[66px]">
                  {s.lines.map((l, li) => (
                    <span key={li} className="block overflow-hidden pb-1">
                      <span data-line className="block">{l}</span>
                    </span>
                  ))}
                  <span className="block overflow-hidden pb-1">
                    <span data-line className="block" style={{ color: s.accent }}>{s.highlight}</span>
                  </span>
                </h2>

                <p data-fade className="mt-4 max-w-md text-sm sm:text-base leading-relaxed opacity-85">{s.text}</p>

                {s.code && (
                  <div data-fade className="mt-4 inline-flex w-fit items-center gap-3 rounded-2xl bg-white px-4 py-2 shadow-lg">
                    <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{s.code.label}:</span>
                    <span className="font-heading text-xl sm:text-2xl font-black tracking-wide text-[#E5006D]">{s.code.code}</span>
                  </div>
                )}

                <div data-fade className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    href={s.cta.href}
                    className="group inline-flex items-center gap-2 rounded-full bg-neutral-950 px-6 py-3.5 text-xs sm:text-sm font-bold uppercase tracking-wider text-white shadow-[0_12px_24px_-8px_rgba(0,0,0,0.6)] transition hover:-translate-y-0.5 hover:bg-white hover:text-neutral-950"
                  >
                    {s.cta.label}
                    <span className="transition-transform group-hover:translate-x-1">▸</span>
                  </Link>
                  {s.cta2 && (
                    <Link
                      href={s.cta2.href}
                      className="inline-flex items-center gap-2 rounded-full border-2 border-current px-6 py-3 text-xs sm:text-sm font-bold uppercase tracking-wider transition hover:bg-white hover:text-neutral-950 hover:border-white"
                    >
                      {s.cta2.label}
                    </Link>
                  )}
                </div>
              </div>

              {/* ── visual ── */}
              <div className="relative h-[250px] sm:h-auto sm:flex-1">
                {/* Centring lives on the outer wrappers; the parallax (GSAP x/y) only moves the
                    inner [data-depth] element, so it can never cancel the centring. */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div data-depth="0.5">
                    <div data-blob className="h-[220px] w-[220px] sm:h-[400px] sm:w-[400px] lg:h-[460px] lg:w-[460px] rounded-full bg-white/25 ring-1 ring-white/40 backdrop-blur-[2px]" />
                  </div>
                </div>

                <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 py-6 sm:px-10 sm:py-12">
                  <div data-depth="1" className="flex h-full w-[70%] max-w-[440px] items-center justify-center sm:w-[64%]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img data-hero-img src={s.hero} alt="" className="max-h-full w-auto max-w-full object-contain drop-shadow-[0_28px_28px_rgba(0,0,0,0.38)]" />
                  </div>
                </div>

                {s.floats.map((f, k) => (
                  <div key={k} data-depth={f.d} className={`absolute ${k > 0 ? 'hidden sm:block' : ''}`} style={{ left: `${f.x}%`, top: `${f.y}%`, width: `${f.w}%` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img data-float src={f.src} alt="" style={{ rotate: `${f.r}deg` }} className="h-auto w-full drop-shadow-[0_16px_16px_rgba(0,0,0,0.3)]" />
                  </div>
                ))}

                {/* live catalogue product card on the first slide */}
                {i === 0 && products[0] && (
                  <div data-depth="1.2" className="absolute right-[6%] top-[8%] hidden w-[22%] max-w-[150px] sm:block">
                    <div data-float className="aspect-square -rotate-6 rounded-2xl bg-white p-3 shadow-[0_20px_30px_-10px_rgba(0,0,0,0.4)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={products[0].image} alt={products[0].name} className="h-full w-full object-contain mix-blend-multiply" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </article>
        ))}

        {/* ninja mascot */}
        <div data-ninja className="pointer-events-none absolute bottom-[58px] right-4 z-20 hidden w-20 sm:bottom-[74px] sm:right-10 sm:block sm:w-24 invisible">
          <Ninja pose="victory" />
        </div>

        {/* counter */}
        <div className="absolute left-6 bottom-5 z-20 hidden items-baseline gap-1 font-heading text-sm font-bold sm:left-14 sm:bottom-8 sm:flex lg:left-20" style={{ color: SLIDES[index].ink }}>
          <span className="text-2xl">{String(index + 1).padStart(2, '0')}</span>
          <span className="opacity-60">/ {String(N).padStart(2, '0')}</span>
        </div>

        {/* controls */}
        <div className="absolute bottom-4 right-4 z-30 flex items-center gap-3 sm:bottom-7 sm:right-10">
          <div className="flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-2 backdrop-blur-md" role="tablist" aria-label="Choose slide">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                role="tab"
                aria-selected={i === index}
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => go(i)}
                className={`relative h-1.5 overflow-hidden rounded-full bg-white/40 transition-all duration-500 ${i === index ? 'w-9' : 'w-2.5 hover:bg-white/70'}`}
              >
                <span data-progress className="absolute inset-0 origin-left scale-x-0 rounded-full bg-white" />
              </button>
            ))}
          </div>
          <button onClick={prev} aria-label="Previous slide" className="grid h-10 w-10 place-items-center rounded-full bg-white text-neutral-950 shadow-lg transition hover:scale-110 hover:bg-neutral-950 hover:text-white sm:h-12 sm:w-12">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <button onClick={next} aria-label="Next slide" className="grid h-10 w-10 place-items-center rounded-full bg-white text-neutral-950 shadow-lg transition hover:scale-110 hover:bg-neutral-950 hover:text-white sm:h-12 sm:w-12">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
          </button>
        </div>
      </div>
    </section>
  )
}