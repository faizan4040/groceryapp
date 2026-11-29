'use client'

import React, { useRef, useState } from 'react'
import Link from 'next/link'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { Loader2, Check } from 'lucide-react'
import { FaInstagram, FaFacebookF, FaYoutube, FaPinterestP, FaWhatsapp } from 'react-icons/fa'
import { BRAND } from '@/components/BrandLogo'

gsap.registerPlugin(useGSAP, ScrollTrigger)

/* ───────────────────────────── palette ───────────────────────────── */
const TOP = '#7A1512' // newsletter band
const BASE = '#3A0B09' // main footer
const ACCENT = '#FFC72C' // saffron
const CREAM = '#FFF6E8'

/* ───────────────────────────── content ─────────────────────────────
   Social links: replace "#" with your real profile URLs. Links left as "#"
   are hidden automatically so visitors never hit a dead icon.          */
const SOCIALS = [
  { Icon: FaInstagram, label: 'Instagram', href: '#' },
  { Icon: FaFacebookF, label: 'Facebook', href: '#' },
  { Icon: FaYoutube, label: 'YouTube', href: '#' },
  { Icon: FaPinterestP, label: 'Pinterest', href: '#' },
  { Icon: FaWhatsapp, label: 'WhatsApp', href: '#' },
]

const COLUMNS = [
  {
    title: 'Shop',
    links: [
      { label: 'All Spices', href: '/#shop' },
      { label: 'Ground Spices', href: '/#shop' },
      { label: 'Whole Spices', href: '/#shop' },
      { label: 'Blended Masala', href: '/#shop' },
      { label: 'Track Order', href: '/track' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'FAQs', href: '/faqs' },
      { label: 'Shipping Policy', href: '/shippingpolicy' },
      { label: 'Returns & Refunds', href: '/refund' },
      { label: 'Terms & Conditions', href: '/terms' },
      { label: 'Privacy Policy', href: '/privacy' },
    ],
  },
  {
    title: BRAND.first + BRAND.second,
    links: [
      { label: 'About Us', href: '/aboutus' },
      { label: 'Recipes', href: '/blog' },
      { label: 'Store Locator', href: '/store_locator' },
      { label: 'Become a Seller', href: '/seller' },
      { label: 'Contact Us', href: '/contactus' },
    ],
  },
]

/* ───────────────────────────── newsletter form ───────────────────────────── */

type Status = 'idle' | 'loading' | 'done' | 'error'

function SubscribeForm({ size }: { size: 'lg' | 'sm' }) {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [msg, setMsg] = useState('')
  const lg = size === 'lg'

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const value = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setStatus('error'); setMsg('Please enter a valid email address.'); return
    }
    setStatus('loading'); setMsg('')
    try {
      const res = await fetch('/api/auth/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: value }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) { setStatus('done'); setMsg('You’re in! Watch your inbox for recipes & offers.'); setEmail(''); return }
      setStatus(res.status === 409 ? 'done' : 'error')
      setMsg(data.message || 'Something went wrong. Please try again.')
    } catch {
      setStatus('error'); setMsg('Network error. Please try again.')
    }
  }

  return (
    <div className={lg ? 'w-full max-w-md' : 'w-full max-w-sm'}>
      <form onSubmit={onSubmit} className={`flex items-center ${lg ? 'gap-2.5 flex-col sm:flex-row' : 'gap-2'}`}>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="E-mail*"
          aria-label="Email address"
          className={
            lg
              ? 'h-12 w-full flex-1 rounded-full bg-white px-5 text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-4 focus:ring-[#FFC72C]/40'
              : 'h-10 min-w-0 flex-1 rounded-full bg-white/10 px-4 text-sm text-white placeholder:text-white/40 focus:bg-white/15 focus:outline-none'
          }
        />
        <button
          type="submit"
          disabled={status === 'loading'}
          className={`flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full font-display font-extrabold uppercase tracking-tight text-[#3A0B09] transition hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0 disabled:opacity-60 ${
            lg ? 'h-12 w-full px-6 text-[15px] sm:w-auto' : 'h-10 px-4 text-[13px]'
          }`}
          style={{ backgroundColor: ACCENT }}
        >
          {status === 'loading' ? <Loader2 size={16} className="animate-spin" />
            : status === 'done' ? <><Check size={16} /> Done</>
            : lg ? 'Subscribe me' : 'Submit'}
        </button>
      </form>
      {msg && (
        <p role="status" className={`mt-2 text-xs ${lg ? 'text-center' : ''} ${status === 'error' ? 'text-red-200' : 'text-emerald-300'}`}>{msg}</p>
      )}
      <p className={`mt-3 text-[11px] text-white/60 ${lg ? 'text-center' : ''}`}>
        By signing up, you agree to our <Link href="/privacy" className="underline underline-offset-2 hover:text-white">privacy policy</Link>.
      </p>
    </div>
  )
}

