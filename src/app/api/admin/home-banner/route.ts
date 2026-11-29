import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import connectDB from '@/lib/db'
import HomeBanner from '@/models/homeBanner.model'
import { isAdmin } from '@/lib/requireAdmin'
import { DEFAULT_BANNER, sanitizeBanner } from '@/lib/heroSlides'

/* PUT: save the whole banner (admin only) */
export async function PUT(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })

  const body = await req.json().catch(() => null)
  const banner = sanitizeBanner(body)
  if (!banner) return NextResponse.json({ message: 'Add at least one slide.' }, { status: 400 })

  await connectDB()
  await HomeBanner.findOneAndUpdate({ key: 'home' }, { ...banner, key: 'home' }, { upsert: true, new: true })
  revalidatePath('/')
  return NextResponse.json({ success: true, banner })
}

/* DELETE: drop the saved banner and go back to the built-in default (admin only) */
export async function DELETE() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  await HomeBanner.deleteOne({ key: 'home' })
  revalidatePath('/')
  return NextResponse.json({ success: true, banner: DEFAULT_BANNER })
}
