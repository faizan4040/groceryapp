'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { AnimatePresence, motion } from 'motion/react'
import { Bell, ChevronDown, LogOut, Menu, Search, Store, X, ArrowRight, PackageSearch } from 'lucide-react'
import { adminSidebarMenu } from '@/lib/adminSidebarMenu'
import { BRAND } from '@/components/BrandLogo'
import OrderAlerts, { NEW_ORDER_EVENT } from '@/components/admin/OrderAlerts'
import type { NewOrderAlert } from '@/lib/notifyAdmins'

export type AdminUser = { name: string; email: string; image?: string | null }

/* ───────────────────────────── helpers ───────────────────────────── */

type Page = { title: string; group?: string; url: string }
const PAGES: Page[] = adminSidebarMenu.flatMap((m) =>
  m.submenu ? m.submenu.map((s) => ({ title: s.title, group: m.title, url: s.url })) : [{ title: m.title, url: m.url }],
)

const pageTitle = (path: string) => PAGES.find((p) => p.url === path)?.title ?? 'Dashboard'

const initials = (name: string) => name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase() || 'AD'

const timeAgo = (iso: string) => {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

function useClickOutside(ref: React.RefObject<HTMLElement | null>, onOut: () => void) {
  useEffect(() => {
    const fn = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onOut() }
    document.addEventListener('mousedown', fn)
    return () => document.removeEventListener('mousedown', fn)
  }, [ref, onOut])
}

function Avatar({ user, size = 36 }: { user: AdminUser; size?: number }) {
  return user.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={user.image} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-[#F2541B] text-xs font-bold text-white" style={{ width: size, height: size }}>
      {initials(user.name)}
    </span>
  )
}

/* ───────────────────────────── sidebar ───────────────────────────── */

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  // every group starts open; the admin can close/reopen any of them
  const [closed, setClosed] = useState<Record<string, boolean>>({})

  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-6 [scrollbar-width:none]">
      {adminSidebarMenu.map((item) => {
        const Icon = item.icon
        const active = pathname === item.url

        if (!item.submenu) {
          return (
            <Link
              key={item.title}
              href={item.url}
              onClick={onNavigate}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-[15.5px] font-semibold transition ${
                active ? 'bg-[#F2541B] text-white shadow-md shadow-[#F2541B]/30' : 'text-neutral-700 hover:bg-[#FFF1EA] hover:text-neutral-900'
              }`}
            >
              <Icon size={21} /> {item.title}
            </Link>
          )
        }

        const groupActive = item.submenu.some((s) => s.url === pathname)
        const open = !closed[item.title]
        return (
          <div key={item.title} className="pt-2">
            <button
              type="button"
              onClick={() => setClosed((c) => ({ ...c, [item.title]: open }))}
              aria-expanded={open}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-4 py-2 text-[15.5px] font-semibold transition hover:bg-[#FFF1EA] ${groupActive ? 'text-[#D9430E]' : 'text-neutral-800'}`}
            >
              <Icon size={21} />
              <span className="flex-1 text-left">{item.title}</span>
              <ChevronDown size={16} className={`text-neutral-400 transition-transform duration-200 ${open ? '' : '-rotate-90'}`} />
            </button>
            <AnimatePresence initial={false}>
            {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
            <div className="ml-[26px] mt-0.5 space-y-0.5 border-l border-neutral-200 pl-3">
              {item.submenu.map((s) => {
                const on = pathname === s.url
                return (
                  <Link
                    key={s.url}
                    href={s.url}
                    onClick={onNavigate}
                    className={`block rounded-lg px-3 py-2 text-[14.5px] transition ${
                      on ? 'bg-[#F2541B] font-semibold text-white shadow-sm shadow-[#F2541B]/30' : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                    }`}
                  >
                    {s.title}
                  </Link>
                )
              })}
            </div>
            </motion.div>
            )}
            </AnimatePresence>
          </div>
        )
      })}
    </nav>
  )
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col bg-white">
      <Link href="/admin/dashboard" onClick={onNavigate} className="flex items-center gap-3 px-6 py-6">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#F2541B] shadow-md shadow-[#F2541B]/30">
          <svg viewBox="0 0 32 32" className="h-5 w-5 text-white" aria-hidden>
            <path fill="currentColor" d="M22.5 6.5c-1.8-.4-3.2.5-3.9 1.6-.3-.7-.9-1.6-2-2.1l-.8 1.4c.8.4 1.3 1.1 1.4 1.8-5 1.2-7.6 6-9.3 10.3-1 2.5-2.4 5-4.6 6.6 4.3.9 9.6-.5 13.6-4.4 3.5-3.4 6.4-8.4 5.6-15.2z" />
          </svg>
        </span>
        <span className="leading-tight">
          <span className="block text-[17px] font-bold text-neutral-900">{BRAND.first}<span className="text-[#F2541B]">{BRAND.second}</span></span>
          <span className="block text-[11px] font-medium text-neutral-500">Admin Panel</span>
        </span>
      </Link>

      <SidebarNav onNavigate={onNavigate} />

    </div>
  )
}

