'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ChevronLeft, ChevronRight, ShoppingCart, Volume2, VolumeX, X, Check, Play, VideoOff } from 'lucide-react'
import { useDispatch } from 'react-redux'
import { AppDispatch } from '@/redux/store'
import { addToCart } from '@/redux/cartSlice'
import { DEFAULT_TRENDING, type ResolvedReel, type TrendingConfig } from '@/lib/trendingReels'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`

/* ───────────── a video that shows a clean placeholder if the file can't load ───────────── */
function ReelVideo({ src, poster, fallbackImage, videoRef, className = '', ...rest }: {
  src: string; poster?: string; fallbackImage?: string; videoRef?: React.Ref<HTMLVideoElement>; className?: string
} & React.VideoHTMLAttributes<HTMLVideoElement>) {
  const [failed, setFailed] = useState<string | null>(null)
  if (failed === src) {
    return (
      <div className={`${className} grid place-items-center bg-neutral-800 text-white/70`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {fallbackImage ? <img src={fallbackImage} alt="" className="h-1/2 w-1/2 object-contain opacity-80" /> : <VideoOff size={28} />}
      </div>
    )
  }
  return <video ref={videoRef} src={src} poster={poster || undefined} onError={() => setFailed(src)} className={className} {...rest} />
}

/* ───────────── a single autoplaying reel card ───────────── */
function ReelCard({ reel, onOpen }: { reel: ResolvedReel; onOpen: () => void }) {
  const ref = useRef<HTMLVideoElement>(null)

  // play only while on screen (saves battery + bandwidth), always muted loop
  useEffect(() => {
    const v = ref.current
    if (!v) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause() }, { threshold: 0.35 })
    io.observe(v)
    return () => io.disconnect()
  }, [])

  const p = reel.product
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Watch video${p ? ` — ${p.name}` : ''}`}
      className="group relative block aspect-[9/16] w-full cursor-pointer overflow-hidden rounded-[18px] bg-neutral-800 text-left shadow-[0_14px_26px_-16px_rgba(0,0,0,0.55)] transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_26px_38px_-18px_rgba(0,0,0,0.6)]"
    >
      <ReelVideo
        videoRef={ref}
        src={reel.video}
        poster={reel.poster}
        fallbackImage={p?.image}
        muted loop playsInline autoPlay preload="metadata"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
      />
      <span className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/40 to-transparent" />
      {reel.label && (
        <span className="absolute left-3 top-3 max-w-[75%] truncate rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">{reel.label}</span>
      )}
      <span className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/85 text-neutral-900 opacity-0 shadow-lg backdrop-blur transition group-hover:opacity-100">
        <Play size={14} fill="currentColor" />
      </span>

      {p && (
        <span className="absolute inset-x-2.5 bottom-2.5 flex items-center gap-2.5 rounded-xl bg-[#FBF7EE] p-1.5 pr-3 shadow-lg sm:inset-x-3 sm:bottom-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.image} alt="" className="h-11 w-9 shrink-0 rounded-md bg-[#FFF1CC] object-contain p-0.5 sm:h-12 sm:w-10" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[13px] text-neutral-900">{p.name}</span>
            <span className="mt-0.5 block text-[13px] text-neutral-900">{inr(p.price)}</span>
          </span>
        </span>
      )}
    </button>
  )
}

