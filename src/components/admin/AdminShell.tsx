'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { AnimatePresence, motion } from 'motion/react'
import toast from 'react-hot-toast'
import {
  ArrowRight, Camera, ChevronDown, CornerDownLeft, FileText, Loader2, LogOut, Menu, Moon, PackageSearch, Search, Store, Sun, Trash2, UserRound, X,
} from 'lucide-react'
import { adminSidebarMenu } from '@/lib/adminSidebarMenu'
import { BRAND } from '@/components/BrandLogo'
import AlertCenter from '@/components/admin/OrderAlerts'

export type AdminUser = { name: string; email: string; image?: string | null }

/* ───────────────────────────── helpers ───────────────────────────── */

type Page = { title: string; group?: string; url: string }
const PAGES: Page[] = adminSidebarMenu.flatMap((m) =>
  m.submenu ? m.submenu.map((s) => ({ title: s.title, group: m.title, url: s.url })) : [{ title: m.title, url: m.url }],
)

function pageTitle(path: string) {
  const exact = PAGES.find((p) => p.url === path)
  if (exact) return exact.title === 'Overview' ? exact.group ?? 'Dashboard' : exact.title
  if (path.startsWith('/admin/grocery/edit')) return 'Edit product'
  return 'Dashboard'
}

const initials = (name: string) => name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase() || 'AD'

function useClickOutside(ref: React.RefObject<HTMLElement | null>, onOut: () => void) {
  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOut()
    }
    document.addEventListener('mousedown', fn)
    return () => document.removeEventListener('mousedown', fn)
  }, [ref, onOut])
}

function Avatar({ user, size = 36 }: { user: AdminUser; size?: number }) {
  return user.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={user.image} alt="" referrerPolicy="no-referrer" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-full bg-[#F2541B] text-xs font-bold text-white" style={{ width: size, height: size }}>
      {initials(user.name)}
    </span>
  )
}

/* ───────────────────────────── theme ───────────────────────────── */

export const THEME_KEY = 'lazzatbits:admin-theme'
const DARK_CLASSES = ['admin-dark', 'dark']

/** Light / dark for the admin only. The class is set before paint by the admin layout; removed when leaving admin. */
function useAdminTheme() {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    setDark(document.documentElement.classList.contains('admin-dark')) // eslint-disable-line react-hooks/set-state-in-effect -- read what the layout script applied
    return () => document.documentElement.classList.remove(...DARK_CLASSES) // storefront stays light
  }, [])
  const toggle = useCallback(() => {
    setDark((d) => {
      const next = !d
      document.documentElement.classList.toggle('admin-dark', next)
      document.documentElement.classList.toggle('dark', next)
      try {
        localStorage.setItem(THEME_KEY, next ? 'dark' : 'light')
      } catch {
        /* storage blocked */
      }
      return next
    })
  }, [])
  return { dark, toggle }
}

/* ───────────────────────────── sidebar ───────────────────────────── */

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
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

        const groupActive = item.submenu.some((s) => s.url.split('?')[0] === pathname)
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
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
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
          <span className="block text-[17px] font-bold text-neutral-900">
            {BRAND.first}
            <span className="text-[#F2541B]">{BRAND.second}</span>
          </span>
          <span className="block text-[11px] font-medium text-neutral-500">Admin Panel</span>
        </span>
      </Link>
      <SidebarNav onNavigate={onNavigate} />
    </div>
  )
}

/* ───────────────────────────── search ───────────────────────────── */

type Hit = { key: string; group: 'Pages' | 'Orders' | 'Products'; title: string; sub?: string; href: string; image?: string }

