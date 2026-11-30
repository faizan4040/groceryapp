'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import toast from 'react-hot-toast'
import { Bell, BellRing, CheckCheck, PackageCheck, Truck, Undo2, Boxes, Volume2, VolumeX } from 'lucide-react'
import { getSocket } from '@/lib/socket'
import type { NewOrderAlert } from '@/lib/notifyAdmins'

/** Browser event other admin components listen to (orders page highlights the new order). */
export const NEW_ORDER_EVENT = 'admin:new-order'

const SOUND_KEY = 'lazzatbits:admin-sound'

type Item = { id: string; kind: 'order' | 'return' | 'stock' | 'delivery'; msg: string; time: string; tone: 'brand' | 'amber' | 'red' | 'green'; href: string }
type Waiting = NewOrderAlert
type Feed = { items: Item[]; seenAt: string | null; waiting: Waiting[] }

/* ───────────── sound: a counter "service bell" — two bright strikes ─────────────
   Built from a few inharmonic partials with fast decay, so it sounds like a real
   metal bell rather than the old sine "ding-dong". No sound file needed. */
function strike(ctx: AudioContext, at: number, base: number, vol: number) {
  const partials: [number, number, number][] = [
    [1, 1, 1.4], // ratio, loudness, decay seconds
    [2.76, 0.45, 0.8],
    [5.4, 0.25, 0.4],
    [8.93, 0.12, 0.25],
  ]
  for (const [ratio, loud, decay] of partials) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = base * ratio
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(vol * loud, at + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay)
    osc.connect(gain).connect(ctx.destination)
    osc.start(at)
    osc.stop(at + decay + 0.05)
  }
}

function playBell(ctx: AudioContext) {
  const t = ctx.currentTime + 0.02
  strike(ctx, t, 1568, 0.32) // G6
  strike(ctx, t + 0.16, 1568, 0.26)
}

