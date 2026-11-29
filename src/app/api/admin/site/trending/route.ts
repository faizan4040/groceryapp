import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import connectDB from '@/lib/db'
import SiteContent from '@/models/siteContent.model'
import { isAdmin } from '@/lib/requireAdmin'
import { DEFAULT_TRENDING, sanitizeTrending } from '@/lib/trendingReels'

/* PUT: save "Currently trending" reels (admin only) */
export async function PUT(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!body) return NextResponse.json({ message: 'Invalid data.' }, { status: 400 })

  const trending = sanitizeTrending(body)
  await connectDB()
  await SiteContent.findOneAndUpdate({ key: 'trending' }, { key: 'trending', data: trending }, { upsert: true })
  revalidatePath('/')
  return NextResponse.json({ success: true, trending })
}

/* DELETE: back to the built-in default (admin only) */
export async function DELETE() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  await SiteContent.deleteOne({ key: 'trending' })
  revalidatePath('/')
  return NextResponse.json({ success: true, trending: DEFAULT_TRENDING })
}