/* ───────────────────────────── footer ───────────────────────────── */

const TITLE = 'NEWSLETTER'

/** @param flush  no top margin — used when a section sits directly on the footer */
export default function Footer({ flush = false }: { flush?: boolean }) {
  const scope = useRef<HTMLElement>(null)
  const socials = SOCIALS.filter((s) => s.href && s.href !== '#')
  const year = new Date().getFullYear()
  const brand = (BRAND.first + BRAND.second).split('')

  useGSAP(() => {
    const mm = gsap.matchMedia()

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      /* wavy title: letters sit on a sine curve and keep rippling */
      const letters = gsap.utils.toArray<HTMLElement>('[data-wave]')
      gsap.from(letters, {
        yPercent: 120, autoAlpha: 0, duration: 0.9, ease: 'back.out(1.8)', stagger: 0.05,
        scrollTrigger: { trigger: '[data-news]', start: 'top 85%' },
      })
      letters.forEach((el, i) => {
        gsap.to(el, {
          y: -10, scaleY: 1.06, duration: 1.1, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * 0.12,
        })
      })

      gsap.from('[data-news-copy]', {
        y: 24, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.1,
        scrollTrigger: { trigger: '[data-news]', start: 'top 75%' },
      })
      gsap.from('[data-col]', {
        y: 30, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.08,
        scrollTrigger: { trigger: '[data-cols]', start: 'top 88%' },
      })

      /* big wordmark: letters spring up from the baseline */
      gsap.from('[data-brand-letter]', {
        yPercent: 100, duration: 1.1, ease: 'expo.out', stagger: 0.05,
        scrollTrigger: { trigger: '[data-brand]', start: 'top 92%' },
        onComplete() { gsap.set('[data-brand-letter]', { clearProps: 'transform' }) },
      })

      /* slow drifting wave edge */
      gsap.to('[data-wave-path]', { x: -60, duration: 6, ease: 'sine.inOut', yoyo: true, repeat: -1 })
    })
  }, { scope })

  return (
    <footer ref={scope} className={`relative isolate overflow-hidden text-white ${flush ? '' : 'mt-20 md:mt-28'}`} style={{ backgroundColor: BASE }}>
      {/* ── newsletter band ─────────────────────────────── */}
      <section data-news className="relative px-4 pb-24 pt-14 text-center md:pb-32 md:pt-20" style={{ backgroundColor: TOP }} aria-labelledby="footer-news">
        <h2 id="footer-news" className="flex justify-center font-display font-extrabold uppercase leading-none tracking-[-0.03em]" aria-label="Newsletter" style={{ color: CREAM }}>
          {TITLE.split('').map((ch, i) => {
            // static arc so the word reads "wavy" even before it animates
            const arc = Math.sin((i / (TITLE.length - 1)) * Math.PI) * -14
            return (
              <span key={i} className="inline-block overflow-visible" style={{ transform: `translateY(${arc}px)` }}>
                <span data-wave aria-hidden className="inline-block origin-bottom text-[clamp(44px,9vw,104px)]">{ch}</span>
              </span>
            )
          })}
        </h2>

        <p data-news-copy className="mx-auto mt-6 max-w-xl text-[15px] leading-relaxed text-white/90 md:text-base">
          {BRAND.first}{BRAND.second} has a newsletter too!<br />
          New recipes, fresh masala drops and kitchen tips — delivered to your inbox every week.
        </p>
        <p data-news-copy className="mt-6 font-semibold">Sign up for free!</p>
        <div data-news-copy className="mt-4 flex justify-center">
          <SubscribeForm size="lg" />
        </div>

        {/* wavy edge into the darker footer */}
        <svg aria-hidden viewBox="0 0 1440 120" preserveAspectRatio="none" className="absolute -bottom-px left-0 h-14 w-full md:h-24">
          <path
            data-wave-path
            fill={BASE}
            d="M-80 70 C 180 20, 420 10, 720 50 S 1240 120, 1520 40 L1520 121 L-80 121 Z"
          />
        </svg>
      </section>

      {/* ── link columns ─────────────────────────────────── */}
      <div className="mx-auto w-[92%] max-w-[1100px]">
        <div data-cols className="grid grid-cols-2 gap-x-6 gap-y-10 pb-16 pt-10 md:grid-cols-[1fr_1fr_1fr_1.5fr] md:pt-14">
          {COLUMNS.map((col) => (
            <nav key={col.title} data-col aria-label={col.title}>
              <h3 className="font-display text-[15px] font-extrabold uppercase tracking-tight" style={{ color: ACCENT }}>{col.title}</h3>
              <ul className="mt-5 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-sm text-white/80 transition hover:text-white hover:underline hover:underline-offset-4">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div data-col className="col-span-2 md:col-span-1">
            <h3 className="font-display text-[15px] font-extrabold uppercase tracking-tight" style={{ color: ACCENT }}>
              Join the {BRAND.first}{BRAND.second} Circle
            </h3>
            <p className="mb-4 mt-5 max-w-sm text-sm leading-relaxed text-white/85">
              Get exclusive recipes and early access to new blends. <span className="font-semibold text-white">It’s free!</span>
            </p>
            <SubscribeForm size="sm" />
            {socials.length > 0 && (
              <ul className="mt-5 flex items-center gap-3">
                {socials.map(({ Icon, label, href }) => (
                  <li key={label}>
                    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="text-white/85 transition hover:text-[#FFC72C]">
                      <Icon size={18} />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* ── giant wordmark ─────────────────────────────── */}
        <div data-brand aria-label={`${BRAND.first}${BRAND.second}`} className="flex select-none justify-center overflow-hidden pb-2">
          {brand.map((ch, i) => (
            <span
              key={i}
              data-brand-letter
              aria-hidden
              className="inline-block cursor-default font-display text-[clamp(52px,14.5vw,184px)] font-extrabold leading-[0.85] tracking-[-0.05em] transition-[transform,color] duration-300 ease-out hover:-translate-y-[0.08em]"
              style={{ color: i >= BRAND.first.length ? ACCENT : CREAM }}
            >
              {ch}
            </span>
          ))}
        </div>

        {/* ── legal row ──────────────────────────────────── */}
        <div className="flex flex-col gap-5 border-t border-white/10 py-7 text-[11px] text-white/60 md:flex-row md:items-end md:justify-between">
          <div className="space-y-1 italic">
            <p>© {year} {BRAND.first}{BRAND.second}. All rights reserved.</p>
            <p>Pure masala for every Indian kitchen — freshly ground, honestly packed.</p>
          </div>
          <ul className="flex gap-5 md:flex-col md:gap-2 md:text-right">
            <li><Link href="/terms" className="transition hover:text-white">Legal notices</Link></li>
            <li><Link href="/privacy" className="transition hover:text-white">Privacy Policy</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  )
}
