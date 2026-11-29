import crypto from 'crypto'

/**
 * Short-lived signed token that proves to the socket server who you are.
 * Format: base64url(JSON payload) + "." + HMAC-SHA256(payload, SOCKET_SECRET)
 */
export function signSocketToken(payload: { uid: string; role: string }, ttlSeconds = 60 * 60 * 12) {
  const secret = process.env.SOCKET_SECRET
  if (!secret) throw new Error('SOCKET_SECRET is not set')
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds })).toString('base64url')
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url')
  return `${body}.${sig}`
}
