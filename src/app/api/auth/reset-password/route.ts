import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import connectDB from '@/lib/db'
import User from '@/models/user.models'
import { hashResetCode, MAX_ATTEMPTS, sameHash } from '@/lib/resetCode'

const INVALID = 'This code is invalid or has expired. Please request a new one.'

/* POST { email, code, password } — set a new password using the emailed code */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const email = String(body.email ?? '').trim()
    const code = String(body.code ?? '').replace(/\D/g, '')
    const password = String(body.password ?? '')

    if (code.length !== 6) return NextResponse.json({ message: 'Enter the 6-digit code from the email' }, { status: 400 })
    if (password.length < 6) return NextResponse.json({ message: 'Password must be at least 6 characters' }, { status: 400 })

    await connectDB()
    const user = await User.findOne({ email: { $in: [email, email.toLowerCase()] } })
      .select('+resetCodeHash +resetCodeExpires +resetAttempts +password')
    if (!user || !user.resetCodeHash || !user.resetCodeExpires || new Date(user.resetCodeExpires).getTime() < Date.now()) {
      return NextResponse.json({ message: INVALID }, { status: 400 })
    }

    if ((user.resetAttempts ?? 0) >= MAX_ATTEMPTS) {
      user.resetCodeHash = null
      user.resetCodeExpires = null
      await user.save()
      return NextResponse.json({ message: 'Too many wrong attempts. Please request a new code.' }, { status: 429 })
    }

    if (!sameHash(hashResetCode(code, String(user._id)), user.resetCodeHash)) {
      user.resetAttempts = (user.resetAttempts ?? 0) + 1
      await user.save()
      const left = MAX_ATTEMPTS - user.resetAttempts
      return NextResponse.json({ message: left > 0 ? `Wrong code — ${left} attempt${left === 1 ? '' : 's'} left.` : 'Too many wrong attempts. Please request a new code.' }, { status: 400 })
    }

    user.password = await bcrypt.hash(password, 10)
    user.resetCodeHash = null
    user.resetCodeExpires = null
    user.resetAttempts = 0
    await user.save()

    return NextResponse.json({ success: true, message: 'Password updated', email: user.email })
  } catch (err) {
    console.error('[reset-password]', err)
    return NextResponse.json({ message: 'Could not reset your password. Please try again.' }, { status: 500 })
  }
}