/* ───────────── video + product modal ───────────── */
function ReelModal({ reel, onClose, onPrev, onNext, preview }: { reel: ResolvedReel; onClose: () => void; onPrev: () => void; onNext: () => void; preview: boolean }) {
  const dispatch = useDispatch<AppDispatch>()
  const vref = useRef<HTMLVideoElement>(null)
  // per-reel UI state: keyed by reel id so switching reels resets it
  const [unmutedId, setUnmutedId] = useState<string | null>(null)
  const [sel, setSel] = useState({ id: reel.id, i: 0 })
  const [addedId, setAddedId] = useState<string | null>(null)
  const muted = unmutedId !== reel.id
  const selected = sel.id === reel.id ? sel.i : 0
  const added = addedId === reel.id
  const p = reel.product

  const toggleMute = () => {
    const v = vref.current
    if (!v) return
    v.muted = !v.muted
    setUnmutedId(v.muted ? null : reel.id)
    if (!v.muted) v.play().catch(() => {})
  }

  const add = () => {
    if (!p || preview) return
    dispatch(addToCart({ _id: p.id, name: p.name, price: p.price, image: p.image, quantity: 1, unit: p.unit || '' }))
    setAddedId(reel.id)
    setTimeout(() => setAddedId(null), 1800)
  }

  // in the admin preview, links must not navigate away
  const go = (href: string, className: string, children: React.ReactNode, label?: string) =>
    preview ? <span className={className} aria-label={label}>{children}</span> : <Link href={href} onClick={onClose} className={className} aria-label={label}>{children}</Link>

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-0 backdrop-blur-sm sm:p-6"
      onClick={onClose} role="dialog" aria-modal="true" aria-label={p?.name ?? 'Video'}
    >
      <motion.div
        initial={{ y: 50, opacity: 0, scale: 0.97 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 50, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className={`relative flex h-[100svh] w-full flex-col overflow-hidden bg-white sm:h-[min(88svh,800px)] sm:flex-row sm:rounded-[24px] ${p ? 'max-w-[940px]' : 'max-w-[460px]'}`}
      >
        {/* video side */}
        <div className={`relative shrink-0 bg-black ${p ? 'h-[52%] sm:h-auto sm:w-[46%]' : 'h-full w-full'}`}>
          <ReelVideo
            key={reel.id}
            videoRef={vref}
            src={reel.video}
            poster={reel.poster}
            fallbackImage={p?.image}
            autoPlay muted loop playsInline
            onClick={(e) => { const v = e.currentTarget; if (v.paused) v.play(); else v.pause() }}
            className="h-full w-full cursor-pointer object-cover"
          />
          <button onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} className="absolute right-3 top-3 grid h-10 w-10 cursor-pointer place-items-center rounded-lg bg-black/70 text-white transition hover:bg-black">
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          {!p && (
            <button onClick={onClose} aria-label="Close" className="absolute left-3 top-3 grid h-10 w-10 cursor-pointer place-items-center rounded-lg bg-black/70 text-white"><X size={18} /></button>
          )}
          <button onClick={onPrev} aria-label="Previous video" className="absolute bottom-3 left-3 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-white/85 text-neutral-900 shadow transition hover:bg-white"><ChevronLeft size={18} /></button>
          <button onClick={onNext} aria-label="Next video" className="absolute bottom-3 right-3 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-white/85 text-neutral-900 shadow transition hover:bg-white"><ChevronRight size={18} /></button>
        </div>

        {/* product side */}
        {p && (
          <div className="flex min-h-0 flex-1 flex-col bg-[#F6F4F0]">
            <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 hidden h-9 w-9 cursor-pointer place-items-center rounded-full bg-white text-neutral-900 shadow transition hover:bg-neutral-900 hover:text-white sm:grid"><X size={16} /></button>
            <button onClick={onClose} aria-label="Close" className="absolute left-3 top-3 z-10 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-white/90 text-neutral-900 shadow sm:hidden"><X size={16} /></button>

            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="bg-[#F8F1E4] p-4 pt-5 sm:pr-14">
                <div className="flex items-center gap-4 rounded-2xl bg-white p-3 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.gallery[selected] ?? p.image} alt={p.name} className="h-24 w-20 shrink-0 rounded-lg bg-[#FFF1CC] object-contain p-2" />
                  <div className="min-w-0">
                    <h3 className="line-clamp-2 text-[17px] font-bold leading-tight text-neutral-900">{p.name}</h3>
                    {p.unit && <p className="mt-0.5 text-xs text-neutral-500">{p.unit}</p>}
                    <p className="mt-2 flex items-baseline gap-2">
                      <span className="text-lg font-extrabold text-neutral-900">{inr(p.price)}</span>
                      {p.originalPrice && <span className="text-sm text-neutral-400 line-through">{inr(p.originalPrice)}</span>}
                    </p>
                  </div>
                </div>
              </div>
              <div className="p-4">
                <p className="mb-3 text-[15px] font-bold text-neutral-900">Selected Product</p>
                <div className="grid grid-cols-2 gap-3">
                  {p.gallery.map((g, i) => (
                    <button key={g + i} onClick={() => setSel({ id: reel.id, i })} aria-label={`View image ${i + 1}`} className={`relative aspect-[4/5] cursor-pointer overflow-hidden rounded-lg bg-[#FFF1CC] ring-2 transition ${i === selected ? 'ring-red-500' : 'ring-transparent hover:ring-neutral-300'}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={g} alt="" className="absolute inset-0 h-full w-full object-contain p-5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 border-t border-neutral-200 bg-white p-4">
              {go(`/products/${p.id}`, 'grid h-12 flex-1 place-items-center rounded-md border border-neutral-900 text-base text-neutral-900 transition hover:bg-neutral-900 hover:text-white', 'More info')}
              <button onClick={add} disabled={preview} className={`flex h-12 flex-[1.4] cursor-pointer items-center justify-center gap-2 rounded-md text-base font-semibold text-white transition active:scale-[0.98] disabled:cursor-not-allowed ${added ? 'bg-emerald-600' : 'bg-rose-400 hover:bg-rose-500'}`}>
                {added ? <><Check size={18} /> Added</> : 'Add to cart'}
              </button>
              {go('/user/cart', 'grid h-12 w-12 shrink-0 place-items-center rounded-md border border-neutral-900 text-neutral-900 transition hover:bg-neutral-900 hover:text-white', <ShoppingCart size={20} />, 'Go to cart')}
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}

/** "Currently trending" — admin-managed video reels. Renders nothing when there are no reels. */
export default function StoryBand({ config = DEFAULT_TRENDING, reels = [], preview = false }: {
  config?: TrendingConfig
  reels?: ResolvedReel[]
  preview?: boolean
}) {
  const scope = useRef<HTMLElement>(null)
  const rail = useRef<HTMLUListElement>(null)
  const [openIdx, setOpenIdx] = useState<number | null>(null)
  const N = reels.length
  const visible = config.enabled && N > 0

  const close = useCallback(() => setOpenIdx(null), [])
  const next = useCallback(() => setOpenIdx((i) => (i === null ? i : (i + 1) % N)), [N])
  const prev = useCallback(() => setOpenIdx((i) => (i === null ? i : (i - 1 + N) % N)), [N])

  useEffect(() => {
    if (openIdx === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowRight') next()
      if (e.key === 'ArrowLeft') prev()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [openIdx, close, next, prev])

  // yellow strip moves only with page scroll: down → left, up → right
  useGSAP(() => {
    if (!visible) return
    gsap.fromTo('[data-ticker]', { xPercent: -5 }, {
      xPercent: -30, ease: 'none',
      scrollTrigger: { trigger: scope.current, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
    })
  }, { scope, dependencies: [visible] })

  if (!visible) return null

  const scrollRail = (dir: 1 | -1) => rail.current?.scrollBy({ left: dir * (rail.current.clientWidth * 0.8), behavior: 'smooth' })
  const current = openIdx !== null ? reels[Math.min(openIdx, N - 1)] : null

  const row = (
    <div className="flex shrink-0 items-center">
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="flex items-center gap-8 whitespace-nowrap pr-8 font-heading text-2xl uppercase md:text-4xl">
          {config.tickerText} <span className="text-xl text-red-600 md:text-2xl" aria-hidden>✦</span>
        </span>
      ))}
    </div>
  )

  return (
    <section ref={scope} className={`relative overflow-x-clip ${preview ? 'pt-8' : 'mt-28 md:mt-36'}`} aria-label={config.title}>
      {config.tickerText && (
        <div className="relative z-10 -rotate-3 scale-[1.04] overflow-hidden border-y-4 border-neutral-950 py-3 md:py-4" style={{ background: config.tickerBg, color: config.tickerInk }}>
          <div data-ticker className="flex w-max will-change-transform">
            {row}
            <div aria-hidden className="flex">{row}</div>
          </div>
        </div>
      )}

      <div className={`relative bg-[#EFE8DC] pb-14 md:pb-20 ${config.tickerText ? '-mt-6 pt-20 md:pt-28' : 'pt-12 md:pt-16'}`}>
        <div className="mx-auto w-[95%] max-w-[1800px] px-2">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
            <div>
              <h2 className="font-heading text-[32px] font-extrabold leading-none tracking-tight text-neutral-950 sm:text-[42px] md:text-[48px]">{config.title}</h2>
              {config.subtitle && <p className="mt-2 text-sm text-neutral-500 sm:text-base">{config.subtitle}</p>}
            </div>
            {N > 4 && (
              <div className="hidden gap-2 md:flex">
                <button onClick={() => scrollRail(-1)} aria-label="Scroll left" className="grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-neutral-900 bg-white transition hover:bg-neutral-900 hover:text-white"><ChevronLeft size={18} /></button>
                <button onClick={() => scrollRail(1)} aria-label="Scroll right" className="grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-neutral-900 bg-white transition hover:bg-neutral-900 hover:text-white"><ChevronRight size={18} /></button>
              </div>
            )}
          </div>

          {/* 6 full cards + a peek of the 7th on desktop */}
          <ul ref={rail} className="-mx-2 mt-6 flex snap-x snap-mandatory scroll-px-2 gap-3 overflow-x-auto px-2 pb-5 pt-2 [scrollbar-width:none] sm:gap-4 md:mt-8 [&::-webkit-scrollbar]:hidden">
            {reels.map((r, i) => (
              <li key={r.id} className="w-[calc((100%-0.75rem)/1.7)] shrink-0 snap-start sm:w-[calc((100%-2rem)/3.25)] md:w-[calc((100%-3rem)/4.25)] lg:w-[calc((100%-5rem)/6.2)]">
                <ReelCard reel={r} onOpen={() => setOpenIdx(i)} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      <AnimatePresence>
        {current && <ReelModal key="reel-modal" reel={current} onClose={close} onPrev={prev} onNext={next} preview={preview} />}
      </AnimatePresence>
    </section>
  )
}
