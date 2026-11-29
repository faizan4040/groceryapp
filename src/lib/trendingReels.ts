/* Shared shape of the "Currently trending" video reels section — site, API and admin editor. */

export type ReelEntry = {
  id: string
  video: string // mp4/webm URL (Cloudinary upload or any https URL)
  poster: string // optional cover image shown before the video loads
  productId: string // grocery _id ('' = no product linked)
  label: string // optional small caption on the card
}

export type TrendingConfig = {
  enabled: boolean
  title: string
  subtitle: string
  tickerText: string
  tickerBg: string
  tickerInk: string
  reels: ReelEntry[]
}

/** Product data a reel shows (resolved on the server from productId). */
export type ReelProduct = {
  id: string
  name: string
  price: number
  originalPrice?: number
  unit?: string
  image: string
  gallery: string[]
}

export type ResolvedReel = { id: string; video: string; poster: string; label: string; product: ReelProduct | null }

export const MAX_REELS = 20

export const DEFAULT_TRENDING: TrendingConfig = {
  enabled: true,
  title: 'Currently trending',
  subtitle: 'Cooking videos from home chefs you love — tap to watch & shop',
  tickerText: 'From the house of LazzatBits',
  tickerBg: '#FFC72C',
  tickerInk: '#0A0A0A',
  reels: [], // nothing shows until the admin adds videos
}

export const newReelId = () => `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const toReelProduct = (g: any): ReelProduct => {
  const price = Number(g.price) || 0
  const disc = Number(g.discount) || 0
  const original = g.originalPrice && g.originalPrice > price ? Number(g.originalPrice) : disc > 0 ? Math.round(price / (1 - disc / 100)) : undefined
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const variantImgs = (g.variants ?? []).map((v: any) => v.image).filter(Boolean) as string[]
  const gallery = Array.from(new Set([g.image, ...variantImgs].filter(Boolean))) as string[]
  return { id: String(g._id), name: g.name, price, originalPrice: original, unit: g.unit, image: g.image, gallery }
}

/* ───────── validation ───────── */

const color = (v: unknown, fb: string) => (typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v.trim()) ? v.trim() : fb)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const url = (v: unknown) => { const s = typeof v === 'string' ? v.trim().slice(0, 800) : ''; return /^(\/(?!\/)|https?:\/\/)/i.test(s) ? s : '' }

export function sanitizeTrending(input: unknown): TrendingConfig {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const d = DEFAULT_TRENDING
  const reels = (Array.isArray(o.reels) ? o.reels : []).slice(0, MAX_REELS).map((rv, i) => {
    const r = (rv && typeof rv === 'object' ? rv : {}) as Record<string, unknown>
    const productId = str(r.productId, 24)
    return {
      id: str(r.id, 60) || `reel-${i + 1}`,
      video: url(r.video),
      poster: url(r.poster),
      productId: /^[a-f0-9]{24}$/i.test(productId) ? productId : '',
      label: str(r.label, 40).trim(),
    }
  }).filter((r) => r.video) // a reel without a video is dropped

  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : d.enabled,
    title: str(o.title, 60) || d.title,
    subtitle: str(o.subtitle, 140),
    tickerText: str(o.tickerText, 60),
    tickerBg: color(o.tickerBg, d.tickerBg),
    tickerInk: color(o.tickerInk, d.tickerInk),
    reels,
  }
}
