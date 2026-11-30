import { NextRequest, NextResponse } from 'next/server'
import { isAdmin } from '@/lib/requireAdmin'
import { buildStatement, statementCsv } from '@/lib/financeReports'
import { currentMonth } from '@/lib/finance'

export const dynamic = 'force-dynamic'

/* GET ?month=YYYY-MM[&format=csv] — the monthly earning statement */
export async function GET(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const month = req.nextUrl.searchParams.get('month') || currentMonth()
  const st = await buildStatement(month)
  if (!st) return NextResponse.json({ message: 'Month must look like 2026-11' }, { status: 400 })

  if (req.nextUrl.searchParams.get('format') === 'csv') {
    return new NextResponse(statementCsv(st), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="lazzatbits-statement-${month}.csv"`,
      },
    })
  }
  return NextResponse.json({ totals: st.totals, month: st.month, sales: st.sales.length, refunds: st.refunds.length })
}
