import { NextResponse } from 'next/server'
import connectDB from '@/lib/db'
import User from '@/models/user.models'
import { mailConfigured, resetCodeEmail, sendMail } from '@/lib/mailer'
import { hashResetCode, newResetCode, RESEND_GAP_MS, RESET_TTL_MS } from '@/lib/resetCode'

const GENERIC = { success: true, message: 'If an account exists for this email, we’ve sent a 6-digit code to it.' }

/* POST { email } — email a password-reset code. Same answer whether or not the account exists. */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const email = String(body.email ?? '').trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ message: 'Enter a valid email address' }, { status: 400 })
    }

    const isDev = process.env.NODE_ENV !== 'production'
    if (!mailConfigured() && !isDev) {
      return NextResponse.json({ message: 'Password reset by email isn’t available right now. Please contact support.' }, { status: 503 })
    }

    await connectDB()
    const user = await User.findOne({ email: { $in: [email, email.toLowerCase()] } }).select('+resetCodeSentAt')
    if (!user) return NextResponse.json(GENERIC)

    // one code per minute — quietly ignore extra requests
    if (user.resetCodeSentAt && Date.now() - new Date(user.resetCodeSentAt).getTime() < RESEND_GAP_MS) {
      return NextResponse.json(GENERIC)
    }

    const code = newResetCode()
    user.resetCodeHash = hashResetCode(code, String(user._id))
    user.resetCodeExpires = new Date(Date.now() + RESET_TTL_MS)
    user.resetCodeSentAt = new Date()
    user.resetAttempts = 0
    await user.save()

    if (mailConfigured()) {
      const { html, text } = resetCodeEmail(user.name, code)
      await sendMail(user.email, `${code} is your LazzatBits reset code`, html, text)
    } else {
      // development only: no SMTP configured yet — show the code in the server terminal
      console.log(`\n[forgot-password] DEV ONLY — reset code for ${user.email}: ${code}\n`)
    }

    return NextResponse.json(GENERIC)
  } catch (err) {
    console.error('[forgot-password]', err)
    return NextResponse.json({ message: 'Could not send the code. Please try again in a minute.' }, { status: 500 })
  }
}
