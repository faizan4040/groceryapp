/* One source of truth for the order journey — used by the APIs, admin and customer screens. */

export type OrderStatus = 'pending' | 'confirmed' | 'packed' | 'shipped' | 'out for delivery' | 'delivered' | 'cancelled'

/** The happy path, in order. ('shipped' is an older value, treated like 'packed'.) */
export const ORDER_FLOW: OrderStatus[] = ['pending', 'confirmed', 'packed', 'out for delivery', 'delivered']
export const ALL_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'packed', 'shipped', 'out for delivery', 'delivered', 'cancelled']

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Order placed',
  confirmed: 'Accepted',
  packed: 'Packed',
  shipped: 'Packed',
  'out for delivery': 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

/** What the customer reads under each step. */
export const STATUS_TEXT: Record<OrderStatus, string> = {
  pending: 'We’ve received your order and will accept it shortly.',
  confirmed: 'Your order is accepted and being prepared.',
  packed: 'Your masala is packed and ready to leave.',
  shipped: 'Your masala is packed and ready to leave.',
  'out for delivery': 'Your order is on the way to you.',
  delivered: 'Delivered — enjoy your cooking!',
  cancelled: 'This order was cancelled.',
}

/** The admin's one-tap "next step" button for each status. */
export const NEXT_ACTION: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  pending: { to: 'confirmed', label: 'Accept order' },
  confirmed: { to: 'packed', label: 'Mark as packed' },
  packed: { to: 'out for delivery', label: 'Send out for delivery' },
  shipped: { to: 'out for delivery', label: 'Send out for delivery' },
  'out for delivery': { to: 'delivered', label: 'Mark as delivered' },
}

/** Position on the journey (cancelled = -1). */
export const stepIndex = (s: string) => (s === 'cancelled' ? -1 : ORDER_FLOW.indexOf(s === 'shipped' ? 'packed' : (s as OrderStatus)))

/** Allowed: move forward, or cancel anything not yet delivered. */
export function canMove(from: string, to: string) {
  if (!ALL_STATUSES.includes(to as OrderStatus)) return false
  if (from === to) return false
  if (from === 'delivered' || from === 'cancelled') return false
  if (to === 'cancelled') return true
  return stepIndex(to) > stepIndex(from)
}
