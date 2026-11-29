import emitEventHandler from '@/lib/emitEventHandler'

export type NewOrderAlert = {
  orderId: string
  code: string
  total: number
  items: number
  payment: 'cod' | 'online'
  customer: string
  createdAt: string
}

/**
 * Tell connected admin screens about a new order. Only a short summary is sent
 * (no address/phone) and only to the "admins" socket room — full details are
 * loaded through the authenticated admin API.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function notifyNewOrder(order: any) {
  const alert: NewOrderAlert = {
    orderId: String(order._id),
    code: String(order._id).slice(-6).toUpperCase(),
    total: Number(order.totalAmount) || 0,
    items: Array.isArray(order.items) ? order.items.reduce((n: number, i: { quantity?: number }) => n + (Number(i.quantity) || 1), 0) : 0,
    payment: order.paymentMethod === 'online' ? 'online' : 'cod',
    customer: String(order.address?.fullName || 'Customer').split(' ')[0],
    createdAt: new Date(order.createdAt ?? Date.now()).toISOString(),
  }
  await emitEventHandler('new-order', alert, 'admins')
}
