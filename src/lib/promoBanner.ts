/* Shared shape of the brand promo banner (below the spice ticker) — site, API and admin editor. */

export type PromoIcon = 'leaf' | 'shield' | 'gem' | 'flame' | 'award' | 'truck' | 'heart' | 'sparkles' | 'sprout' | 'flask'
export type PromoFeature = { icon: PromoIcon; line1: string; line2: string }

export type PromoConfig = {
  enabled: boolean
  // brand block
  showBrand: boolean
  brandTitle: string
  brandSub: string
  showTm: boolean
  // copy
  headline1: string
  headline2: string
  text: string
  features: PromoFeature[]
  button: { label: string; href: string }
  // image
  image: string
  imageAlt: string
  imagePosition: number // 0–100, horizontal focus of the right image
  // colours
  bgFrom: string
  bgTo: string
  glow: string
  gold1: string
  gold2: string
  textColor: string
  buttonBg: string
  buttonText: string
  showLeaves: boolean
}

export const PROMO_ICONS: { value: PromoIcon; label: string }[] = [
  { value: 'leaf', label: 'Leaf' },
  { value: 'shield', label: 'Shield' },
  { value: 'gem', label: 'Diamond' },
  { value: 'flame', label: 'Flame' },
  { value: 'award', label: 'Award' },
  { value: 'truck', label: 'Delivery' },
  { value: 'heart', label: 'Heart' },
  { value: 'sparkles', label: 'Sparkles' },
  { value: 'sprout', label: 'Sprout' },
  { value: 'flask', label: 'Lab tested' },
]

export const MAX_PROMO_FEATURES = 4

export const DEFAULT_PROMO: PromoConfig = {
  enabled: true,
  showBrand: true,
  brandTitle: 'LazzatBits',
  brandSub: 'MASALA',
  showTm: true,
  headline1: 'Pure Spices.',
  headline2: 'Real Taste.',
  text: 'Premium quality spices to add true flavor to your every dish.',
  features: [
    { icon: 'leaf', line1: '100%', line2: 'Natural' },
    { icon: 'shield', line1: 'No', line2: 'Preservatives' },
    { icon: 'gem', line1: 'Premium', line2: 'Quality' },
  ],
  button: { label: 'Shop Now', href: '/#shop' },
  image: '/banners/pure-spices-real-taste.png',
  imageAlt: 'LazzatBits masala jars — Kashmiri chilli, turmeric, garam masala and coriander powder',
  imagePosition: 100,
  bgFrom: '#140A05',
  bgTo: '#2E1609',
  glow: '#7A3A12',
  gold1: '#F7DDA0',
  gold2: '#D49A3A',
  textColor: '#F6EAD7',
  buttonBg: '#FBEFD9',
  buttonText: '#1A0E08',
  showLeaves: true,
}

/* ───────── validation ───────── */

const color = (v: unknown, fb: string) => (typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v.trim()) ? v.trim() : fb)
const str = (v: unknown, max: number, fb = '') => (typeof v === 'string' ? v.slice(0, max) : fb)
const num = (v: unknown, min: number, max: number, fb: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb }
const bool = (v: unknown, fb: boolean) => (typeof v === 'boolean' ? v : fb)
const url = (v: unknown, fb: string) => { const s = typeof v === 'string' ? v.trim().slice(0, 600) : ''; return /^(\/(?!\/)|https?:\/\/|#)/i.test(s) ? s : fb }
const ICONS = PROMO_ICONS.map((i) => i.value)

export function sanitizePromo(input: unknown): PromoConfig {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const d = DEFAULT_PROMO
  const btn = (o.button && typeof o.button === 'object' ? o.button : {}) as Record<string, unknown>
  const features = (Array.isArray(o.features) ? o.features : []).slice(0, MAX_PROMO_FEATURES).map((f) => {
    const fo = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>
    return {
      icon: (ICONS.includes(fo.icon as PromoIcon) ? fo.icon : 'leaf') as PromoIcon,
      line1: str(fo.line1, 24).trim(),
      line2: str(fo.line2, 24).trim(),
    }
  }).filter((f) => f.line1 || f.line2)

  return {
    enabled: bool(o.enabled, d.enabled),
    showBrand: bool(o.showBrand, d.showBrand),
    brandTitle: str(o.brandTitle, 30, d.brandTitle),
    brandSub: str(o.brandSub, 20, d.brandSub),
    showTm: bool(o.showTm, d.showTm),
    headline1: str(o.headline1, 40, d.headline1),
    headline2: str(o.headline2, 40, d.headline2),
    text: str(o.text, 200, d.text),
    features: Array.isArray(o.features) ? features : d.features,
    button: { label: str(btn.label, 30, d.button.label).trim() || d.button.label, href: url(btn.href, d.button.href) },
    image: url(o.image, d.image),
    imageAlt: str(o.imageAlt, 160, d.imageAlt),
    imagePosition: num(o.imagePosition, 0, 100, d.imagePosition),
    bgFrom: color(o.bgFrom, d.bgFrom),
    bgTo: color(o.bgTo, d.bgTo),
    glow: color(o.glow, d.glow),
    gold1: color(o.gold1, d.gold1),
    gold2: color(o.gold2, d.gold2),
    textColor: color(o.textColor, d.textColor),
    buttonBg: color(o.buttonBg, d.buttonBg),
    buttonText: color(o.buttonText, d.buttonText),
    showLeaves: bool(o.showLeaves, d.showLeaves),
  }
}
