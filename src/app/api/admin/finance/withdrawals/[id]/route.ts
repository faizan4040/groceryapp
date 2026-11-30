import { NextRequest, NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import { Withdrawal } from '@/models/finance.models'
import { applyPayoutState, fetchPayout, reverseWithdrawal } from '@/lib/finance'

type Ctx = { params: Promise<{ id: string }> }

/*
 * PATCH { action }
 *   refresh                  ask RazorpayX for the latest status
 *   mark_paid  { utr }       manual transfer done
 *   cancel                   not sent — money goes back to the wallet
 */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const { id } = await params
  if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ message: 'Invalid withdrawal' }, { status: 400 })
  await connectDB()
  const w = await Withdrawal.findById(id)
  if (!w) return NextResponse.json({ message: 'Withdrawal not found' }, { status: 404 })

  const body = await req.json().catch(() => ({}))
  const action = String(body.action ?? '')
  const open = w.status === 'requested' || w.status === 'processing'

  if (action === 'refresh') {
    if (w.mode !== 'razorpayx' || !w.payoutId) return NextResponse.json({ message: 'Nothing to refresh for a manual withdrawal' }, { status: 400 })
    const res = await fetchPayout(w.payoutId)
    if (!res.ok) return NextResponse.json({ message: res.message }, { status: 502 })
    if (open) await applyPayoutState(w, res.state, res.payout)
    return NextResponse.json({ message: `Status: ${w.status}`, withdrawal: w })
  }

  if (action === 'mark_paid') {
    if (!open) return NextResponse.json({ message: `This withdrawal is already ${w.status}` }, { status: 400 })
    if (w.mode === 'razorpayx') return NextResponse.json({ message: 'RazorpayX transfers update themselves — use Refresh' }, { status: 400 })
    const utr = String(body.utr ?? '').trim().slice(0, 40)
    if (utr.length < 6) return NextResponse.json({ message: 'Enter the bank UTR / reference number' }, { status: 400 })
    w.status = 'paid'
    w.utr = utr
    w.paidAt = new Date()
    await w.save()
    return NextResponse.json({ message: 'Marked as paid', withdrawal: w })
  }

  if (action === 'cancel') {
    if (!open) return NextResponse.json({ message: `This withdrawal is already ${w.status}` }, { status: 400 })
    if (w.mode === 'razorpayx' && w.status === 'processing') {
      return NextResponse.json({ message: 'This bank transfer is already in progress — use Refresh to see the result' }, { status: 400 })
    }
    w.status = 'cancelled'
    await w.save()
    await reverseWithdrawal(w, 'Withdrawal cancelled')
    return NextResponse.json({ message: 'Cancelled — the money is back in your wallet', withdrawal: w })
  }

  return NextResponse.json({ message: 'Unknown action' }, { status: 400 })
}
