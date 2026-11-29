import { NextResponse } from 'next/server'
import { getHomeBanner } from '@/lib/homeBanner'

export const dynamic = 'force-dynamic'

/* GET: public — the banner the home page shows */
export async function GET() {
  return NextResponse.json(await getHomeBanner())
}
