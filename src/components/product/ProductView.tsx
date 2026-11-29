'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { AnimatePresence, motion } from 'motion/react'
import toast from 'react-hot-toast'
import {
  Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Expand, Minus, Play, Plus, RotateCcw, Share2,
  ShieldCheck, ShoppingBag, Star, Ticket, Truck, X,
} from 'lucide-react'
import { AppDispatch, RootState } from '@/redux/store'
import { addToCart } from '@/redux/cartSlice'
import type { CouponOffer } from '@/lib/coupons'

export type PVariant = { label: string; price: number; originalPrice?: number; stock?: number; image?: string; video?: string }
export type Media = { type: 'image' | 'video'; src: string; poster?: string }

type Props = {
  id: string
  name: string
  category: string
  image: string
  unit: string
  media: Media[]
  variants: PVariant[]
  hasVariants: boolean
  rating: { avg: number; count: number } | null
  coupons: CouponOffer[]
  tags: string[]
  sections: { title: string; body: React.ReactNode }[]
}

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

function couponSaving(c: CouponOffer, price: number) {
  if (price < c.minPurchase) return 0
  const raw = c.discountType === 'percentage' ? (price * c.discountValue) / 100 : c.discountValue
  return Math.max(0, Math.min(raw, price))
}

/* ───────────────────────────── gallery ───────────────────────────── */

function MediaView({ m, active, className = '' }: { m: Media; active: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (active) v.play().catch(() => {})
    else v.pause()
  }, [active])
  return m.type === 'video'
    ? <video ref={ref} src={m.src} poster={m.poster} muted loop playsInline controls={false} className={`h-full w-full object-cover ${className}`} />
    // eslint-disable-next-line @next/next/no-img-element
    : <img src={m.src} alt="" className={`h-full w-full object-contain ${className}`} />
}

