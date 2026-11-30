import { NextResponse } from 'next/server'
import { isAdmin } from '@/lib/requireAdmin'

/**
 * Replaced by the finance APIs under /api/admin/finance/* (transactions, refunds, wallet).
 * The old version had no admin check and could mark orders "refunded" without returning money.
 */
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  return NextResponse.json({ message: 'Moved to /api/admin/finance/transactions' }, { status: 410 })
}

export async function PATCH() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  return NextResponse.json({ message: 'Use /api/admin/finance/refund to refund an order' }, { status: 410 })
}
