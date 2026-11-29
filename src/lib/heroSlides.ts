/* Shared shape of a home-banner slide — used by the hero, the API and the admin editor. */

export type HeroFloat = { src: string; x: number; y: number; w: number; r: number; d: number }
export type HeroBg = { from: string; via: string; to: string; angle: number }
export type HeroLink = { label: string; href: string }

export type HeroSlide = {
  id: string
  bg: HeroBg
  ink: string // main text colour
  accent: string // highlight colour
  tag: string
  lines: string[] // headline lines
  highlight: string // last line, accent coloured
  text: string
  cta: HeroLink
  cta2: HeroLink | null
  code: { label: string; code: string } | null
  watermark: string
  hero: string // main image
  floats: HeroFloat[]
}

export type HeroBanner = { slides: HeroSlide[]; duration: number }

export const MIN_SLIDES = 1
export const MAX_SLIDES = 12
export const MAX_FLOATS = 4

export const slideBackground = (bg: HeroBg) => `linear-gradient(${bg.angle}deg,${bg.from} 0%,${bg.via} 55%,${bg.to} 100%)`

/** Images that ship with the site — offered as quick picks in the editor. */
export const LIBRARY_IMAGES = [
  '/spices/ground-spices.png',
  '/spices/haldi.png',
  '/spices/blended-masala.png',
  '/spices/whole-spices.png',
  '/spices/seeds.png',
  '/spices/herbs.png',
  '/ingredients/chilli.png',
  '/ingredients/garlic.png',
  '/ingredients/ginger.png',
  '/ingredients/salt.png',
]

