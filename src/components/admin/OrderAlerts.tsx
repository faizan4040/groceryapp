'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Volume2, VolumeX } from 'lucide-react'
import { getSocket } from '@/lib/socket'
import type { NewOrderAlert } from '@/lib/notifyAdmins'

/** Browser event other admin components listen to (bell list, orders page). */
export const NEW_ORDER_EVENT = 'admin:new-order'

const SOUND_KEY = 'lazzatbits:admin-sound'

/* A short two-note "ding-dong" made with Web Audio — no sound file needed. */
function playChime(ctx: AudioContext) {
  const now = ctx.currentTime
  ;[[880, 0], [1320, 0.18], [880, 0.42], [1320, 0.6]].forEach(([freq, at]) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, now + at)
    gain.gain.exponentialRampToValueAtTime(0.35, now + at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.5)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now + at)
    osc.stop(now + at + 0.55)
  })
}

/**
 * Listens for new orders over the socket (admins room), then:
 * chime + toast + tells the bell/orders list + refreshes dashboard numbers.
 * Renders the sound on/off toggle for the header.
 */
export default function OrderAlerts() {
  const router = useRouter()
  const pathname = usePathname()
  const [soundOn, setSoundOn] = useState(true)
  const soundRef = useRef(true)
  const ctxRef = useRef<AudioContext | null>(null)
  const pathRef = useRef(pathname)
  const seenRef = useRef<Set<string> | null>(null) // order ids already known (null until first poll)

  useEffect(() => { pathRef.current = pathname }, [pathname])

  // remembered preference
  useEffect(() => {
    try {
      const v = localStorage.getItem(SOUND_KEY)
      if (v === 'off') { soundRef.current = false; setSoundOn(false) } // eslint-disable-line react-hooks/set-state-in-effect
    } catch { /* storage blocked */ }
  }, [])

  // browsers only allow sound after the user has interacted with the page once
  useEffect(() => {
    const unlock = () => {
      try {
        if (!ctxRef.current) ctxRef.current = new AudioContext()
        if (ctxRef.current.state === 'suspended') ctxRef.current.resume()
      } catch { /* no Web Audio */ }
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock) }
  }, [])

  useEffect(() => {
    let socket: ReturnType<typeof getSocket> | null = null
    try { socket = getSocket() } catch { socket = null } // socket server URL not configured — polling still works

    // join the admins room with a signed token (the socket server checks it)
    const join = async () => {
      try {
        const r = await fetch('/api/socket-token', { cache: 'no-store' })
        if (!r.ok) return
        const { token } = await r.json()
        socket?.emit('auth', token)
      } catch { /* polling still covers alerts */ }
    }
    const onOrder = (a: NewOrderAlert) => {
      if (!a?.orderId) return
      // the poller may already have announced it
      if (seenRef.current?.has(a.orderId)) return
      seenRef.current?.add(a.orderId)
      if (soundRef.current && ctxRef.current) {
        try { playChime(ctxRef.current) } catch { /* ignore */ }
      }
      toast.success(
        `New order #${a.code} — ₹${Math.round(a.total).toLocaleString('en-IN')} · ${a.items} item${a.items === 1 ? '' : 's'} · ${a.payment === 'cod' ? 'COD' : 'Paid online'}${a.customer ? ` · ${a.customer}` : ''}`,
        { duration: 8000, icon: '🛎️' },
      )
      window.dispatchEvent(new CustomEvent<NewOrderAlert>(NEW_ORDER_EVENT, { detail: a }))
      if (pathRef.current === '/admin/dashboard') router.refresh()
    }

    const onPoll = (e: Event) => {
      const a = (e as CustomEvent<NewOrderAlert>).detail
      seenRef.current?.delete(a.orderId) // let onOrder announce it
      onOrder(a)
    }
    window.addEventListener('admin:poll-new-order', onPoll)

    if (socket) {
      if (socket.connected) join()
      socket.on('connect', join) // also re-joins after a reconnect
      socket.on('new-order', onOrder)
    }
    return () => {
      window.removeEventListener('admin:poll-new-order', onPoll)
      socket?.off('connect', join)
      socket?.off('new-order', onOrder)
    }
  }, [router])

  // backup: poll for new orders so the bell + sound work even if the socket server is down
  useEffect(() => {
    let alive = true
    const poll = async () => {
      try {
        const res = await fetch('/api/admin/get-orders?page=1&limit=10', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const orders: any[] = data.orders ?? []
        if (!alive) return
        if (seenRef.current === null) {               // first run: remember what already exists, no sound
          seenRef.current = new Set(orders.map((o) => String(o._id)))
          return
        }
        for (const o of [...orders].reverse()) {
          const id = String(o._id)
          if (seenRef.current.has(id)) continue
          seenRef.current.add(id)
          window.dispatchEvent(new CustomEvent('admin:poll-new-order', {
            detail: {
              orderId: id,
              code: id.slice(-6).toUpperCase(),
              total: Number(o.totalAmount) || 0,
              items: (o.items ?? []).reduce((n: number, i: { quantity?: number }) => n + (Number(i.quantity) || 1), 0),
              payment: o.paymentMethod === 'online' ? 'online' : 'cod',
              customer: String(o.address?.fullName || '').split(' ')[0],
              createdAt: o.createdAt,
            } satisfies NewOrderAlert,
          }))
        }
      } catch { /* offline — try again next time */ }
    }
    poll()
    const id = setInterval(poll, 20_000)
    return () => { alive = false; clearInterval(id) }
  }, [])

  const toggle = () => {
    const next = !soundRef.current
    soundRef.current = next
    setSoundOn(next)
    try { localStorage.setItem(SOUND_KEY, next ? 'on' : 'off') } catch { /* ignore */ }
    if (next && ctxRef.current) { try { playChime(ctxRef.current) } catch { /* ignore */ } } // preview
  }

  return (
    <button
      onClick={toggle}
      title={soundOn ? 'Order sound on — click to mute' : 'Order sound off — click to turn on'}
      aria-label={soundOn ? 'Mute new-order sound' : 'Turn on new-order sound'}
      className={`grid h-11 w-11 cursor-pointer place-items-center rounded-full transition hover:bg-neutral-100 ${soundOn ? 'text-neutral-700' : 'text-neutral-400'}`}
    >
      {soundOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
    </button>
  )
}
