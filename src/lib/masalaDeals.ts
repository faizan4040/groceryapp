/* Shared shape of the "Masala Deals" section — site, API and admin editor. */

export type DealBlockType = 'eyebrow' | 'light' | 'heading' | 'large' | 'huge' | 'script' | 'note' | 'coupon' | 'button' | 'space'
export type DealBlock = {
  id: string
  type: DealBlockType
  text: string // for text blocks / button label; **word** = bold
  tone: 'ink' | 'accent' // which card colour text blocks use
  code: string // coupon block
  href: string // button block
}

export type DealCard = {
  id: string
  bgFrom: string
  bgTo: string
  ink: string
  accent: string
  chip: string // coupon code colour on the white chip
  watermark: string[] // up to 3 faded words behind
  blocks: DealBlock[]
}

export type DealsConfig = {
  enabled: boolean
  title: string
  subtitle: string
  titleColor: string
  cards: DealCard[]
}

export const DEAL_BLOCKS: { value: DealBlockType; label: string; hint: string }[] = [
  { value: 'eyebrow', label: 'Small caps', hint: 'Short bold line' },
  { value: 'light', label: 'Light text', hint: 'e.g. Buy 2, Get 1' },
  { value: 'heading', label: 'Heading', hint: 'Bold uppercase' },
  { value: 'large', label: 'Large', hint: 'e.g. 50% OFF' },
  { value: 'huge', label: 'Huge', hint: 'e.g. FREE, ₹99' },
  { value: 'script', label: 'Script', hint: 'Handwritten accent' },
  { value: 'note', label: 'Fine print', hint: 'T&C line' },
  { value: 'coupon', label: 'Coupon code', hint: 'Tap-to-copy chip' },
  { value: 'button', label: 'Button', hint: 'Link button' },
  { value: 'space', label: 'Gap', hint: 'Extra spacing' },
]

export const MAX_DEAL_CARDS = 8
export const MAX_DEAL_BLOCKS = 12

let seq = 0
export const newDealId = () => `d-${Date.now().toString(36)}-${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`

export const block = (type: DealBlockType, text = '', extra: Partial<DealBlock> = {}): DealBlock => ({
  id: newDealId(), type, text, tone: 'ink', code: '', href: '/#shop', ...extra,
})

export const BLANK_CARD = (): DealCard => ({
  id: newDealId(),
  bgFrom: '#FFB800', bgTo: '#F59E0B', ink: '#1A1100', accent: '#FFFFFF', chip: '#C2410C',
  watermark: ['MASALA', 'SALE', 'MASALA'],
  blocks: [block('heading', 'New offer'), block('huge', '20% off', { tone: 'accent' }), block('coupon', '', { code: 'SAVE20' }), block('button', 'Shop now')],
})

export const DEFAULT_DEALS: DealsConfig = {
  enabled: true,
  title: 'Masala Deals',
  subtitle: 'Limited time · Tap a code to copy',
  titleColor: '#171717',
  cards: [
    {
      id: 'bogo', bgFrom: '#FFB800', bgTo: '#F59E0B', ink: '#1A1100', accent: '#FFFFFF', chip: '#C2410C',
      watermark: ['MASALA', 'SALE', 'MASALA'],
      blocks: [
        block('heading', 'Buy 1, Get 1'),
        block('huge', 'Free', { tone: 'accent' }),
        block('coupon', '', { code: 'BOGO' }),
        block('space'),
        block('eyebrow', 'Extra 5% off'),
        block('light', 'for first-time app users'),
      ],
    },
    {
      id: 'b2g1', bgFrom: '#E11D2E', bgTo: '#B3121B', ink: '#FFFFFF', accent: '#FFD23F', chip: '#B3121B',
      watermark: ['LAL', 'MIRCH', 'LAL'],
      blocks: [
        block('light', 'Buy 2, Get 1'),
        block('huge', 'Free'),
        block('coupon', '', { code: 'B2G1' }),
        block('space'),
        block('light', 'Buy 1 & Get'),
        block('large', '50% off', { tone: 'accent' }),
        block('coupon', '', { code: 'B1G50' }),
      ],
    },
    {
      id: 'final', bgFrom: '#17704D', bgTo: '#0F4C35', ink: '#FFFFFF', accent: '#FFD166', chip: '#0F4C35',
      watermark: ['FRESH', 'FLAVOUR', 'FRESH'],
      blocks: [
        block('heading', 'The final'),
        block('script', 'Call', { tone: 'accent' }),
        block('space'),
        block('eyebrow', 'All masalas at flat'),
        block('huge', '₹99'),
        block('button', 'Shop **Now** ▸'),
        block('note', "Opened packs can't be returned. *T&C apply"),
      ],
    },
    {
      id: 'winter', bgFrom: '#6B1D22', bgTo: '#3D0E12', ink: '#FFFFFF', accent: '#F5B700', chip: '#6B1D22',
      watermark: ['GARAM', 'MASALA', 'GARAM'],
      blocks: [
        block('light', 'Winter flavours. Warmer prices.'),
        block('space'),
        block('light', 'Buy 1, Get 1 **FREE**'),
        block('coupon', '', { code: 'BOGO' }),
        block('light', 'Buy 2, Get 1 **FREE**'),
        block('coupon', '', { code: 'B2G1' }),
        block('button', 'Add to cart'),
      ],
    },
  ],
}

/* ───────── validation ───────── */

const color = (v: unknown, fb: string) => (typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v.trim()) ? v.trim() : fb)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const url = (v: unknown, fb: string) => { const s = typeof v === 'string' ? v.trim().slice(0, 600) : ''; return /^(\/(?!\/)|https?:\/\/|#)/i.test(s) ? s : fb }
const TYPES = DEAL_BLOCKS.map((b) => b.value)

export function sanitizeDeals(input: unknown): DealsConfig {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const d = DEFAULT_DEALS
  const cards = (Array.isArray(o.cards) ? o.cards : []).slice(0, MAX_DEAL_CARDS).map((cv, ci) => {
    const c = (cv && typeof cv === 'object' ? cv : {}) as Record<string, unknown>
    return {
      id: str(c.id, 60) || `card-${ci + 1}`,
      bgFrom: color(c.bgFrom, '#FFB800'),
      bgTo: color(c.bgTo, '#F59E0B'),
      ink: color(c.ink, '#1A1100'),
      accent: color(c.accent, '#FFFFFF'),
      chip: color(c.chip, '#C2410C'),
      watermark: (Array.isArray(c.watermark) ? c.watermark : []).map((w) => str(w, 10).toUpperCase().trim()).filter(Boolean).slice(0, 3),
      blocks: (Array.isArray(c.blocks) ? c.blocks : []).slice(0, MAX_DEAL_BLOCKS).map((bv, bi) => {
        const b = (bv && typeof bv === 'object' ? bv : {}) as Record<string, unknown>
        return {
          id: str(b.id, 60) || `b-${ci}-${bi}`,
          type: (TYPES.includes(b.type as DealBlockType) ? b.type : 'light') as DealBlockType,
          text: str(b.text, 80),
          tone: (b.tone === 'accent' ? 'accent' : 'ink') as 'ink' | 'accent',
          code: str(b.code, 20).toUpperCase().trim(),
          href: url(b.href, '/#shop'),
        }
      }),
    }
  })
  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : d.enabled,
    title: str(o.title, 40) || d.title,
    subtitle: str(o.subtitle, 80),
    titleColor: color(o.titleColor, d.titleColor),
    cards: Array.isArray(o.cards) ? cards : d.cards,
  }
}
