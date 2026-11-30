import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import { FinanceSettings } from '@/models/finance.models'
import { getSettings, payoutsConfigured } from '@/lib/finance'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  return NextResponse.json({ settings: await getSettings(), payoutsConfigured: payoutsConfigured() })
}

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/

/* PUT — save business, GST, delivery, wallet and bank settings */
export async function PUT(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  try {
    const b = await req.json().catch(() => ({}))
    const str = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max)
    const num = (v: unknown, min: number, max: number, label: string) => {
      const n = Number(v)
      if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${label} must be between ${min} and ${max}`)
      return Math.round(n * 100) / 100
    }

    const gstin = str(b.gstin, 15).toUpperCase()
    if (gstin && !GSTIN.test(gstin)) return NextResponse.json({ message: 'GSTIN looks wrong — it should be 15 characters like 27ABCDE1234F1Z5' }, { status: 400 })
    const ifsc = str(b.bankIfsc, 11).toUpperCase()
    if (ifsc && !IFSC.test(ifsc)) return NextResponse.json({ message: 'IFSC looks wrong — it should be 11 characters like SBIN0001234' }, { status: 400 })
    const acct = str(b.bankAccountNumber, 20).replace(/\s/g, '')
    if (acct && !/^\d{9,18}$/.test(acct)) return NextResponse.json({ message: 'Bank account number should be 9–18 digits' }, { status: 400 })
    const upi = str(b.upiId, 60)
    if (upi && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upi)) return NextResponse.json({ message: 'UPI ID looks wrong — e.g. yourname@okhdfcbank' }, { status: 400 })

    const update = {
      businessName: str(b.businessName, 80) || 'LazzatBits',
      address: str(b.address, 300),
      state: str(b.state, 40),
      phone: str(b.phone, 20),
      email: str(b.email, 80),
      gstin,
      gstRate: num(b.gstRate ?? 0, 0, 28, 'GST rate'),
      upiId: upi,
      deliveryEnabled: b.deliveryEnabled !== false,
      defaultDeliveryFee: num(b.defaultDeliveryFee ?? 0, 0, 1000, 'Delivery fee'),
      freeDeliveryAbove: num(b.freeDeliveryAbove ?? 0, 0, 100000, 'Free delivery amount'),
      holdHours: num(b.holdHours ?? 24, 0, 720, 'Hold hours'),
      returnWindowDays: num(b.returnWindowDays ?? 7, 0, 60, 'Return window'),
      bankAccountName: str(b.bankAccountName, 80),
      bankAccountNumber: acct,
      bankIfsc: ifsc,
      bankName: str(b.bankName, 80),
    }

    await connectDB()
    await FinanceSettings.findByIdAndUpdate('main', update, { upsert: true, new: true, setDefaultsOnInsert: true })
    return NextResponse.json({ message: 'Settings saved', settings: await getSettings() })
  } catch (e) {
    return NextResponse.json({ message: e instanceof Error ? e.message : 'Could not save settings' }, { status: 400 })
  }
}