export const newSlideId = () => `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export const BLANK_SLIDE = (): HeroSlide => ({
  id: newSlideId(),
  bg: { from: '#B3121B', via: '#D81E26', to: '#F0463F', angle: 120 },
  ink: '#ffffff',
  accent: '#FFD23F',
  tag: 'New arrival',
  lines: ['Your headline', 'goes right'],
  highlight: 'here.',
  text: 'Write a short line that tells customers why they should click.',
  cta: { label: 'Shop now', href: '/#shop' },
  cta2: null,
  code: null,
  watermark: 'NEW',
  hero: '/spices/ground-spices.png',
  floats: [{ src: '/ingredients/chilli.png', x: 4, y: 10, w: 22, r: -12, d: 1.2 }],
})

export const DEFAULT_BANNER: HeroBanner = {
  duration: 6.5,
  slides: [
    {
      id: 'signature',
      bg: { from: '#F5B700', via: '#FFCB2E', to: '#FFE27A', angle: 120 },
      ink: '#111111',
      accent: '#ffffff',
      tag: 'LazzatBits Originals',
      lines: ['Flavour that makes', 'every bite'],
      highlight: 'unforgettable.',
      text: 'Pure, freshly packed masala to lift every sabzi, dal and snack — from everyday haldi to signature blends.',
      cta: { label: 'Shop masala', href: '/#shop' },
      cta2: { label: 'Explore recipes', href: '/blog' },
      code: null,
      watermark: 'LAZZAT',
      hero: '/spices/ground-spices.png',
      floats: [
        { src: '/ingredients/chilli.png', x: 4, y: 8, w: 22, r: 14, d: 1.2 },
        { src: '/ingredients/garlic.png', x: 70, y: 66, w: 20, r: -12, d: 1.4 },
        { src: '/spices/seeds.png', x: 2, y: 66, w: 24, r: 6, d: 0.8 },
      ],
    },
    {
      id: 'haldi',
      bg: { from: '#E8890C', via: '#F6A21A', to: '#FFC35A', angle: 120 },
      ink: '#ffffff',
      accent: '#1A1100',
      tag: 'Farm-fresh · Single origin',
      lines: ['Golden haldi,', 'grounded in'],
      highlight: 'purity.',
      text: 'High-curcumin turmeric, sun-dried and stone-ground for colour, aroma and the warmth your kitchen deserves.',
      cta: { label: 'Shop haldi', href: '/#shop' },
      cta2: null,
      code: null,
      watermark: 'HALDI',
      hero: '/spices/haldi.png',
      floats: [
        { src: '/ingredients/ginger.png', x: 2, y: 10, w: 24, r: 18, d: 1.3 },
        { src: '/spices/whole-spices.png', x: 72, y: 70, w: 22, r: -18, d: 0.9 },
      ],
    },
    {
      id: 'chilli',
      bg: { from: '#B3121B', via: '#D81E26', to: '#F0463F', angle: 120 },
      ink: '#ffffff',
      accent: '#FFD23F',
      tag: 'Bold heat · Rich colour',
      lines: ['Turn up the', 'heat with real'],
      highlight: 'lal mirch.',
      text: 'Vibrant, fiery and perfectly balanced — chilli powder that gives every curry that restaurant-style glow.',
      cta: { label: 'Feel the heat', href: '/#shop' },
      cta2: null,
      code: null,
      watermark: 'SPICY',
      hero: '/ingredients/chilli.png',
      floats: [
        { src: '/ingredients/garlic.png', x: 4, y: 10, w: 22, r: -12, d: 1.2 },
        { src: '/spices/ground-spices.png', x: 68, y: 68, w: 26, r: 8, d: 0.8 },
      ],
    },
    {
      id: 'blends',
      bg: { from: '#3B0F14', via: '#5C1A1B', to: '#7A2A22', angle: 120 },
      ink: '#ffffff',
      accent: '#F5B700',
      tag: 'Signature blends',
      lines: ['Chef-crafted', 'masala, ready for'],
      highlight: 'every plate.',
      text: 'Garam, chaat, sabzi and biryani blends — balanced in small batches so one spoon does the work of ten.',
      cta: { label: 'Explore blends', href: '/#shop' },
      cta2: { label: 'See recipes', href: '/blog' },
      code: null,
      watermark: 'MASALA',
      hero: '/spices/blended-masala.png',
      floats: [
        { src: '/spices/seeds.png', x: 2, y: 6, w: 26, r: 10, d: 1.1 },
        { src: '/ingredients/chilli.png', x: 74, y: 70, w: 20, r: -16, d: 1.3 },
      ],
    },
    {
      id: 'whole',
      bg: { from: '#0F3D2E', via: '#17583F', to: '#1F7552', angle: 120 },
      ink: '#ffffff',
      accent: '#FFD166',
      tag: 'Whole spices · Fresh aroma',
      lines: ['Whole spices,', 'whole lot of'],
      highlight: 'aroma.',
      text: 'Cardamom, cloves, cinnamon and more — hand-picked, sealed fresh and ready to bloom in hot oil.',
      cta: { label: 'Shop whole spices', href: '/#shop' },
      cta2: null,
      code: null,
      watermark: 'WHOLE',
      hero: '/spices/whole-spices.png',
      floats: [
        { src: '/spices/seeds.png', x: 3, y: 8, w: 24, r: -8, d: 1.2 },
        { src: '/ingredients/ginger.png', x: 72, y: 68, w: 22, r: 20, d: 0.9 },
      ],
    },
    {
      id: 'offer',
      bg: { from: '#C2185B', via: '#E5006D', to: '#FF3D8B', angle: 120 },
      ink: '#ffffff',
      accent: '#111111',
      tag: 'Limited-time offer',
      lines: ['Stock your masala dabba.', 'Buy 1, Get 1'],
      highlight: 'FREE.',
      text: 'Fresh spices. Warmer prices. Use the code at checkout and double the flavour.',
      cta: { label: 'Shop now', href: '/#shop' },
      cta2: null,
      code: { label: 'Code', code: 'BOGO' },
      watermark: 'OFFER',
      hero: '/spices/blended-masala.png',
      floats: [
        { src: '/spices/haldi.png', x: 2, y: 8, w: 24, r: -10, d: 1.2 },
        { src: '/ingredients/chilli.png', x: 74, y: 70, w: 20, r: 16, d: 1.3 },
      ],
    },
  ],
}

/* ───────── validation (server + client) ───────── */

const str = (v: unknown, max: number, fallback = '') => (typeof v === 'string' ? v.slice(0, max) : fallback)
const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}
const color = (v: unknown, fallback: string) => (typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v.trim()) ? v.trim() : fallback)
/** only site paths or http(s) URLs — blocks javascript: and similar */
const url = (v: unknown, fallback: string) => {
  const s = typeof v === 'string' ? v.trim().slice(0, 600) : ''
  return /^(\/(?!\/)|https?:\/\/|#)/i.test(s) ? s : fallback
}
const link = (v: unknown): HeroLink | null => {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const label = str(o.label, 40).trim()
  return label ? { label, href: url(o.href, '/#shop') } : null
}

/** Coerce untrusted input into a safe, complete banner. Returns null if it has no usable slides. */
export function sanitizeBanner(input: unknown): HeroBanner | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Record<string, unknown>
  const list = Array.isArray(raw.slides) ? raw.slides.slice(0, MAX_SLIDES) : []

  const slides: HeroSlide[] = list.map((s, i) => {
    const o = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>
    const bg = (o.bg && typeof o.bg === 'object' ? o.bg : {}) as Record<string, unknown>
    const code = o.code && typeof o.code === 'object' ? (o.code as Record<string, unknown>) : null
    const lines = (Array.isArray(o.lines) ? o.lines : []).map((l) => str(l, 60).trim()).filter(Boolean).slice(0, 4)
    return {
      id: str(o.id, 60).trim() || `slide-${i + 1}`,
      bg: {
        from: color(bg.from, '#B3121B'),
        via: color(bg.via, '#D81E26'),
        to: color(bg.to, '#F0463F'),
        angle: num(bg.angle, 0, 360, 120),
      },
      ink: color(o.ink, '#ffffff'),
      accent: color(o.accent, '#FFD23F'),
      tag: str(o.tag, 50),
      lines,
      highlight: str(o.highlight, 60),
      text: str(o.text, 280),
      cta: link(o.cta) ?? { label: 'Shop now', href: '/#shop' },
      cta2: link(o.cta2),
      code: code && str(code.code, 20).trim() ? { label: str(code.label, 20) || 'Code', code: str(code.code, 20).trim() } : null,
      watermark: str(o.watermark, 12).toUpperCase(),
      hero: url(o.hero, '/spices/ground-spices.png'),
      floats: (Array.isArray(o.floats) ? o.floats : []).slice(0, MAX_FLOATS).map((f) => {
        const fo = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>
        return {
          src: url(fo.src, '/ingredients/chilli.png'),
          x: num(fo.x, -10, 95, 5),
          y: num(fo.y, -10, 95, 10),
          w: num(fo.w, 5, 50, 22),
          r: num(fo.r, -180, 180, 0),
          d: num(fo.d, 0, 2, 1),
        }
      }),
    }
  })

  if (slides.length < MIN_SLIDES) return null
  return { slides, duration: num(raw.duration, 2, 20, 6.5) }
}
