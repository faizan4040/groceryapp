import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import connectDB from '@/lib/db'
import SiteContent from '@/models/siteContent.model'
import { isAdmin } from '@/lib/requireAdmin'
import { DEFAULT_PROMO, sanitizePromo } from '@/lib/promoBanner'

/* PUT: save promo-banner settings (admin only) */
export async function PUT(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!body) return NextResponse.json({ message: 'Invalid data.' }, { status: 400 })

  const promo = sanitizePromo(body)
  await connectDB()
  await SiteContent.findOneAndUpdate({ key: 'promo' }, { key: 'promo', data: promo }, { upsert: true })
  revalidatePath('/')
  return NextResponse.json({ success: true, promo })
}

/* DELETE: back to the built-in default (admin only) */
export async function DELETE() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  await SiteContent.deleteOne({ key: 'promo' })
  revalidatePath('/')
  return NextResponse.json({ success: true, promo: DEFAULT_PROMO })
}
