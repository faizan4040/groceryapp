'use client'

import { useEffect, useState } from 'react'
import type { ICartItem } from '@/redux/cartSlice'

export type DeliveryQuote = { fee: number; freeAbove: number; charged: boolean }

/**
 * Delivery fee for the current cart, worked out by the server with the same rule the order uses
 * (each product's own delivery setting + the free-delivery threshold). `null` while loading.
 */
export function useDeliveryQuote(cart: ICartItem[]) {
  const [quote, setQuote] = useState<DeliveryQuote | null>(null)
  const key = JSON.stringify(cart.map((i) => [i._id, i.variant ?? i.unit ?? '', i.quantity]))

  useEffect(() => {
    if (cart.length === 0) {
      setQuote({ fee: 0, freeAbove: 0, charged: false })
      return
    }
    const ctrl = new AbortController()
    const id = setTimeout(() => {
      fetch('/api/checkout/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: cart.map((i) => ({ grocery: i._id, variant: i.variant ?? i.unit, quantity: i.quantity })) }),
        signal: ctrl.signal,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setQuote({ fee: Number(d.deliveryFee) || 0, freeAbove: Number(d.freeAbove) || 0, charged: !!d.charged }))
        .catch(() => {})
    }, 250)
    return () => {
      clearTimeout(id)
      ctrl.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return quote
}
