import { NextRequest, NextResponse } from 'next/server'
import { isAdmin } from '@/lib/requireAdmin'
import { uploadOnCloudinary } from '@/lib/cloudinary'

const MAX_BYTES = 50 * 1024 * 1024 // 50 MB

/* POST: upload one video to Cloudinary (admin only) → { url } */
export async function POST(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })

  const form = await req.formData().catch(() => null)
  const file = form?.get('video')
  if (!(file instanceof Blob) || !file.type.startsWith('video/')) {
    return NextResponse.json({ message: 'Please choose a video file (MP4 or WebM).' }, { status: 400 })
  }
  if (file.size > MAX_BYTES) return NextResponse.json({ message: 'Video must be under 50 MB.' }, { status: 400 })

  const url = await uploadOnCloudinary(file)
  if (!url) return NextResponse.json({ message: 'Upload failed. Please try again.' }, { status: 500 })
  return NextResponse.json({ url })
}