const timeAgo = (iso: string) => {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

const KIND_ICON = { order: PackageCheck, return: Undo2, stock: Boxes, delivery: Truck }
const TONE = {
  brand: 'bg-[#FFF1EA] text-[#F2541B]',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-red-50 text-red-600',
}

/**
 * Header alert centre:
 *  - rings a bell every few seconds while any order is waiting to be accepted, and stops once all are accepted
 *  - "N orders waiting" pill that opens Manage Orders
 *  - bell with notifications; opening it marks them read for this admin (saved on the server)
 */
export default function AlertCenter() {
  const router = useRouter()
  const pathname = usePathname()
  const [feed, setFeed] = useState<Feed | null>(null)
  const [soundOn, setSoundOn] = useState(true)
  const [audioReady, setAudioReady] = useState(false)
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState<Item[]>([]) // what the open panel lists (unread when it was opened)
  const ctxRef = useRef<AudioContext | null>(null)
  const knownRef = useRef<Set<string> | null>(null) // waiting order ids already announced
  const pathRef = useRef(pathname)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    pathRef.current = pathname
  }, [pathname])

  /* remembered mute */
  useEffect(() => {
    try {
      if (localStorage.getItem(SOUND_KEY) === 'off') setSoundOn(false) // eslint-disable-line react-hooks/set-state-in-effect
    } catch {
      /* storage blocked */
    }
  }, [])

  /* browsers allow sound only after the admin has clicked / typed once */
  useEffect(() => {
    const unlock = () => {
      try {
        if (!ctxRef.current) ctxRef.current = new AudioContext()
        if (ctxRef.current.state === 'suspended') ctxRef.current.resume()
        setAudioReady(true)
      } catch {
        /* no Web Audio */
      }
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  /* load the feed; announce orders we haven't seen yet */
  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/notifications', { cache: 'no-store' })
      if (!res.ok) return
      const data: Feed = await res.json()
      setFeed(data)
      const first = knownRef.current === null
      if (first) knownRef.current = new Set()
      for (const w of data.waiting) {
        if (knownRef.current!.has(w.orderId)) continue
        knownRef.current!.add(w.orderId)
        if (first) continue // already waiting when the page opened — the ringing covers it
        toast.success(
          `New order #${w.code} — ₹${Math.round(w.total).toLocaleString('en-IN')} · ${w.payment === 'cod' ? 'COD' : 'Paid online'}${w.customer ? ` · ${w.customer}` : ''}`,
          { duration: 8000, icon: '🛎️' },
        )
        window.dispatchEvent(new CustomEvent<NewOrderAlert>(NEW_ORDER_EVENT, { detail: w }))
        if (pathRef.current === '/admin/dashboard') router.refresh()
      }
    } catch {
      /* offline — try again next tick */
    }
  }, [router])

  const waitingCount = feed?.waiting.length ?? 0

  /* polling: faster while something is waiting, so the ringing stops soon after accepting */
  useEffect(() => {
    load() // eslint-disable-line react-hooks/set-state-in-effect -- async fetch, state is set after it resolves
    const id = setInterval(load, waitingCount > 0 ? 8_000 : 20_000)
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', onFocus)
    }
  }, [load, waitingCount])

  /* live: socket events refresh immediately */
  useEffect(() => {
    let socket: ReturnType<typeof getSocket> | null = null
    try {
      socket = getSocket()
    } catch {
      socket = null // socket server not configured — polling still works
    }
    if (!socket) return
    const join = async () => {
      try {
        const r = await fetch('/api/socket-token', { cache: 'no-store' })
        if (!r.ok) return
        const { token } = await r.json()
        socket?.emit('auth', token)
      } catch {
        /* polling covers it */
      }
    }
    const refresh = () => load()
    if (socket.connected) join()
    socket.on('connect', join)
    socket.on('new-order', refresh)
    socket.on('order-status-update', refresh) // accepted on another screen → stop ringing here too
    socket.on('return-request', refresh)
    socket.on('shipment-alert', refresh)
    return () => {
      socket?.off('connect', join)
      socket?.off('new-order', refresh)
      socket?.off('order-status-update', refresh)
      socket?.off('return-request', refresh)
      socket?.off('shipment-alert', refresh)
    }
  }, [load])

  /* the ringing loop */
  useEffect(() => {
    if (!waitingCount || !soundOn || !audioReady) return
    const ring = () => {
      const ctx = ctxRef.current
      if (!ctx) return
      try {
        if (ctx.state === 'suspended') ctx.resume()
        playBell(ctx)
      } catch {
        /* ignore */
      }
    }
    ring()
    const id = setInterval(ring, 3500)
    return () => clearInterval(id)
  }, [waitingCount, soundOn, audioReady])

  /* background tab: flash the title while orders wait */
  useEffect(() => {
    if (!waitingCount) return
    const base = document.title
    let on = false
    const id = setInterval(() => {
      on = !on
      document.title = on ? `(${waitingCount}) New order waiting!` : base
    }, 1200)
    return () => {
      clearInterval(id)
      document.title = base
    }
  }, [waitingCount])

  /* close the panel on outside click */
  useEffect(() => {
    if (!open) return
    const fn = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', fn)
    return () => document.removeEventListener('mousedown', fn)
  }, [open])

  const seenAt = feed?.seenAt ? new Date(feed.seenAt).getTime() : 0
  const unread = (feed?.items ?? []).filter((n) => new Date(n.time).getTime() > seenAt)

  const openBell = async () => {
    if (open) return setOpen(false)
    setShown(unread)
    setOpen(true)
    if (unread.length) {
      // read on the server, so the badge stays gone after a reload or on another device
      setFeed((f) => (f ? { ...f, seenAt: new Date().toISOString() } : f))
      try {
        await fetch('/api/admin/notifications', { method: 'PATCH' })
      } catch {
        /* will retry next time */
      }
    }
  }

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    try {
      localStorage.setItem(SOUND_KEY, next ? 'on' : 'off')
    } catch {
      /* ignore */
    }
    if (next && ctxRef.current) {
      try {
        playBell(ctxRef.current) // preview
      } catch {
        /* ignore */
      }
    }
  }

  return (
    <div className="flex items-center gap-1 md:gap-2">
      {/* orders waiting to be accepted */}
      <AnimatePresence>
        {waitingCount > 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
            <Link
              href="/admin/manage-orders"
              className="relative flex items-center gap-2 rounded-full bg-[#F2541B] py-2 pl-3 pr-3.5 text-xs font-bold text-white shadow-md shadow-[#F2541B]/30 hover:bg-[#D9430E] sm:text-sm"
            >
              <span className="absolute inset-0 animate-ping rounded-full bg-[#F2541B]/40" aria-hidden />
              <BellRing size={16} className="relative animate-[wiggle_0.6s_ease-in-out_infinite]" />
              <span className="relative">
                {waitingCount} <span className="hidden sm:inline">order{waitingCount === 1 ? '' : 's'} waiting</span>
              </span>
              {soundOn && !audioReady && <span className="relative hidden rounded-full bg-white/20 px-2 py-0.5 text-[10px] lg:inline">click anywhere for sound</span>}
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={toggleSound}
        title={soundOn ? 'Order bell on — click to mute' : 'Order bell muted — click to turn on'}
        aria-label={soundOn ? 'Mute new-order bell' : 'Turn on new-order bell'}
        className={`grid h-10 w-10 cursor-pointer place-items-center rounded-full transition hover:bg-neutral-100 ${soundOn ? 'text-neutral-700' : 'text-neutral-400'}`}
      >
        {soundOn ? <Volume2 size={19} /> : <VolumeX size={19} />}
      </button>

      <div ref={boxRef} className="relative">
        <button onClick={openBell} aria-label={`Notifications${unread.length ? `, ${unread.length} new` : ''}`} aria-expanded={open} className="relative grid h-10 w-10 cursor-pointer place-items-center rounded-full text-neutral-700 transition hover:bg-neutral-100">
          <Bell size={19} />
          {unread.length > 0 && (
            <span className="absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#F2541B] px-1 text-[10px] font-bold text-white ring-2 ring-white">
              {unread.length > 9 ? '9+' : unread.length}
            </span>
          )}
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-x-3 top-[72px] z-50 overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
            >
              <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
                <p className="text-sm font-bold text-neutral-900">Notifications</p>
                {shown.length > 0 && (
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-neutral-400">
                    <CheckCheck size={14} /> marked as read
                  </span>
                )}
              </div>
              <div className="max-h-[60vh] overflow-y-auto">
                {shown.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                    <CheckCheck size={28} className="text-[#F2541B]" />
                    <p className="text-sm font-semibold text-neutral-800">You’re all caught up</p>
                    <p className="text-xs text-neutral-400">New orders, returns, stock and delivery alerts will show here.</p>
                  </div>
                ) : (
                  shown.map((n) => {
                    const Icon = KIND_ICON[n.kind]
                    return (
                      <Link key={n.id} href={n.href} onClick={() => setOpen(false)} className="flex items-start gap-3 px-4 py-3 hover:bg-[#FFF3EC]">
                        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${TONE[n.tone]}`}>
                          <Icon size={15} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] text-neutral-800">{n.msg}</span>
                          <span className="block text-[11px] text-neutral-400">{timeAgo(n.time)}</span>
                        </span>
                      </Link>
                    )
                  })
                )}
              </div>
              {waitingCount > 0 && (
                <Link href="/admin/manage-orders" onClick={() => setOpen(false)} className="block border-t border-neutral-100 bg-[#FFF6F1] px-4 py-3 text-center text-sm font-bold text-[#D9430E]">
                  Accept {waitingCount} waiting order{waitingCount === 1 ? '' : 's'} →
                </Link>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
