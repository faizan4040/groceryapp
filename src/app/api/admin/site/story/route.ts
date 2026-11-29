import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import connectDB from '@/lib/db'
import SiteContent from '@/models/siteContent.model'
import { isAdmin } from '@/lib/requireAdmin'
import { DEFAULT_STORY, sanitizeStory } from '@/lib/ingredientsStory'

/* PUT: save "Real spices" story settings (admin only) */
export async function PUT(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!body) return NextResponse.json({ message: 'Invalid data.' }, { status: 400 })

  const story = sanitizeStory(body)
  await connectDB()
  await SiteContent.findOneAndUpdate({ key: 'story' }, { key: 'story', data: story }, { upsert: true })
  revalidatePath('/')
  return NextResponse.json({ success: true, story })
}

/* DELETE: back to the built-in default (admin only) */
export async function DELETE() {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  await connectDB()
  await SiteContent.deleteOne({ key: 'story' })
  revalidatePath('/')
  return NextResponse.json({ success: true, story: DEFAULT_STORY })
}
