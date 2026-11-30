import crypto from 'crypto'

/* Courier passwords / API keys are stored encrypted (AES-256-GCM, key derived from AUTH_SECRET). */

function key() {
  const base = process.env.AUTH_SECRET
  if (!base) throw new Error('AUTH_SECRET is not set — needed to store courier passwords safely')
  return crypto.createHash('sha256').update(`courier-secrets:${base}`).digest()
}

export function encryptJson(value: unknown): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const data = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64')).join('.')
}

export function decryptJson<T = Record<string, string>>(blob?: string | null): T | null {
  if (!blob) return null
  try {
    const [iv, tag, data] = blob.split('.').map((s) => Buffer.from(s, 'base64'))
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), iv)
    decipher.setAuthTag(tag)
    return JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')) as T
  } catch {
    return null // AUTH_SECRET changed or data damaged — the admin re-enters the password
  }
}

export const randomToken = () => crypto.randomBytes(24).toString('hex')

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}