function GlobalSearch({ autoFocus, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [remote, setRemote] = useState<{ orders: Hit[]; products: Hit[] }>({ orders: [], products: [] })
  const [loading, setLoading] = useState(false)
  const [cursor, setCursor] = useState(0)
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  useClickOutside(boxRef, () => setOpen(false))

  // Ctrl/⌘ + K or "/" focuses search from anywhere in the admin
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [autoFocus])

  const term = q.trim()
  useEffect(() => {
    if (term.replace(/^#/, '').length < 2) {
      setRemote({ orders: [], products: [] }) // short query → no remote results
      return
    }
    const ctrl = new AbortController()
    const id = setTimeout(async () => {
      setLoading(true)
      try {
        const r = await fetch(`/api/admin/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal, cache: 'no-store' })
        const d = r.ok ? await r.json() : { orders: [], products: [] }
        setRemote({
          orders: (d.orders ?? []).map((o: { _id: string; code: string; customer: string; total: number; status: string }) => ({
            key: `o${o._id}`,
            group: 'Orders' as const,
            title: `#${o.code} · ${o.customer}`,
            sub: `₹${Math.round(o.total).toLocaleString('en-IN')} · ${o.status}`,
            href: `/admin/manage-orders?q=${o.code}`,
          })),
          products: (d.products ?? []).map((p: { _id: string; name: string; image?: string; category?: string; stock?: number }) => ({
            key: `p${p._id}`,
            group: 'Products' as const,
            title: p.name,
            sub: `${p.category ?? ''}${p.stock != null ? ` · ${p.stock} in stock` : ''}`,
            href: `/admin/grocery/edit/${p._id}`,
            image: p.image,
          })),
        })
      } catch {
        /* aborted / offline */
      } finally {
        setLoading(false)
      }
    }, 220)
    return () => {
      clearTimeout(id)
      ctrl.abort()
    }
  }, [term])

  const lower = term.toLowerCase()
  const pages: Hit[] = lower
    ? PAGES.filter((p) => `${p.title} ${p.group ?? ''}`.toLowerCase().includes(lower))
        .slice(0, 5)
        .map((p) => ({ key: `g${p.url}`, group: 'Pages' as const, title: p.title, sub: p.group, href: p.url }))
    : []
  const hits = [...pages, ...remote.orders, ...remote.products]
  const active = Math.min(cursor, Math.max(0, hits.length - 1))

  const go = (h: Hit) => {
    setQ('')
    setOpen(false)
    onDone?.()
    router.push(h.href)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => Math.min(c + 1, hits.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => Math.max(c - 1, 0))
    } else if (e.key === 'Enter' && hits[active]) {
      e.preventDefault()
      go(hits[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
      inputRef.current?.blur()
      onDone?.()
    }
  }

  return (
    <div ref={boxRef} className="relative w-full max-w-xl">
      <div className="flex h-11 items-center rounded-full border border-neutral-200 bg-neutral-50 px-4 transition focus-within:border-[#F2541B] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#F2541B]/10">
        <Search size={17} className="shrink-0 text-neutral-400" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
            setCursor(0)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search orders, products, pages…"
          className="min-w-0 flex-1 bg-transparent px-3 text-sm text-neutral-800 placeholder:text-neutral-400 focus:outline-none"
          aria-label="Search admin"
          role="combobox"
          aria-expanded={open && !!term}
          aria-controls="admin-search-results"
          aria-activedescendant={hits[active] ? `hit-${hits[active].key}` : undefined}
        />
        {loading ? (
          <Loader2 size={15} className="animate-spin text-neutral-400" />
        ) : q ? (
          <button type="button" onClick={() => setQ('')} aria-label="Clear" className="text-neutral-400 hover:text-neutral-700">
            <X size={15} />
          </button>
        ) : (
          <kbd className="hidden rounded-md border border-neutral-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-neutral-400 lg:block">Ctrl K</kbd>
        )}
      </div>

      {open && term && (
        <div id="admin-search-results" role="listbox" className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-neutral-100 bg-white py-2 shadow-xl">
          {hits.length === 0 && !loading && <p className="px-4 py-3 text-sm text-neutral-500">No results for “{q}”. Try an order number, customer name, phone or product.</p>}
          {(['Pages', 'Orders', 'Products'] as const).map((g) => {
            const list = hits.filter((h) => h.group === g)
            if (!list.length) return null
            return (
              <div key={g}>
                <p className="px-4 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-neutral-400">{g}</p>
                {list.map((h) => {
                  const i = hits.indexOf(h)
                  return (
                    <button
                      key={h.key}
                      id={`hit-${h.key}`}
                      role="option"
                      aria-selected={i === active}
                      onMouseEnter={() => setCursor(i)}
                      onClick={() => go(h)}
                      className={`flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left text-sm ${i === active ? 'bg-[#FFF3EC]' : ''}`}
                    >
                      {g === 'Products' ? (
                        h.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={h.image} alt="" className="h-8 w-8 shrink-0 rounded-lg bg-neutral-100 object-contain" />
                        ) : (
                          <PackageSearch size={18} className="shrink-0 text-neutral-400" />
                        )
                      ) : g === 'Orders' ? (
                        <FileText size={17} className="shrink-0 text-neutral-400" />
                      ) : (
                        <ArrowRight size={16} className="shrink-0 text-neutral-300" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-neutral-800">{h.title}</span>
                        {h.sub && <span className="block truncate text-xs capitalize text-neutral-400">{h.sub}</span>}
                      </span>
                      {i === active && <CornerDownLeft size={14} className="shrink-0 text-neutral-300" />}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ───────────────────────────── profile ───────────────────────────── */

function ProfileDialog({ user, onClose, onSaved }: { user: AdminUser; onClose: () => void; onSaved: (u: AdminUser) => void }) {
  const [name, setName] = useState(user.name)
  const [image, setImage] = useState<string | null>(user.image ?? null)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const upload = async (file: File) => {
    if (!file.type.startsWith('image/')) return toast.error('Choose an image file')
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be under 5 MB')
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('image', file)
      const r = await fetch('/api/admin/upload-image', { method: 'POST', body: fd })
      const d = await r.json()
      if (!r.ok) throw new Error(d.message)
      setImage(d.url)
    } catch (e) {
      toast.error((e as Error).message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const save = async () => {
    setSaving(true)
    try {
      const r = await fetch('/api/admin/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, image: image ?? '' }) })
      const d = await r.json()
      if (!r.ok) throw new Error(d.message)
      toast.success('Profile updated')
      onSaved(d.user)
    } catch (e) {
      toast.error((e as Error).message || 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  const preview: AdminUser = { ...user, name: name || user.name, image }

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Edit profile" className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-lg font-bold text-neutral-900">Edit profile</h3>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100">
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-col items-center gap-3">
          <button type="button" onClick={() => fileRef.current?.click()} className="group relative cursor-pointer rounded-full" aria-label="Change profile photo">
            <Avatar user={preview} size={96} />
            <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white opacity-0 transition group-hover:opacity-100">
              {uploading ? <Loader2 className="animate-spin" /> : <Camera />}
            </span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          <div className="flex gap-2">
            <button onClick={() => fileRef.current?.click()} disabled={uploading} className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:border-neutral-900">
              {uploading ? 'Uploading…' : 'Change photo'}
            </button>
            {image && (
              <button onClick={() => setImage(null)} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">
                <Trash2 size={13} /> Remove
              </button>
            )}
          </div>
        </div>

        <label className="mt-5 block">
          <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-500">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm outline-none focus:border-[#F2541B] focus:bg-white" />
        </label>
        <p className="mt-2 text-xs text-neutral-400">{user.email}</p>

        <button onClick={save} disabled={saving || uploading || name.trim().length < 2} className="mt-5 w-full rounded-xl bg-[#F2541B] py-3 text-sm font-bold text-white hover:bg-[#D9430E] disabled:opacity-50">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  )
}

function ProfileMenu({ user, onEdit, dark, toggleTheme }: { user: AdminUser; onEdit: () => void; dark: boolean; toggleTheme: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex cursor-pointer items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition hover:bg-neutral-100" aria-expanded={open} aria-label="Account menu">
        <Avatar user={user} size={36} />
        <span className="hidden text-left leading-tight xl:block">
          <span className="block max-w-32 truncate text-[13px] font-semibold text-neutral-900">{user.name}</span>
          <span className="block text-[11px] text-neutral-500">Owner</span>
        </span>
        <ChevronDown size={15} className={`hidden text-neutral-500 transition sm:block ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-xl"
          >
            <div className="flex items-center gap-3 bg-[#FFF3EC] p-4">
              <Avatar user={user} size={42} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-neutral-900">{user.name}</p>
                <p className="truncate text-xs text-neutral-500">{user.email}</p>
              </div>
            </div>
            <div className="p-1.5">
              <button
                onClick={() => {
                  setOpen(false)
                  onEdit()
                }}
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-neutral-700 hover:bg-neutral-50"
              >
                <UserRound size={16} /> Edit profile & photo
              </button>
              <button onClick={toggleTheme} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-neutral-700 hover:bg-neutral-50 md:hidden">
                {dark ? <Sun size={16} /> : <Moon size={16} />} {dark ? 'Light mode' : 'Dark mode'}
              </button>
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

export default function AdminShell({ user: initialUser, children }: { user: AdminUser; children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [user, setUser] = useState(initialUser)
  const [editing, setEditing] = useState(false)
  const [mobileSearch, setMobileSearch] = useState(false)
  const { dark, toggle } = useAdminTheme()
  // the drawer remembers which page it was opened on, so navigating closes it
  const [drawerPath, setDrawerPath] = useState<string | null>(null)
  const drawerOpen = drawerPath === pathname
  const title = useMemo(() => pageTitle(pathname), [pathname])

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerPath(null)
    }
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
            <motion.div key="bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm lg:hidden" onClick={() => setDrawerPath(null)} />
            <motion.aside
              key="drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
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
        <header className="relative z-40 flex h-[68px] shrink-0 items-center gap-2 border-b border-neutral-100 bg-white/90 px-3 backdrop-blur md:gap-3 md:px-6">
          <button onClick={() => setDrawerPath(pathname)} aria-label="Open menu" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-neutral-100 lg:hidden">
            <Menu size={21} />
          </button>
          <h1 className="min-w-0 shrink truncate text-base font-bold text-neutral-900 md:text-lg lg:w-44 lg:shrink-0">{title}</h1>

          <div className="hidden min-w-0 flex-1 justify-center px-2 md:flex">
            <GlobalSearch />
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-0.5 md:ml-0 md:gap-1">
            <button onClick={() => setMobileSearch(true)} aria-label="Search" className="grid h-10 w-10 place-items-center rounded-full text-neutral-700 hover:bg-neutral-100 md:hidden">
              <Search size={19} />
            </button>
            <AlertCenter />
            <button
              onClick={toggle}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={dark ? 'Light mode' : 'Dark mode'}
              className="hidden h-10 w-10 cursor-pointer place-items-center rounded-full text-neutral-700 transition hover:bg-neutral-100 md:grid"
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <span className="mx-1 hidden h-7 w-px bg-neutral-200 md:block" />
            <ProfileMenu user={user} onEdit={() => setEditing(true)} dark={dark} toggleTheme={toggle} />
          </div>

          {/* mobile search overlay */}
          <AnimatePresence>
            {mobileSearch && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 flex items-center gap-2 bg-white px-3 md:hidden">
                <GlobalSearch autoFocus onDone={() => setMobileSearch(false)} />
                <button onClick={() => setMobileSearch(false)} className="shrink-0 px-2 text-sm font-semibold text-neutral-600">
                  Cancel
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">{children}</main>
      </div>

      {editing && (
        <ProfileDialog
          user={user}
          onClose={() => setEditing(false)}
          onSaved={(u) => {
            setUser(u)
            setEditing(false)
            router.refresh()
          }}
        />
      )}
    </div>
  )
}
