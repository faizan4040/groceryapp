/** Only site paths (/x) or http(s) URLs — blocks javascript:, data: and protocol-relative URLs. */
export function safeImage(v: unknown): string {
  const s = typeof v === 'string' ? v.trim().slice(0, 600) : ''
  return /^(\/(?!\/)|https?:\/\/)/i.test(s) ? s : ''
}
