import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import connectDB from '@/lib/db'
import User from '@/models/user.models'
import { signSocketToken } from '@/lib/socketToken'

export const dynamic = 'force-dynamic'

/* GET — a signed socket login for the current user (admins use it to join the admin room) */
export async function GET() {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  await connectDB()
  const me = await User.findOne({ email: session.user.email }, '_id role').lean<{ _id: unknown; role?: string }>()
  if (!me) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  try {
    return NextResponse.json({ token: signSocketToken({ uid: String(me._id), role: me.role || 'user' }) })
  } catch {
    return NextResponse.json({ message: 'Socket login not configured' }, { status: 503 })
  }
}
