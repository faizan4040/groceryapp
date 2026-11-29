import crypto from 'crypto'

export const RESET_TTL_MS = 10 * 60 * 1000 // code valid for 10 minutes
export const RESEND_GAP_MS = 60 * 1000 // at most one code per minute
export const MAX_ATTEMPTS = 5

/** 6-digit code, cryptographically random */
export const newResetCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')

/** Only this hash is stored — tied to the user and the app secret. */
export const hashResetCode = (code: string, userId: string) =>
  crypto.createHmac('sha256', process.env.AUTH_SECRET || 'dev-secret').update(`${userId}:${code}`).digest('hex')

export const sameHash = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}
