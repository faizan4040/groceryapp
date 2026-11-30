import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db'
import { auth } from '@/auth'
import { isAdmin } from '@/lib/requireAdmin'
import { LedgerEntry, Withdrawal } from '@/models/finance.models'
import {
  applyPayoutState,
  createPayout,
  getSettings,
  payoutsConfigured,
  r2,
  reverseWithdrawal,
  syncLedger,
  walletSummary,
} from '@/lib/finance'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  const list = await Withdrawal.find().sort({ createdAt: -1 }).limit(100).lean()
  return NextResponse.json({ withdrawals: list })
}

/* POST { amount, note? } — move money from the wallet to the bank */
export async function POST(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  try {
    await connectDB()
    const body = await req.json().catch(() => ({}))
    const amount = r2(Number(body.amount))
    if (!Number.isFinite(amount) || amount < 1) return NextResponse.json({ message: 'Enter an amount of at least ₹1' }, { status: 400 })

    const s = await getSettings()
    if (!s.bankAccountName || !s.bankAccountNumber || !s.bankIfsc) {
      return NextResponse.json({ message: 'Add your bank account in Finance → Settings first' }, { status: 400 })
    }

    await syncLedger()
    const wallet = await walletSummary()
    if (amount > wallet.available) {
      return NextResponse.json(
        { message: `Only ₹${wallet.available.toLocaleString('en-IN')} is available to withdraw right now (money is held for ${s.holdHours} hours after each payment)` },
        { status: 400 },
      )
    }

    const session = await auth()
    const w = await Withdrawal.create({
      amount,
      status: 'requested',
      mode: payoutsConfigured() ? 'razorpayx' : 'manual',
      note: String(body.note ?? '').slice(0, 200),
      bank: { name: s.bankAccountName, accountNumber: s.bankAccountNumber, ifsc: s.bankIfsc, bankName: s.bankName },
      requestedBy: session?.user?.email ?? undefined,
    })

    // take it out of the wallet immediately
    await LedgerEntry.create({
      key: `wd:${w._id}`,
      kind: 'withdrawal',
      direction: 'debit',
      amount,
      method: w.mode === 'razorpayx' ? 'razorpayx' : 'manual',
      ref: String(w._id),
      availableAt: new Date(),
      note: `Withdrawal to ${s.bankName || 'bank'} ••••${s.bankAccountNumber.slice(-4)}`,
    })

    // two requests at once could overdraw — if so, undo this one
    const after = await walletSummary()
    if (after.available < -0.01) {
      w.status = 'cancelled'
      w.failureReason = 'Not enough available balance'
      await w.save()
      await reverseWithdrawal(w, 'Cancelled: not enough balance')
      return NextResponse.json({ message: 'Not enough available balance — please try a smaller amount' }, { status: 409 })
    }

    if (w.mode === 'razorpayx') {
      const res = await createPayout(w)
      if (!res.ok) {
        w.status = 'failed'
        w.failureReason = res.message
        await w.save()
        await reverseWithdrawal(w, `Withdrawal failed: ${res.message}`)
        return NextResponse.json({ message: `Bank transfer failed: ${res.message}. The money is back in your wallet.` }, { status: 502 })
      }
      await applyPayoutState(w, res.state, res.payout)
      return NextResponse.json({
        message: w.status === 'paid' ? 'Money sent to your bank' : 'Bank transfer started — it usually completes within minutes',
        withdrawal: w,
      })
    }

    return NextResponse.json({
      message: 'Withdrawal recorded. Transfer the money to your bank, then mark it as paid with the UTR number.',
      withdrawal: w,
    })
  } catch (e) {
    console.error('[withdraw]', e)
    return NextResponse.json({ message: 'Could not create the withdrawal' }, { status: 500 })
  }
}
