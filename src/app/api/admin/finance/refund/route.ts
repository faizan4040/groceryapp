import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { isAdmin } from '@/lib/requireAdmin'
import { refundOrder } from '@/lib/finance'

/*
 * POST { orderId, amount, reason, method?: 'auto' | 'upi' | 'bank' | 'cash', ref? }
 * Refund (part of) an order outside the return flow — e.g. a damaged item or a retry
 * after an automatic cancellation refund failed.
 */
export async function POST(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const b = await req.json().catch(() => ({}))
  const orderId = String(b.orderId ?? '')
  if (!mongoose.Types.ObjectId.isValid(orderId)) return NextResponse.json({ message: 'Invalid order' }, { status: 400 })
  const reason = String(b.reason ?? '').trim().slice(0, 200)
  if (!reason) return NextResponse.json({ message: 'Add a reason for the refund' }, { status: 400 })
  const method = String(b.method ?? 'auto')
  const manual = ['upi', 'bank', 'cash'].includes(method)
    ? { method: method as 'upi' | 'bank' | 'cash', ref: String(b.ref ?? '').trim().slice(0, 60) || undefined }
    : undefined

  const res = await refundOrder({
    orderId,
    amount: Number(b.amount),
    // requestId comes from the dialog, so a double click can't refund twice
    key: `manual:${orderId}:${String(b.requestId ?? Date.now()).slice(0, 40)}`,
    reason,
    manual,
  })
  if (!res.ok) return NextResponse.json({ message: res.message }, { status: 400 })
  return NextResponse.json({
    message: res.method === 'razorpay' ? 'Refund sent through Razorpay — it reaches the customer in 5–7 working days' : 'Refund recorded',
    refund: res,
  })
}
