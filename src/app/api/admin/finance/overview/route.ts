import { NextResponse } from 'next/server'
import { isAdmin } from '@/lib/requireAdmin'
import { financeOverview } from '@/lib/financeReports'
import { payoutsConfigured } from '@/lib/finance'

export const dynamic = 'force-dynamic'

/* GET — earnings, wallet and month-by-month totals for the finance dashboard */
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  try {
    const data = await financeOverview()
    return NextResponse.json({ ...data, payoutsConfigured: payoutsConfigured() })
  } catch (e) {
    console.error('[finance overview]', e)
    return NextResponse.json({ message: 'Could not load finance data' }, { status: 500 })
  }
}