function Gallery({ media, index, setIndex, badges, onShare }: {
  media: Media[]; index: number; setIndex: (i: number) => void; badges: string[]; onShare: () => void
}) {
  const [zoom, setZoom] = useState(false)
  const drag = useRef<number | null>(null)
  const n = media.length
  const go = (d: number) => setIndex((index + d + n) % n)
  const cur = media[index]

  useEffect(() => {
    if (!zoom) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoom(false)
      if (e.key === 'ArrowRight') setIndex((index + 1) % n)
      if (e.key === 'ArrowLeft') setIndex((index - 1 + n) % n)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [zoom, index, n, setIndex])

  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row md:gap-4">
      {/* thumbnails */}
      {n > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] md:max-h-[620px] md:w-[92px] md:shrink-0 md:flex-col md:overflow-y-auto md:pb-0">
          {media.map((m, i) => (
            <button
              key={m.src + i}
              onClick={() => setIndex(i)}
              aria-label={`Show ${m.type} ${i + 1}`}
              className={`relative aspect-[4/5] w-[70px] shrink-0 cursor-pointer overflow-hidden rounded-xl bg-[#F6F1EA] ring-2 transition md:w-full ${i === index ? 'ring-[#E4553A]' : 'ring-transparent hover:ring-neutral-300'}`}
            >
              {m.type === 'video'
                ? <>
                    <video src={m.src} poster={m.poster} muted preload="metadata" className="h-full w-full object-cover" />
                    <span className="absolute inset-0 grid place-items-center bg-black/25"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#E4553A] text-white"><Play size={13} fill="currentColor" /></span></span>
                  </>
                // eslint-disable-next-line @next/next/no-img-element
                : <img src={m.src} alt="" className="h-full w-full object-contain p-1.5" />}
            </button>
          ))}
        </div>
      )}

      {/* main */}
      <div
        className="group relative aspect-[4/5] flex-1 touch-pan-y select-none overflow-hidden rounded-[24px] bg-[#F6F1EA] md:max-h-[620px]"
        onPointerDown={(e) => { drag.current = e.clientX }}
        onPointerUp={(e) => {
          if (drag.current === null) return
          const dx = e.clientX - drag.current
          drag.current = null
          if (Math.abs(dx) > 50 && n > 1) go(dx < 0 ? 1 : -1)
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={cur?.src + index} initial={{ opacity: 0, scale: 1.02 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="absolute inset-0 p-0">
            {cur && <MediaView m={cur} active className={cur.type === 'image' ? 'p-6 md:p-10' : ''} />}
          </motion.div>
        </AnimatePresence>

        <div className="pointer-events-none absolute left-4 top-4 flex flex-col items-start gap-2">
          {badges.map((b) => (
            <span key={b} className="inline-flex items-center gap-1.5 rounded-md bg-[#E4553A] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow">
              <span className="h-1 w-1 rounded-full bg-white" /> {b}
            </span>
          ))}
        </div>

        <div className="absolute right-4 top-4 flex flex-col gap-2.5">
          <button onClick={onShare} aria-label="Share" className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-white/90 text-neutral-900 shadow transition hover:bg-white"><Share2 size={18} /></button>
          <button onClick={() => setZoom(true)} aria-label="View full screen" className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-white/90 text-neutral-900 shadow transition hover:bg-white"><Expand size={18} /></button>
        </div>

        {n > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Previous" className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/90 opacity-0 shadow transition group-hover:opacity-100 md:grid"><ChevronLeft size={18} /></button>
            <button onClick={() => go(1)} aria-label="Next" className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/90 opacity-0 shadow transition group-hover:opacity-100 md:grid"><ChevronRight size={18} /></button>
            <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5 md:hidden">
              {media.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-neutral-900' : 'w-1.5 bg-neutral-900/30'}`} />)}
            </div>
          </>
        )}
      </div>

      {/* full-screen viewer */}
      <AnimatePresence>
        {zoom && cur && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[95] flex items-center justify-center bg-black/90 p-4" onClick={() => setZoom(false)} role="dialog" aria-modal="true">
            <button onClick={() => setZoom(false)} aria-label="Close" className="absolute right-4 top-4 grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"><X size={20} /></button>
            {n > 1 && <button onClick={(e) => { e.stopPropagation(); go(-1) }} aria-label="Previous" className="absolute left-4 grid h-12 w-12 cursor-pointer place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"><ChevronLeft size={22} /></button>}
            <div className="h-full max-h-[90svh] w-full max-w-[900px]" onClick={(e) => e.stopPropagation()}>
              {cur.type === 'video'
                ? <video src={cur.src} poster={cur.poster} autoPlay loop controls playsInline className="h-full w-full object-contain" />
                // eslint-disable-next-line @next/next/no-img-element
                : <img src={cur.src} alt="" className="h-full w-full object-contain" />}
            </div>
            {n > 1 && <button onClick={(e) => { e.stopPropagation(); go(1) }} aria-label="Next" className="absolute right-4 grid h-12 w-12 cursor-pointer place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"><ChevronRight size={22} /></button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ───────────────────────────── accordion ───────────────────────────── */

function Accordion({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border-b border-neutral-200">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full cursor-pointer items-center justify-between py-4 text-left text-[15px] font-semibold text-neutral-900">
        {title}
        <ChevronDown size={18} className={`text-neutral-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
            <div className="pb-5 text-sm leading-relaxed text-neutral-700">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ───────────────────────────── main ───────────────────────────── */

export default function ProductView({ id, name, category, image, unit, media, variants, hasVariants, rating, coupons, tags, sections }: Props) {
  const dispatch = useDispatch<AppDispatch>()
  const [sel, setSel] = useState(0)
  const [qty, setQty] = useState(1)
  const [mediaIndex, setMediaIndex] = useState(0)
  const [showAllCoupons, setShowAllCoupons] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const [added, setAdded] = useState(false)

  const v = variants[sel]
  const stock = v.stock ?? Infinity
  const out = stock <= 0
  const maxQty = Number.isFinite(stock) ? Math.max(1, Math.min(stock, 20)) : 20
  const mrp = v.originalPrice && v.originalPrice > v.price ? v.originalPrice : null
  const off = mrp ? Math.round(((mrp - v.price) / mrp) * 100) : 0
  const cartKey = hasVariants ? `${id}::${v.label}` : id
  const inCart = useSelector((s: RootState) => s.cart.cartData.find((i) => (i.cartKey ?? i._id) === cartKey)?.quantity ?? 0)

  // best coupon for this pack's price × qty
  const ranked = useMemo(() => {
    const total = v.price * qty
    return coupons
      .map((c) => ({ ...c, save: couponSaving(c, total) }))
      .sort((a, b) => b.save - a.save)
  }, [coupons, v.price, qty])
  const best = ranked.find((c) => c.save > 0)

  const pick = (i: number) => {
    setSel(i)
    setQty(1)
    // jump the gallery to this pack's video/photo if it has one
    const target = variants[i].video || variants[i].image
    if (target) {
      const at = media.findIndex((m) => m.src === target)
      if (at >= 0) setMediaIndex(at)
    }
  }

  const add = () => {
    if (out) return
    dispatch(addToCart({
      _id: id,
      name,
      price: v.price,
      image: v.image || image,
      unit: hasVariants ? v.label : unit,
      quantity: qty,
      ...(hasVariants ? { variant: v.label, cartKey } : {}),
    }))
    setAdded(true)
    toast.success(`${name}${hasVariants ? ` (${v.label})` : ''} added to bag`)
    setTimeout(() => setAdded(false), 1600)
  }

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      localStorage.setItem('lazzatbits:coupon', code)
      setCopied(code)
      setTimeout(() => setCopied(null), 1500)
    } catch { /* clipboard blocked */ }
  }

  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: name, url })
      else { await navigator.clipboard.writeText(url); toast.success('Link copied') }
    } catch { /* cancelled */ }
  }

  const badges = [off > 0 ? `${off}% off` : null, ...tags.slice(0, 1)].filter(Boolean) as string[]

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <Gallery media={media} index={Math.min(mediaIndex, media.length - 1)} setIndex={setMediaIndex} badges={badges} onShare={share} />
      </div>

      <div>
        {/* title + rating */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#E4553A]">{category}</p>
            <h1 className="mt-1.5 font-heading text-[28px] font-extrabold leading-tight tracking-tight text-neutral-950 md:text-[34px]">{name}</h1>
          </div>
          <a href="#reviews" className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E4553A]/40 px-3 py-2 text-sm transition hover:border-[#E4553A]">
            <Star size={16} className="fill-[#E4553A] text-[#E4553A]" />
            {rating ? <><b className="text-neutral-900">{rating.avg}</b> <span className="text-neutral-500">({rating.count})</span></> : <span className="text-neutral-500">No reviews</span>}
          </a>
        </div>

        {/* price */}
        <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-heading text-[30px] font-extrabold text-neutral-950">{inr(v.price)}</span>
          {mrp && <span className="text-lg text-neutral-400 line-through">{inr(mrp)}</span>}
          {off > 0 && <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-sm font-bold text-emerald-700">{off}% OFF</span>}
          <span className="text-sm text-neutral-500">(Inc. of all taxes)</span>
        </div>

        {/* coupon */}
        {ranked.length > 0 && (
          <div className="mt-5 rounded-2xl border border-dashed border-[#E4553A]/60 bg-[#FFF3EE] p-4">
            <div className="flex items-start gap-3">
              <Ticket size={22} className="mt-0.5 shrink-0 text-[#E4553A]" />
              <div className="min-w-0 flex-1">
                {best ? (
                  <p className="text-neutral-800">
                    <b className="text-lg text-neutral-950">{inr(v.price * qty - best.save)}</b>{' '}
                    <span className="text-sm text-neutral-600">you save {inr(best.save)} with</span>
                  </p>
                ) : (
                  <p className="text-sm text-neutral-700">Offers available on bigger orders</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-[#E4553A]/50 bg-white px-2.5 py-1 font-mono text-sm font-bold tracking-wide text-[#E4553A]">{(best ?? ranked[0]).code}</span>
                  <button onClick={() => copy((best ?? ranked[0]).code)} className="inline-flex cursor-pointer items-center gap-1 text-sm text-neutral-600 hover:text-neutral-900">
                    {copied === (best ?? ranked[0]).code ? <><Check size={14} className="text-emerald-600" /> Copied</> : <><Copy size={14} /> Copy</>}
                  </button>
                </div>
                {!best && <p className="mt-1.5 text-xs text-neutral-500">{ranked[0].summary}</p>}
              </div>
              {ranked.length > 1 && (
                <button onClick={() => setShowAllCoupons((s) => !s)} className="flex shrink-0 cursor-pointer items-center gap-0.5 text-sm font-semibold text-[#E4553A]">
                  All {ranked.length} <ChevronRight size={15} className={`transition-transform ${showAllCoupons ? 'rotate-90' : ''}`} />
                </button>
              )}
            </div>
            <AnimatePresence initial={false}>
              {showAllCoupons && (
                <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="mt-3 space-y-2 border-t border-[#E4553A]/20 pt-3">
                    {ranked.map((c) => (
                      <li key={c.code} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 text-sm">
                        <span className="font-mono font-bold text-[#E4553A]">{c.code}</span>
                        <span className="min-w-0 flex-1 truncate text-xs text-neutral-500">{c.summary}</span>
                        {c.save > 0 && <span className="text-xs font-semibold text-emerald-700">save {inr(c.save)}</span>}
                        <button onClick={() => copy(c.code)} aria-label={`Copy ${c.code}`} className="cursor-pointer text-neutral-500 hover:text-neutral-900">{copied === c.code ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}</button>
                      </li>
                    ))}
                  </div>
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* pack size */}
        <div className="mt-6">
          <div className="flex items-center justify-between">
            <p className="text-[15px] text-neutral-700">
              {hasVariants ? 'Pack size' : 'Pack'}: <b className="text-neutral-950">{v.label}</b>
            </p>
            {Number.isFinite(stock) && (
              <span className={`text-xs font-semibold ${out ? 'text-red-600' : stock <= 5 ? 'text-amber-600' : 'text-emerald-600'}`}>
                {out ? 'Out of stock' : stock <= 5 ? `Only ${stock} left` : 'In stock'}
              </span>
            )}
          </div>
          {hasVariants && (
            <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {variants.map((pv, i) => {
                const none = (pv.stock ?? 1) <= 0
                return (
                  <button
                    key={pv.label}
                    onClick={() => pick(i)}
                    aria-pressed={i === sel}
                    className={`relative cursor-pointer rounded-xl border px-2 py-3 text-center transition ${
                      i === sel ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-200 bg-white text-neutral-900 hover:border-neutral-900'
                    } ${none ? 'opacity-50' : ''}`}
                  >
                    <span className={`block text-[15px] font-bold ${none ? 'line-through' : ''}`}>{pv.label}</span>
                    <span className={`block text-xs ${i === sel ? 'text-white/70' : 'text-neutral-500'}`}>{inr(pv.price)}</span>
                    {pv.video && <span className="absolute right-1.5 top-1.5 grid h-4 w-4 place-items-center rounded-full bg-[#E4553A] text-white"><Play size={8} fill="currentColor" /></span>}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* qty + add */}
        <div className="mt-6 flex items-stretch gap-3">
          <div className="flex items-center rounded-xl border border-neutral-200 bg-white">
            <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1 || out} aria-label="Less" className="grid h-full w-11 cursor-pointer place-items-center text-neutral-700 disabled:opacity-30"><Minus size={16} /></button>
            <span className="w-8 text-center text-base font-bold" aria-live="polite">{qty}</span>
            <button onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty || out} aria-label="More" className="grid h-full w-11 cursor-pointer place-items-center text-neutral-700 disabled:opacity-30"><Plus size={16} /></button>
          </div>
          <button
            onClick={add}
            disabled={out}
            className={`flex h-14 flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-xl text-lg font-bold text-white shadow-[0_10px_24px_-10px_rgba(242,84,27,0.7)] transition active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:shadow-none ${added ? 'bg-emerald-600' : 'bg-[#F2541B] hover:bg-[#D9430E]'}`}
          >
            {out ? 'Out of stock' : added ? <><Check size={20} /> Added to bag</> : <><ShoppingBag size={20} /> Add to Bag · {inr(v.price * qty)}</>}
          </button>
        </div>
        {inCart > 0 && <p className="mt-2 text-xs text-neutral-500">{inCart} of this pack already in your bag · <a href="/user/cart" className="font-semibold text-[#E4553A] hover:underline">View bag</a></p>}

        {/* trust */}
        <ul className="mt-6 grid grid-cols-3 gap-2 rounded-2xl bg-[#F6F1EA] p-3 text-center text-[11px] font-medium text-neutral-700 sm:text-xs">
          <li className="flex flex-col items-center gap-1"><Truck size={18} className="text-neutral-900" /> Free shipping over ₹499</li>
          <li className="flex flex-col items-center gap-1"><ShieldCheck size={18} className="text-neutral-900" /> 100% pure & lab tested</li>
          <li className="flex flex-col items-center gap-1"><RotateCcw size={18} className="text-neutral-900" /> Easy returns</li>
        </ul>

        {/* tags */}
        {tags.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {tags.map((t) => <span key={t} className="rounded-full bg-[#FFF3EE] px-3 py-1.5 text-xs font-semibold text-[#B8401A]">{t}</span>)}
          </div>
        )}

        {/* details */}
        <div className="mt-6 border-t border-neutral-200">
          {sections.map((s, i) => <Accordion key={s.title} title={s.title} defaultOpen={i === 0}>{s.body}</Accordion>)}
        </div>
      </div>
    </div>
  )
}
