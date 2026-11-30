import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import connectDB from '@/lib/db'
import { isAdmin } from '@/lib/requireAdmin'
import User from '@/models/user.models'

/* PUT { name?, image? } — the signed-in admin updates their own name / profile photo */
export async function PUT(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  const b = await req.json().catch(() => ({}))
  const update: Record<string, string> = {}

  if (b.name !== undefined) {
    const name = String(b.name).trim().slice(0, 60)
    if (name.length < 2) return NextResponse.json({ message: 'Name must be at least 2 characters' }, { status: 400 })
    update.name = name
  }
  if (b.image !== undefined) {
    const image = String(b.image).trim()
    // only our own Cloudinary uploads (or removing the photo)
    if (image && !/^https:\/\/res\.cloudinary\.com\//.test(image)) {
      return NextResponse.json({ message: 'Upload the photo here first' }, { status: 400 })
    }
    update.image = image
  }
  if (!Object.keys(update).length) return NextResponse.json({ message: 'Nothing to update' }, { status: 400 })

  await connectDB()
  const session = await auth()
  const u = await User.findOneAndUpdate({ email: session?.user?.email }, update, { new: true }).lean<{ name: string; email: string; image?: string }>()
  if (!u) return NextResponse.json({ message: 'User not found' }, { status: 404 })
  return NextResponse.json({ message: 'Profile updated', user: { name: u.name, email: u.email, image: u.image || null } })
}
