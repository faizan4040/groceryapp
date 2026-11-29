'use client'

import React, { useState, useRef, useEffect, useMemo } from 'react'
import {
  ShoppingBag, User, Search, Box, LogOut, LocateFixed, MapPin, X, Loader2,
  Menu, ChevronDown, ChevronRight, Truck, HelpCircle, ArrowRight, Tag, Home,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { motion, AnimatePresence } from 'motion/react'
import { useSelector } from 'react-redux'
import { RootState } from '@/redux/store'
import CartSidebar from '@/app/user/cartsidebar/page'
import Logo from '@/components/BrandLogo'

/* ─────────────────────────── types & constants ─────────────────────────── */

interface NavUser {
  _id: unknown
  name: string
  email: string
  mobile?: string
  role: 'user' | 'deliveryBoy' | 'admin'
  image?: string
}

interface SearchProduct {
  _id: string
  name: string
  category?: string
  price?: number
  unit?: string
  image?: string
}

const NAV_LINKS: { label: string; href: string; dropdown?: boolean; badge?: string }[] = [
  { label: 'Shop', href: '/#shop', dropdown: true },
  { label: 'Shop All', href: '/#shop' },
  { label: 'Recipes', href: '/blog', badge: 'NEW' },
  { label: 'About', href: '/aboutus' },
  { label: 'Contact', href: '/contactus' },
]

type NavCategory = { _id: string; name: string; image?: string }
const catHref = (name: string) => `/?category=${encodeURIComponent(name)}#shop`

const DEFAULT_LOCATION = 'Select location'

/* ─────────────────────────────── Search ─────────────────────────────── */

/** Inline search that lives inside the header bar; results drop down beneath the input. */
function HeaderSearch({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [products, setProducts] = useState<SearchProduct[] | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    fetch('/api/products')
      .then((r) => r.json())
      .then((d) => { if (alive) setProducts(Array.isArray(d) ? d : []) })
      .catch(() => { if (alive) setProducts([]) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q || !products) return []
    return products
      .filter((p) => p.name?.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q))
      .slice(0, 6)
  }, [query, products])

  const go = (id: string) => {
    setQuery('')
    onClose()
    router.push(`/products/${id}`)
  }

  return (
    <div className="relative w-full">
      <form
        onSubmit={(e) => { e.preventDefault(); if (results[0]) go(results[0]._id) }}
        className="flex items-center h-11 rounded-full bg-white border border-black/10 focus-within:border-neutral-900 transition"
      >
        <Search size={19} strokeWidth={1.7} className="ml-4 text-neutral-500 shrink-0" />
        <input
          type="text"
          value={query}
          autoFocus
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search garam masala, haldi, lal mirch…"
          className="flex-1 min-w-0 bg-transparent px-3 text-[15px] text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          aria-label="Search products"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} className="mr-3 text-xs font-medium text-neutral-500 hover:text-neutral-900 cursor-pointer">
            Clear
          </button>
        )}
      </form>

      <AnimatePresence>
        {query.trim() && (
          <motion.div
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 top-full mt-2 bg-white rounded-2xl border border-black/5 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.25)] overflow-hidden z-50"
          >
            {loading && (
              <div className="flex items-center gap-2 px-4 py-4 text-sm text-neutral-500">
                <Loader2 size={16} className="animate-spin text-red-600" /> Searching…
              </div>
            )}
            {!loading && results.length === 0 && (
              <p className="px-4 py-4 text-sm text-neutral-500">No masala found for “{query}”.</p>
            )}
            {!loading && results.map((p) => (
              <button
                key={p._id}
                onClick={() => go(p._id)}
                className="flex items-center gap-3 w-full px-4 py-2.5 text-left hover:bg-[#F6F4F0] transition cursor-pointer"
              >
                <span className="w-11 h-11 rounded-lg bg-[#F6F4F0] overflow-hidden shrink-0 isolate">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.image && <img src={p.image} alt="" className="w-full h-full object-contain mix-blend-multiply" />}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-neutral-900 truncate">{p.name}</span>
                  <span className="block text-xs text-neutral-500 capitalize truncate">{p.category}{p.unit ? ` · ${p.unit}` : ''}</span>
                </span>
                {p.price != null && <span className="text-sm font-semibold text-neutral-900">₹{p.price}</span>}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ──────────────────────────── Location picker ──────────────────────────── */

function useLocationSearch(onSave: (address: string) => void) {
  const [detecting, setDetecting] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<any[]>([])

  const save = (address: string) => { onSave(address); setQuery(''); setResults([]) }

  const detect = () => {
    if (!navigator.geolocation) { alert('Geolocation not supported by your browser.'); return }
    setDetecting(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
        try {
          const res = await fetch(`/api/reverse-location?lat=${latitude}&lon=${longitude}`)
          const data = await res.json()
          if (data?.display_name) save(data.display_name)
        } catch (err) {
          console.error('Location detect error:', err)
        } finally { setDetecting(false) }
      },
      () => { setDetecting(false); alert('Could not retrieve your location. Please allow location access.') },
    )
  }

  const search = async (value: string) => {
    setQuery(value)
    if (value.length < 3) { setResults([]); return }
    try {
      const res = await fetch(`/api/location?q=${encodeURIComponent(value)}`)
      const data = await res.json()
      setResults(Array.isArray(data) ? data : [])
    } catch (err) { console.error('Search error:', err) }
  }

  return { detecting, query, results, save, detect, search }
}

function LocationPanel({ onSave }: { onSave: (address: string) => void }) {
  const { detecting, query, results, save, detect, search } = useLocationSearch(onSave)
  return (
    <div className="space-y-2.5">
      <button
        onClick={detect} disabled={detecting}
        className="flex items-center gap-3 w-full p-3 rounded-xl bg-neutral-900 text-white hover:bg-neutral-800 transition disabled:opacity-60 cursor-pointer"
      >
        {detecting ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}
        <span className="font-medium text-sm">{detecting ? 'Detecting…' : 'Use my current location'}</span>
      </button>
      <input
        value={query}
        onChange={(e) => search(e.target.value)}
        placeholder="Or search area, street, city…"
        className="w-full border border-black/10 rounded-xl py-2.5 px-3 text-sm bg-white focus:outline-none focus:border-neutral-900"
      />
      {results.length > 0 && (
        <div className="max-h-48 overflow-y-auto rounded-xl border border-black/5 bg-white divide-y divide-black/5">
          {results.map((item: any) => (
            <button key={item.place_id} onClick={() => save(item.display_name)} className="flex items-start gap-2.5 w-full text-left px-3 py-2.5 hover:bg-[#F6F4F0] transition cursor-pointer">
              <MapPin size={14} className="mt-0.5 shrink-0 text-red-600" />
              <span className="text-sm text-neutral-700 leading-snug">{item.display_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const shortLocation = (loc: string) => (loc === DEFAULT_LOCATION ? loc : loc.split(',').slice(0, 2).join(', '))

/** Segmented pill beside the logo: dark "Deliver to" chip + current area. */
function LocationPill({ location, onSave }: { location: string; onSave: (address: string) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center h-10 p-1 rounded-full bg-black/[0.06] hover:bg-black/[0.09] transition cursor-pointer"
      >
        <span className="flex items-center gap-1.5 h-full px-3.5 rounded-full bg-neutral-900 text-white text-sm font-medium">
          <MapPin size={14} /> Deliver to
        </span>
        <span className="px-3 text-sm text-neutral-500 truncate max-w-40">{shortLocation(location)}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.16 }}
            className="absolute left-0 top-full mt-3 w-80 p-3 bg-[#F6F4F0] rounded-2xl border border-black/5 shadow-2xl z-50"
          >
            <LocationPanel onSave={(a) => { onSave(a); setOpen(false) }} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ───────────────────────────────── Avatar ───────────────────────────────── */

function Avatar({ user, size = 36 }: { user: NavUser | null; size?: number }) {
  return (
    <span
      className="rounded-full overflow-hidden bg-neutral-900 text-white flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      {user?.image
        ? <Image src={user.image} alt={user.name} width={size} height={size} className="object-cover w-full h-full" />
        : user?.name
          ? <span className="text-sm font-semibold">{user.name.charAt(0).toUpperCase()}</span>
          : <User size={size * 0.5} />}
    </span>
  )
}

/* ───────────────────────────────── Navbar ───────────────────────────────── */

/**
 * Light cream header. The `overlay` prop is kept for compatibility with existing
 * callers; the header is now always a solid sticky bar so it never covers the hero.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const Navbar = ({ user, overlay = false }: { user?: NavUser; overlay?: boolean }) => {
  const pathname = usePathname()
  const reduxUser = useSelector((state: RootState) => state.user.userData)
  const currentUser: NavUser | null = (user as NavUser) ?? (reduxUser as NavUser | null) ?? null

  const [accountOpen, setAccountOpen] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [location, setLocation] = useState(DEFAULT_LOCATION)
  const [mounted, setMounted] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [cats, setCats] = useState<NavCategory[]>([])

  // categories come from Admin → Category (only those show in the Shop menu)
  useEffect(() => {
    let alive = true
    fetch('/api/admin/add-category')
      .then((r) => (r.ok ? r.json() : { categories: [] }))
      .then((d) => { if (alive) setCats(Array.isArray(d.categories) ? d.categories : []) })
      .catch(() => {})
    return () => { alive = false }
  }, [])
  const accountRef = useRef<HTMLDivElement>(null)
  const shopRef = useRef<HTMLLIElement>(null)
  const searchRef = useRef<HTMLDivElement>(null)

  const cartItems = useSelector((state: RootState) => state.cart.cartData)
  const totalItems = cartItems.reduce((total, item) => total + (item.quantity || 1), 0)

  const isAdmin = currentUser?.role === 'admin'
  const isDeliveryBoy = currentUser?.role === 'deliveryBoy'

  useEffect(() => {
    setMounted(true)
    try {
      const saved = localStorage.getItem('deliveryLocation')
      if (saved) setLocation(saved)
    } catch { /* storage unavailable */ }
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node
      if (accountRef.current && !accountRef.current.contains(t)) setAccountOpen(false)
      if (shopRef.current && !shopRef.current.contains(t)) setShopOpen(false)
      if (searchRef.current && !searchRef.current.contains(t)) setSearchOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setSearchOpen(false); setAccountOpen(false); setShopOpen(false); setDrawerOpen(false) }
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onClick); document.removeEventListener('keydown', onKey) }
  }, [])

  useEffect(() => { setDrawerOpen(false); setAccountOpen(false); setShopOpen(false); setSearchOpen(false) }, [pathname])

  useEffect(() => {
    document.body.style.overflow = drawerOpen || cartOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [drawerOpen, cartOpen])

  const saveLocation = (address: string) => {
    try { localStorage.setItem('deliveryLocation', address) } catch { /* ignore */ }
    setLocation(address)
  }

  const isActive = (href: string) => (href === '/' ? pathname === '/' : !href.startsWith('/#') && pathname.startsWith(href))
  const roleLabel = currentUser?.role === 'deliveryBoy' ? 'Delivery Partner' : currentUser?.role

  // admins have their own panel header
  if (isAdmin) return <CartSidebar open={cartOpen} onClose={() => setCartOpen(false)} />

  const iconBtn = 'relative w-10 h-10 rounded-full flex items-center justify-center text-neutral-900 hover:bg-black/[0.06] transition cursor-pointer'
  const ICON = { size: 23, strokeWidth: 1.6 }

  return (
    <>
      <CartSidebar open={cartOpen} onClose={() => setCartOpen(false)} />

      {/* ── Header ───────────────────────────────────────────────────── */}
      <header
        className={`sticky top-0 inset-x-0 z-50 bg-[#F6F4F0]/95 backdrop-blur-md border-b transition-shadow duration-300 ${
          scrolled ? 'border-black/10 shadow-[0_6px_20px_-12px_rgba(0,0,0,0.25)]' : 'border-black/5'
        }`}
      >
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-14 h-16 md:h-[76px] flex items-center gap-4 lg:gap-6">
          {/* left: logo + location pill */}
          <div className={`flex items-center gap-5 shrink-0 ${searchOpen ? 'hidden md:flex' : 'flex'}`}>
            <Logo tone="dark" />
            {!isDeliveryBoy && (
              <div className="hidden xl:block">
                <LocationPill location={location} onSave={saveLocation} />
              </div>
            )}
          </div>

          {/* centre: nav links, or the inline search when open */}
          <div ref={searchRef} className="flex-1 min-w-0 flex justify-center">
            <AnimatePresence mode="wait" initial={false}>
              {searchOpen ? (
                <motion.div
                  key="search"
                  initial={{ opacity: 0, scaleX: 0.92 }} animate={{ opacity: 1, scaleX: 1 }} exit={{ opacity: 0, scaleX: 0.92 }}
                  transition={{ duration: 0.18 }}
                  className="flex items-center gap-2 w-full max-w-2xl"
                >
                  <HeaderSearch onClose={() => setSearchOpen(false)} />
                  <button onClick={() => setSearchOpen(false)} className={`${iconBtn} shrink-0`} aria-label="Close search">
                    <X {...ICON} />
                  </button>
                </motion.div>
              ) : (
                <motion.ul
                  key="links"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="hidden lg:flex items-center gap-1 xl:gap-4"
                >
                  {NAV_LINKS.map((l) => {
                    const active = isActive(l.href)
                    const cls = `relative flex items-center gap-1 px-2 py-2 text-[16px] tracking-[-0.01em] text-neutral-900 transition hover:opacity-60 ${active ? 'font-semibold' : 'font-normal'}`

                    if (l.dropdown) {
                      if (cats.length === 0) return null
                      return (
                        <li key={l.label} ref={shopRef} className="relative">
                          <button onClick={() => setShopOpen((o) => !o)} className={`${cls} cursor-pointer`} aria-expanded={shopOpen}>
                            {l.label} <ChevronDown size={16} strokeWidth={2.2} className={`transition ${shopOpen ? 'rotate-180' : ''}`} />
                          </button>
                          <AnimatePresence>
                            {shopOpen && (
                              <motion.div
                                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                                transition={{ duration: 0.18 }}
                                className={`absolute left-1/2 -translate-x-1/2 top-full mt-5 bg-white border border-black/5 rounded-2xl shadow-2xl p-2.5 grid gap-1 ${cats.length > 6 ? 'w-[520px] grid-cols-2' : 'w-[280px] grid-cols-1'}`}
                              >
                                <p className={`px-2.5 pt-1 pb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-400 ${cats.length > 6 ? 'col-span-2' : ''}`}>Shop by category</p>
                                {cats.map((c) => (
                                  <Link key={c._id} href={catHref(c.name)} onClick={() => setShopOpen(false)} className="group/cat flex items-center gap-3 rounded-xl px-2.5 py-2 transition hover:bg-[#F6F4F0]">
                                    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#F6F4F0] ring-1 ring-black/5 transition group-hover/cat:bg-white">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      {c.image ? <img src={c.image} alt="" className="h-full w-full object-contain p-1" /> : <Tag size={16} className="text-neutral-400" />}
                                    </span>
                                    <span className="flex-1 text-sm font-medium capitalize text-neutral-800">{c.name}</span>
                                    <ChevronRight size={15} className="text-neutral-300 transition group-hover/cat:translate-x-0.5 group-hover/cat:text-neutral-700" />
                                  </Link>
                                ))}
                                <Link href="/#shop" onClick={() => setShopOpen(false)} className={`mt-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-neutral-900 hover:bg-red-600 text-white text-sm font-medium transition ${cats.length > 6 ? 'col-span-2' : ''}`}>
                                  Shop all products <ArrowRight size={15} />
                                </Link>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </li>
                      )
                    }
                    return (
                      <li key={l.label}>
                        <Link href={l.href} className={cls}>
                          {l.label}
                          {l.badge && (
                            <span className="ml-1.5 px-1.5 py-[1px] rounded border border-orange-400 bg-orange-50 text-[10px] font-semibold leading-tight text-orange-500">
                              {l.badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    )
                  })}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>

          {/* right icons */}
          <div className={`items-center gap-1 md:gap-2 shrink-0 ${searchOpen ? 'hidden md:flex' : 'flex'}`}>
            {!isDeliveryBoy && !searchOpen && (
              <button onClick={() => setSearchOpen(true)} className={iconBtn} aria-label="Open search">
                <Search {...ICON} />
              </button>
            )}

            <div ref={accountRef} className="relative hidden sm:block">
              {currentUser ? (
                <button onClick={() => setAccountOpen((p) => !p)} className={iconBtn} aria-label="Account menu">
                  {currentUser.image ? <Avatar user={currentUser} size={28} /> : <User {...ICON} />}
                </button>
              ) : (
                <Link href="/login" className={iconBtn} aria-label="Login">
                  <User {...ICON} />
                </Link>
              )}

              <AnimatePresence>
                {accountOpen && currentUser && (
                  <motion.div
                    initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="absolute right-0 top-full mt-3 w-64 bg-white border border-black/5 shadow-2xl rounded-2xl z-50 overflow-hidden"
                  >
                    <div className="flex items-center gap-3 p-4 bg-[#F6F4F0]">
                      <Avatar user={currentUser} size={42} />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-neutral-900 truncate">{currentUser.name}</p>
                        <p className="text-xs text-neutral-500 truncate">{currentUser.email}</p>
                        {roleLabel && <span className="mt-1 inline-block px-2 py-0.5 rounded-full bg-neutral-900 text-white text-[10px] font-semibold uppercase tracking-wide">{roleLabel}</span>}
                      </div>
                    </div>
                    <div className="p-1.5">
                      {!isDeliveryBoy && (
                        <Link href="/user/my-orders" className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F6F4F0] text-neutral-800 text-sm transition">
                          <Box size={16} /> My Orders
                        </Link>
                      )}
                      <Link href="/track" className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F6F4F0] text-neutral-800 text-sm transition">
                        <Truck size={16} /> Track Order
                      </Link>
                      <div className="h-px bg-black/5 my-1.5 mx-2" />
                      <button
                        onClick={() => { setAccountOpen(false); signOut({ callbackUrl: '/' }) }}
                        className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl hover:bg-red-600 hover:text-white text-red-600 text-sm font-medium transition cursor-pointer"
                      >
                        <LogOut size={16} /> Logout
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <Link href="/track" className={`${iconBtn} hidden md:flex w-auto px-2 gap-0.5`} aria-label="Track order">
              <Truck {...ICON} />
              <span className="text-[11px] font-bold tracking-tight">TRACK</span>
            </Link>

            {!isDeliveryBoy && (
              <button onClick={() => setCartOpen(true)} className={iconBtn} aria-label={`Cart, ${totalItems} items`}>
                <ShoppingBag {...ICON} />
                {mounted && totalItems > 0 && (
                  <motion.span
                    key={totalItems}
                    initial={{ scale: 0 }} animate={{ scale: 1 }}
                    className="absolute top-0.5 right-0 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] font-bold ring-2 ring-[#F6F4F0]"
                  >
                    {totalItems > 99 ? '99+' : totalItems}
                  </motion.span>
                )}
              </button>
            )}

            <button onClick={() => setDrawerOpen(true)} className={`${iconBtn} lg:hidden`} aria-label="Open menu">
              <Menu {...ICON} />
            </button>
          </div>
        </div>
      </header>

      {/* ── Mobile drawer ─────────────────────────────────────────────── */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-60 lg:hidden"
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              key="drawer"
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              className="fixed top-0 right-0 h-full w-[88%] max-w-sm bg-[#F6F4F0] text-neutral-900 z-70 lg:hidden flex flex-col shadow-2xl"
            >
              {/* top */}
              <div className="flex items-center justify-between px-5 h-16 shrink-0">
                <Logo tone="dark" />
                <button onClick={() => setDrawerOpen(false)} className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center cursor-pointer" aria-label="Close menu">
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 pb-4">
                {/* account card */}
                <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-sm">
                  <Avatar user={currentUser} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[15px] truncate">{currentUser ? `Hi, ${currentUser.name.split(' ')[0]}` : 'Welcome!'}</p>
                    {currentUser
                      ? <p className="text-xs text-neutral-500 truncate">{currentUser.email}</p>
                      : <p className="text-xs text-neutral-500">Sign in for orders & offers</p>}
                  </div>
                  {!currentUser && (
                    <Link href="/login" onClick={() => setDrawerOpen(false)} className="shrink-0 rounded-full bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white">Login</Link>
                  )}
                </div>

                {/* search */}
                {!isDeliveryBoy && (
                  <button
                    onClick={() => { setDrawerOpen(false); setSearchOpen(true) }}
                    className="mt-3 flex w-full cursor-pointer items-center gap-2.5 rounded-full bg-white px-4 py-3 text-sm text-neutral-400 shadow-sm"
                  >
                    <Search size={17} /> Search masala, haldi, mirch…
                  </button>
                )}

                {/* categories */}
                {cats.length > 0 && (
                  <>
                    <p className="px-1 pt-6 pb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-400">Shop by category</p>
                    <div className="overflow-hidden rounded-2xl bg-white shadow-sm divide-y divide-black/5">
                      {cats.map((c) => (
                        <Link key={c._id} href={catHref(c.name)} onClick={() => setDrawerOpen(false)} className="flex items-center gap-3 px-3.5 py-2.5 active:bg-[#F6F4F0]">
                          <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#F6F4F0]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {c.image ? <img src={c.image} alt="" className="h-full w-full object-contain p-1" /> : <Tag size={16} className="text-neutral-400" />}
                          </span>
                          <span className="flex-1 text-[15px] font-medium capitalize">{c.name}</span>
                          <ChevronRight size={16} className="text-neutral-300" />
                        </Link>
                      ))}
                      <Link href="/#shop" onClick={() => setDrawerOpen(false)} className="flex items-center justify-between px-3.5 py-3 text-sm font-semibold text-red-600">
                        Shop all products <ArrowRight size={15} />
                      </Link>
                    </div>
                  </>
                )}

                {/* pages */}
                <p className="px-1 pt-6 pb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-400">Explore</p>
                <div className="overflow-hidden rounded-2xl bg-white shadow-sm divide-y divide-black/5">
                  <Link href="/" onClick={() => setDrawerOpen(false)} className={`flex items-center gap-3 px-3.5 py-3 text-[15px] ${pathname === '/' ? 'font-semibold' : ''}`}>
                    <Home size={18} className="text-neutral-500" /> <span className="flex-1">Home</span> <ChevronRight size={16} className="text-neutral-300" />
                  </Link>
                  {NAV_LINKS.filter((l) => !l.dropdown && l.href !== '/#shop').map((l) => (
                    <Link key={l.label} href={l.href} onClick={() => setDrawerOpen(false)} className={`flex items-center gap-3 px-3.5 py-3 text-[15px] ${isActive(l.href) ? 'font-semibold' : ''}`}>
                      <span className="flex-1">{l.label}{l.badge && <span className="ml-2 rounded border border-orange-400 bg-orange-50 px-1.5 text-[10px] font-semibold text-orange-500">{l.badge}</span>}</span>
                      <ChevronRight size={16} className="text-neutral-300" />
                    </Link>
                  ))}
                </div>

                {/* account links */}
                <div className="mt-3 overflow-hidden rounded-2xl bg-white shadow-sm divide-y divide-black/5">
                  {currentUser && !isDeliveryBoy && (
                    <Link href="/user/my-orders" onClick={() => setDrawerOpen(false)} className="flex items-center gap-3 px-3.5 py-3 text-[15px]">
                      <Box size={18} className="text-neutral-500" /> <span className="flex-1">My Orders</span> <ChevronRight size={16} className="text-neutral-300" />
                    </Link>
                  )}
                  <Link href="/track" onClick={() => setDrawerOpen(false)} className="flex items-center gap-3 px-3.5 py-3 text-[15px]">
                    <Truck size={18} className="text-neutral-500" /> <span className="flex-1">Track Order</span> <ChevronRight size={16} className="text-neutral-300" />
                  </Link>
                  <Link href="/faqs" onClick={() => setDrawerOpen(false)} className="flex items-center gap-3 px-3.5 py-3 text-[15px]">
                    <HelpCircle size={18} className="text-neutral-500" /> <span className="flex-1">Help & FAQs</span> <ChevronRight size={16} className="text-neutral-300" />
                  </Link>
                </div>

                {/* delivery location */}
                {!isDeliveryBoy && (
                  <div className="mt-3 rounded-2xl bg-white p-3.5 shadow-sm">
                    <p className="flex items-center gap-1.5 pb-2.5 text-sm">
                      <MapPin size={15} className="text-red-600" />
                      <span className="text-neutral-500">Deliver to</span>
                      <span className="truncate font-semibold">{shortLocation(location)}</span>
                    </p>
                    <LocationPanel onSave={saveLocation} />
                  </div>
                )}
              </div>

              {currentUser && (
                <div className="shrink-0 border-t border-black/5 p-4">
                  <button
                    onClick={() => signOut({ callbackUrl: '/' })}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-black/15 py-3 text-sm font-semibold transition hover:border-red-600 hover:bg-red-600 hover:text-white"
                  >
                    <LogOut size={16} /> Logout
                  </button>
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}

export default Navbar
