import { auth } from '@/auth'
import connectDB from '@/lib/db'
import User from '@/models/user.models'

/** True only when the signed-in user is an admin according to the database. */
export async function isAdmin(): Promise<boolean> {
  const session = await auth()
  if (!session?.user?.email) return false
  await connectDB()
  const u = await User.findOne({ email: session.user.email }, 'role').lean<{ role?: string }>()
  return u?.role === 'admin'
}
