/* Shared shape of the "Real spices. Real process." section — site, API and admin editor. */

import { PROMO_ICONS, type PromoIcon } from '@/lib/promoBanner'

export type StorySpice = {
  id: string
  name: string
  local: string // e.g. "Turmeric · हल्दी"
  notes: string[] // flavour chips, up to 4
  pairs: string // "Best in"
  heat: number // 0–5
  img: string
  bg: string // stage colour
  ink: string // deep tone for text on the stage
}

export type StoryPromise = { icon: PromoIcon; title: string; text: string }

export type StoryConfig = {
  enabled: boolean
  eyebrow: string
  line1: string
  line2: string
  highlight: string // gradient italic words at the end of line 2
  text: string
  primary: { label: string; href: string }
  secondary: { label: string; href: string } | null
  promises: StoryPromise[]
  spices: StorySpice[]
  duration: number // seconds per spice
  bgColor: string
  headColor: string
  gradFrom: string
  gradTo: string
  buttonColor: string
}

export const STORY_ICONS = PROMO_ICONS
export const MAX_STORY_SPICES = 12
export const MAX_STORY_PROMISES = 4

export const newStoryId = () => `sp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export const BLANK_SPICE = (): StorySpice => ({
  id: newStoryId(), name: 'New spice', local: 'English · हिंदी', notes: ['Aromatic'], pairs: 'Curries', heat: 1,
  img: '/spices/ground-spices.png', bg: '#E8A13A', ink: '#4A2A05',
})

const sp = (id: string, name: string, local: string, notes: string[], pairs: string, heat: number, img: string, bg: string, ink: string): StorySpice =>
  ({ id, name, local, notes, pairs, heat, img, bg, ink })

export const DEFAULT_STORY: StoryConfig = {
  enabled: true,
  eyebrow: 'From farm to your tadka',
  line1: 'Real spices.',
  line2: 'Real',
  highlight: 'process.',
  text: 'Every jar starts with whole, sun-dried spices — cleaned, slow-roasted and ground in small batches so the oils, colour and aroma make it all the way to your kitchen.',
  primary: { label: 'Shop spices', href: '/#shop' },
  secondary: { label: 'Our story', href: '/aboutus' },
  promises: [
    { icon: 'leaf', title: '100% Natural', text: 'No added colour or fillers' },
    { icon: 'sprout', title: 'Farm Sourced', text: 'Straight from growers' },
    { icon: 'flask', title: 'Lab Tested', text: 'Purity checked, every batch' },
    { icon: 'shield', title: 'Quality Guaranteed', text: 'Love it or we make it right' },
  ],
  spices: [
    sp('haldi', 'Haldi', 'Turmeric · हल्दी', ['Earthy', 'Warm', 'Golden'], 'Dal, sabzi, haldi doodh', 1, '/spices/haldi.png', '#F4BE3A', '#5C3A00'),
    sp('mirch', 'Lal Mirch', 'Red chilli · लाल मिर्च', ['Smoky', 'Bold', 'Vibrant'], 'Tadka, curries, chutney', 4, '/ingredients/chilli.png', '#E4553A', '#4A0B07'),
    sp('garam', 'Garam Masala', 'House blend · गरम मसाला', ['Aromatic', 'Warm', 'Layered'], 'Biryani, paneer, gravies', 2, '/spices/blended-masala.png', '#B8672F', '#341505'),
    sp('sabut', 'Sabut Masale', 'Whole spices · साबुत मसाले', ['Clove', 'Cardamom', 'Cinnamon'], 'Pulao, chai, slow curries', 2, '/spices/whole-spices.png', '#94603C', '#2A170B'),
    sp('jeera', 'Jeera', 'Cumin seeds · जीरा', ['Nutty', 'Toasty', 'Earthy'], 'Jeera rice, raita, dal', 1, '/spices/seeds.png', '#CFA868', '#43300F'),
    sp('lehsun', 'Lehsun', 'Garlic · लहसुन', ['Pungent', 'Savory', 'Rich'], 'Tadka, pickles, marinades', 2, '/ingredients/garlic.png', '#D6BEDD', '#3D2546'),
    sp('adrak', 'Adrak', 'Ginger · अदरक', ['Zesty', 'Peppery', 'Fresh'], 'Chai, curries, soups', 3, '/ingredients/ginger.png', '#EBC772', '#4D3606'),
    sp('methi', 'Kasuri Methi', 'Dried herbs · कसूरी मेथी', ['Herby', 'Bittersweet', 'Fragrant'], 'Butter gravies, parathas', 1, '/spices/herbs.png', '#9CBF6A', '#21340F'),
  ],
  duration: 4.5,
  bgColor: '#FBF3E6',
  headColor: '#4A0A0C',
  gradFrom: '#E07A1F',
  gradTo: '#9B1C16',
  buttonColor: '#4A0A0C',
}

/* ───────── validation ───────── */

const color = (v: unknown, fb: string) => (typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v.trim()) ? v.trim() : fb)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const num = (v: unknown, min: number, max: number, fb: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb }
const url = (v: unknown, fb: string) => { const s = typeof v === 'string' ? v.trim().slice(0, 600) : ''; return /^(\/(?!\/)|https?:\/\/|#)/i.test(s) ? s : fb }
const ICONS = PROMO_ICONS.map((i) => i.value)
const link = (v: unknown) => {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const label = str(o.label, 30).trim()
  return label ? { label, href: url(o.href, '/#shop') } : null
}

export function sanitizeStory(input: unknown): StoryConfig {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const d = DEFAULT_STORY
  const spices = (Array.isArray(o.spices) ? o.spices : []).slice(0, MAX_STORY_SPICES).map((v, i) => {
    const s = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
    return {
      id: str(s.id, 60) || `spice-${i + 1}`,
      name: str(s.name, 30).trim() || 'Spice',
      local: str(s.local, 50),
      notes: (Array.isArray(s.notes) ? s.notes : []).map((n) => str(n, 20).trim()).filter(Boolean).slice(0, 4),
      pairs: str(s.pairs, 60),
      heat: Math.round(num(s.heat, 0, 5, 1)),
      img: url(s.img, '/spices/ground-spices.png'),
      bg: color(s.bg, '#E8A13A'),
      ink: color(s.ink, '#4A2A05'),
    }
  })
  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : d.enabled,
    eyebrow: str(o.eyebrow, 50),
    line1: str(o.line1, 30),
    line2: str(o.line2, 30),
    highlight: str(o.highlight, 30),
    text: str(o.text, 300),
    primary: link(o.primary) ?? d.primary,
    secondary: link(o.secondary),
    promises: (Array.isArray(o.promises) ? o.promises : []).slice(0, MAX_STORY_PROMISES).map((v) => {
      const p = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
      return { icon: (ICONS.includes(p.icon as PromoIcon) ? p.icon : 'leaf') as PromoIcon, title: str(p.title, 30).trim(), text: str(p.text, 60).trim() }
    }).filter((p) => p.title),
    spices: spices.length ? spices : d.spices,
    duration: num(o.duration, 2, 15, d.duration),
    bgColor: color(o.bgColor, d.bgColor),
    headColor: color(o.headColor, d.headColor),
    gradFrom: color(o.gradFrom, d.gradFrom),
    gradTo: color(o.gradTo, d.gradTo),
    buttonColor: color(o.buttonColor, d.buttonColor),
  }
}
