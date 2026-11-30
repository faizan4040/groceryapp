import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import Order from '@/models/order.model'
import { ReturnRequest, type ReturnStatus } from '@/models/finance.models'
import { r2, refundOrder } from '@/lib/finance'
import { releaseStock } from '@/lib/orderPricing'
import emitEventHandler from '@/lib/emitEventHandler'

type Ctx = { params: Promise<{ id: string }> }

// which step may follow which
const NEXT: Record<string, ReturnStatus[]> = {
  approve: ['requested'],
  reject: ['requested', 'approved'],
  picked_up: ['approved'],
  received: ['approved', 'picked_up'],
  refund: ['approved', 'picked_up', 'received'],
}

/*
 * PATCH { action, ... }
 *   approve   { refundAmount? }            accept the return (optionally change the amount)
 *   reject    { note }                     decline with a reason the customer sees
 *   picked_up                              courier collected the pack
 *   received  { restock?: boolean }        pack is back at the store (stock goes back by default)
 *   refund    { method: 'auto'|'upi'|'bank'|'cash', ref? }   give the money back
 */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const { id } = await params
  if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ message: 'Invalid return' }, { status: 400 })

  await connectDB()
  const rr = await ReturnRequest.findById(id)
  if (!rr) return NextResponse.json({ message: 'Return not found' }, { status: 404 })
  const order = await Order.findById(rr.order)
  if (!order) return NextResponse.json({ message: 'Order not found' }, { status: 404 })

  const b = await req.json().catch(() => ({}))
  const action = String(b.action ?? '')
  if (!NEXT[action]) return NextResponse.json({ message: 'Unknown action' }, { status: 400 })
  if (!NEXT[action].includes(rr.status)) {
    return NextResponse.json({ message: `Can't ${action.replace('_', ' ')} a return that is ${rr.status.replace('_', ' ')}` }, { status: 400 })
  }

  const note = String(b.note ?? '').trim().slice(0, 300)
  let message = ''

  if (action === 'approve') {
    if (b.refundAmount !== undefined && b.refundAmount !== '') {
      const amt = r2(Number(b.refundAmount))
      const left = r2(order.totalAmount - (order.refundedAmount ?? 0))
      if (!Number.isFinite(amt) || amt < 0 || amt > left) {
        return NextResponse.json({ message: `Refund amount must be between ₹0 and ₹${left}` }, { status: 400 })
      }
      rr.refundAmount = amt
    }
    rr.status = 'approved'
    message = 'Return approved'
  }

  if (action === 'reject') {
    if (note.length < 3) return NextResponse.json({ message: 'Add a short reason — the customer will see it' }, { status: 400 })
    rr.status = 'rejected'
    rr.adminNote = note
    message = 'Return rejected'
  }

  if (action === 'picked_up') {
    rr.status = 'picked_up'
    message = 'Marked as picked up'
  }

  if (action === 'received') {
    rr.status = 'received'
    if (b.restock !== false && !rr.restocked) {
      await releaseStock(rr.items.map((i) => ({ grocery: i.grocery, quantity: i.quantity, variant: i.variant || '' })))
      rr.restocked = true
    }
    message = rr.restocked ? 'Received — stock added back' : 'Received'
  }

  if (action === 'refund') {
    if (!(rr.refundAmount > 0)) {
      rr.status = 'refunded'
      rr.refundMethod = 'none'
      message = 'Closed with no refund'
    } else {
      const method = String(b.method ?? 'auto')
      const manual = ['upi', 'bank', 'cash'].includes(method)
        ? { method: method as 'upi' | 'bank' | 'cash', ref: String(b.ref ?? '').trim().slice(0, 60) || undefined }
        : undefined
      if (!manual && !(order.paymentMethod === 'online' && order.razorpayPaymentId)) {
        return NextResponse.json({ message: 'This was a cash order — choose UPI, bank or cash and add the reference' }, { status: 400 })
      }
      const res = await refundOrder({
        orderId: String(order._id),
        amount: rr.refundAmount,
        key: `return:${rr._id}`,
        reason: `Return: ${rr.reason}`,
        manual,
      })
      if (!res.ok) return NextResponse.json({ message: res.message }, { status: 400 })
      rr.status = 'refunded'
      rr.refundMethod = res.method
      rr.refundRef = res.ref
      rr.refundStatus = res.status
      rr.refundedAt = new Date()
      message = res.method === 'razorpay' ? 'Refund sent through Razorpay (5–7 working days to reach the customer)' : 'Refund recorded'
    }
  }

  if (note && action !== 'reject') rr.adminNote = note
  rr.history.push({ status: rr.status, at: new Date(), note: note || undefined })
  await rr.save()

  // the order shows the latest return state
  await Order.updateOne({ _id: order._id }, { returnStatus: rr.status })

  await emitEventHandler('return-update', { returnId: String(rr._id), orderId: String(order._id), status: rr.status }, String(rr.userId))

  return NextResponse.json({ message, returnRequest: rr })
}