/* ───────────────────────────── top bar pieces ───────────────────────────── */

type SearchProduct = { _id: string; name: string; image?: string; category?: string }

function GlobalSearch() {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [products, setProducts] = useState<SearchProduct[] | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))

  const load = () => {
    if (products) return
    fetch('/api/products').then((r) => r.json()).then((d) => setProducts(Array.isArray(d) ? d : [])).catch(() => setProducts([]))
  }

  const term = q.trim().toLowerCase()
  const pages = term ? PAGES.filter((p) => `${p.title} ${p.group ?? ''}`.toLowerCase().includes(term)).slice(0, 5) : []
  const prods = term && products ? products.filter((p) => `${p.name} ${p.category ?? ''}`.toLowerCase().includes(term)).slice(0, 5) : []

  const go = (url: string) => { setQ(''); setOpen(false); router.push(url) }

  return (
    <div ref={ref} className="relative w-full max-w-md">
      <form
        onSubmit={(e) => { e.preventDefault(); if (pages[0]) go(pages[0].url); else if (prods[0]) go('/admin/grocery/view-grocery') }}
        className="flex h-11 items-center rounded-full border border-neutral-200 bg-white px-4 transition focus-within:border-[#F2541B] focus-within:ring-4 focus-within:ring-[#F2541B]/10"
      >
        <Search size={17} className="shrink-0 text-neutral-400" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true) }}
          onFocus={() => { load(); setOpen(true) }}
          placeholder="Search pages, products…"
          className="min-w-0 flex-1 bg-transparent px-3 text-sm text-neutral-800 placeholder:text-neutral-400 focus:outline-none"
          aria-label="Search admin"
        />
        {q && <button type="button" onClick={() => setQ('')} aria-label="Clear" className="text-neutral-400 hover:text-neutral-700"><X size={15} /></button>}
      </form>

      {open && term && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-neutral-100 bg-white py-2 shadow-xl">
          {pages.length === 0 && prods.length === 0 && <p className="px-4 py-3 text-sm text-neutral-500">No results for “{q}”.</p>}
          {pages.length > 0 && <p className="px-4 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">Pages</p>}
          {pages.map((p) => (
            <button key={p.url} onClick={() => go(p.url)} className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-sm hover:bg-[#FFF3EC]">
              <span>{p.title}{p.group && <span className="text-neutral-400"> · {p.group}</span>}</span>
              <ArrowRight size={14} className="text-neutral-300" />
            </button>
          ))}
          {prods.length > 0 && <p className="px-4 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-neutral-400">Products</p>}
          {prods.map((p) => (
            <button key={p._id} onClick={() => go('/admin/grocery/view-grocery')} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left text-sm hover:bg-[#FFF3EC]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.image ? <img src={p.image} alt="" className="h-8 w-8 rounded-lg bg-neutral-100 object-contain" /> : <PackageSearch size={18} className="text-neutral-400" />}
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              <span className="text-xs capitalize text-neutral-400">{p.category}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

type Notification = { id: string; msg: string; time: string; tone: 'red' | 'amber' | 'green'; href: string; recent: boolean }

function Notifications() {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Notification[] | null>(null)
  const [seenAt, setSeenAt] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))

  useEffect(() => {
    let alive = true
    const load = async () => {
      const out: Notification[] = []
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const [stock, orders]: any[] = await Promise.all([
          fetch('/api/admin/stock-orders').then((r) => (r.ok ? r.json() : {})),
          fetch('/api/admin/get-orders?limit=5').then((r) => (r.ok ? r.json() : {})),
        ])
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        for (const i of (stock.items ?? []) as any[]) {
          if (Number(i.stock) > 5) continue
          out.push({
            id: `s-${i._id}`,
            msg: Number(i.stock) === 0 ? `Out of stock: ${i.name}` : `Low stock: ${i.name} — ${i.stock} left`,
            time: i.updatedAt ?? new Date().toISOString(),
            tone: Number(i.stock) === 0 ? 'red' : 'amber',
            href: '/admin/manage-orders/stock-orders',
            recent: false,
          })
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        for (const o of (orders.orders ?? []) as any[]) {
          out.push({ id: `o-${o._id}`, msg: `New order #${String(o._id).slice(-6).toUpperCase()} received`, time: o.createdAt, tone: 'green', href: '/admin/manage-orders', recent: false })
        }
      } catch { /* network issue — keep previous list */ }
      const now = Date.now()
      out.forEach((n) => { n.recent = now - new Date(n.time).getTime() < 86_400_000 })
      out.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
      if (alive) setItems(out.slice(0, 8))
    }
    load()
    const id = setInterval(load, 30_000)

    // instant: a new order arrived over the socket
    const onNew = (e: Event) => {
      const a = (e as CustomEvent<NewOrderAlert>).detail
      setItems((prev) => [
        {
          id: `o-${a.orderId}`,
          msg: `New order #${a.code} — ₹${Math.round(a.total).toLocaleString('en-IN')} (${a.payment === 'cod' ? 'COD' : 'paid online'})`,
          time: a.createdAt,
          tone: 'green' as const,
          href: '/admin/manage-orders',
          recent: true,
        },
        ...(prev ?? []).filter((n) => n.id !== `o-${a.orderId}`),
      ].slice(0, 8))
    }
    window.addEventListener(NEW_ORDER_EVENT, onNew)
    return () => { alive = false; clearInterval(id); window.removeEventListener(NEW_ORDER_EVENT, onNew) }
  }, [])

  const unread = (items ?? []).filter((n) => n.recent && new Date(n.time).getTime() > seenAt).length
  const dot = { red: 'bg-red-500', amber: 'bg-amber-400', green: 'bg-emerald-500' }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => { setOpen((o) => !o); setSeenAt(Date.now()) }}
        aria-label="Notifications"
        className="relative grid h-11 w-11 cursor-pointer place-items-center rounded-full text-neutral-700 transition hover:bg-neutral-100"
      >
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#F2541B] px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-xl"
          >
            <p className="border-b border-neutral-100 px-4 py-3 text-sm font-bold text-neutral-900">Notifications</p>
            <div className="max-h-80 overflow-y-auto">
              {items === null && <p className="px-4 py-6 text-center text-sm text-neutral-400">Loading…</p>}
              {items?.length === 0 && <p className="px-4 py-6 text-center text-sm text-neutral-400">All caught up!</p>}
              {items?.map((n) => (
                <Link key={n.id} href={n.href} onClick={() => setOpen(false)} className="flex items-start gap-3 px-4 py-3 hover:bg-[#FFF3EC]">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot[n.tone]}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] text-neutral-800">{n.msg}</span>
                    <span className="block text-[11px] text-neutral-400">{timeAgo(n.time)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function ProfileMenu({ user }: { user: AdminUser }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex cursor-pointer items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition hover:bg-neutral-100" aria-expanded={open}>
        <Avatar user={user} size={38} />
        <span className="hidden text-left leading-tight md:block">
          <span className="block max-w-32 truncate text-[13px] font-semibold text-neutral-900">{user.name}</span>
          <span className="block text-[11px] text-neutral-500">Owner</span>
        </span>
        <ChevronDown size={15} className={`text-neutral-500 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-xl"
          >
            <div className="flex items-center gap-3 bg-[#FFF3EC] p-4">
              <Avatar user={user} size={40} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-neutral-900">{user.name}</p>
                <p className="truncate text-xs text-neutral-500">{user.email}</p>
              </div>
            </div>
            <div className="p-1.5">
              <Link href="/" target="_blank" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-neutral-700 hover:bg-neutral-50">
                <Store size={16} /> Visit store
              </Link>
              <button onClick={() => signOut({ callbackUrl: '/login' })} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-red-600 hover:bg-red-50">
                <LogOut size={16} /> Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ───────────────────────────── shell ───────────────────────────── */

export default function AdminShell({ user, children }: { user: AdminUser; children: React.ReactNode }) {
  const pathname = usePathname()
  // the drawer remembers which page it was opened on, so navigating closes it
  const [drawerPath, setDrawerPath] = useState<string | null>(null)
  const drawerOpen = drawerPath === pathname
  const title = useMemo(() => pageTitle(pathname), [pathname])

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawerPath(null) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F7F5F2]">
      {/* desktop sidebar */}
      <aside className="hidden w-[260px] shrink-0 border-r border-neutral-100 lg:block">
        <SidebarBody />
      </aside>

      {/* mobile drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              key="bg"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm lg:hidden"
              onClick={() => setDrawerPath(null)}
            />
            <motion.aside
              key="drawer"
              initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-[280px] shadow-2xl lg:hidden"
            >
              <button onClick={() => setDrawerPath(null)} aria-label="Close menu" className="absolute right-3 top-6 z-10 grid h-9 w-9 place-items-center rounded-full hover:bg-neutral-100">
                <X size={18} />
              </button>
              <SidebarBody onNavigate={() => setDrawerPath(null)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* header */}
        <header className="flex h-[76px] shrink-0 items-center gap-3 border-b border-neutral-100 bg-white px-4 md:px-8">
          <button onClick={() => setDrawerPath(pathname)} aria-label="Open menu" className="grid h-10 w-10 place-items-center rounded-full hover:bg-neutral-100 lg:hidden">
            <Menu size={21} />
          </button>
          <h1 className="shrink-0 text-lg font-bold text-neutral-900 md:text-xl">{title}</h1>
          <div className="hidden flex-1 justify-center px-6 md:flex">
            <GlobalSearch />
          </div>
          <div className="ml-auto flex items-center gap-1 md:ml-0 md:gap-2">
            <OrderAlerts />
            <Notifications />
            <span className="mx-1 hidden h-7 w-px bg-neutral-200 md:block" />
            <ProfileMenu user={user} />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">{children}</main>
      </div>
    </div>
  )
}
