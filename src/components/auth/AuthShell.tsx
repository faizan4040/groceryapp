'use client'

import React from 'react'
import Link from 'next/link'
import { motion } from 'motion/react'
import { ArrowLeft, Leaf, ShieldCheck, Truck } from 'lucide-react'
import Logo, { BRAND } from '@/components/BrandLogo'

/* ───────── shared bits for login / register / complete-profile ───────── */

export const authInput =
  'w-full rounded-xl border border-[#E8DCCB] bg-white py-3.5 pl-11 pr-4 text-[15px] text-neutral-900 placeholder:text-neutral-400 transition focus:border-[#E4553A] focus:outline-none focus:ring-4 focus:ring-[#E4553A]/12'

export function AuthField({ icon: Icon, label, error, children }: { icon: React.ElementType; label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-neutral-700">{label}</span>
      <span className="relative block">
        <Icon size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
        {children}
      </span>
      {error && <span className="mt-1 block text-xs font-medium text-[#C2261B]">{error}</span>}
    </label>
  )
}

export function AuthButton({ loading, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={loading || rest.disabled}
      className="flex h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E4553A] text-[15px] font-bold text-white shadow-[0_12px_24px_-12px_rgba(228,85,58,0.8)] transition hover:bg-[#C9432A] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading && <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
      {children}
    </button>
  )
}

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-neutral-400">
      <span className="h-px flex-1 bg-[#E8DCCB]" /> or <span className="h-px flex-1 bg-[#E8DCCB]" />
    </div>
  )
}

/** Two-panel page: brand story on the left (desktop), form card on the right. */
export default function AuthShell({ title, subtitle, children, back = true }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode; back?: boolean }) {
  return (
    <div className="grid min-h-screen bg-[#FBF3E6] lg:grid-cols-[1fr_1.05fr]">
      {/* brand panel */}
      <aside className="relative hidden overflow-hidden bg-[linear-gradient(140deg,#140A05_0%,#2E1609_60%,#4A1A0C_100%)] p-12 text-[#F6EAD7] lg:flex lg:flex-col">
        <div aria-hidden className="absolute -right-24 top-1/4 h-[420px] w-[420px] rounded-full bg-[#B3170F]/30 blur-[110px]" />
        <div aria-hidden className="absolute -left-24 bottom-0 h-[360px] w-[360px] rounded-full bg-[#FFC72C]/10 blur-[110px]" />
        <Logo />
        <div className="relative mt-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/spices/blended-masala.png" alt="" className="mb-8 w-56 drop-shadow-[0_30px_30px_rgba(0,0,0,0.5)] xl:w-64" />
          <h2 className="font-serif text-5xl leading-[1.02] xl:text-6xl">
            Pure spices.<br />
            <span className="bg-gradient-to-r from-[#F7DDA0] to-[#D49A3A] bg-clip-text italic text-transparent">Real taste.</span>
          </h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-[#F6EAD7]/70">
            Freshly ground masala from {BRAND.first}{BRAND.second} — delivered to your kitchen.
          </p>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <li className="flex items-center gap-2"><Leaf size={17} className="text-[#D49A3A]" /> 100% natural</li>
            <li className="flex items-center gap-2"><ShieldCheck size={17} className="text-[#D49A3A]" /> Lab tested</li>
            <li className="flex items-center gap-2"><Truck size={17} className="text-[#D49A3A]" /> Free delivery over ₹499</li>
          </ul>
        </div>
      </aside>

      {/* form */}
      <main className="relative flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          {back ? (
            <Link href="/" className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-neutral-700 transition hover:bg-white">
              <ArrowLeft size={16} /> Back to shop
            </Link>
          ) : <span />}
          <span className="lg:hidden"><Logo tone="dark" /></span>
        </div>

        <div className="flex flex-1 items-center justify-center py-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }}
            className="w-full max-w-[440px]"
          >
            <h1 className="font-heading text-[30px] font-extrabold leading-tight tracking-tight text-neutral-950 sm:text-[36px]">{title}</h1>
            {subtitle && <p className="mt-2 text-[15px] text-neutral-600">{subtitle}</p>}
            <div className="mt-8">{children}</div>
          </motion.div>
        </div>
      </main>
    </div>
  )
}
