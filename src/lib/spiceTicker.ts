/* Shared shape of the scrolling spice strip — used by the site, the API and the admin editor. */

export type TickerStyle = 'flat' | 'tilted' | 'double' | 'pill'
export type TickerFont = 'serif' | 'display' | 'sans' | 'hand'
export type TickerSize = 'sm' | 'md' | 'lg'
export type TickerSeparator = 'star' | 'dot' | 'diamond' | 'chilli' | 'leaf' | 'custom' | 'none'

export type TickerConfig = {
  enabled: boolean
  items: string[]
  style: TickerStyle
  tilt: number // degrees, for tilted/double
  bg: string
  text: string
  border: string
  borderWidth: number // px, 0–6
  separator: TickerSeparator
  separatorText: string // used when separator = custom
  separatorColor: string
  font: TickerFont
  size: TickerSize
  italic: boolean
  uppercase: boolean
  speed: number // seconds for one full loop
  direction: 'left' | 'right'
  pauseOnHover: boolean
  // second strip (double style only)
  bg2: string
  text2: string
}

export const TICKER_LIMITS = { maxItems: 30, maxItemLength: 40 }

export const DEFAULT_TICKER: TickerConfig = {
  enabled: true,
  items: ['Kashmiri Lal Mirch', 'Haldi', 'Garam Masala', 'Dhaniya', 'Jeera', 'Kali Mirch', 'Elaichi', 'Laung', 'Dalchini', 'Kasuri Methi'],
  style: 'flat',
  tilt: -2,
  bg: '#DC2626',
  text: '#FFFFFF',
  border: '#0A0A0A',
  borderWidth: 2,
  separator: 'star',
  separatorText: '✦',
  separatorColor: '#F2C14E',
  font: 'serif',
  size: 'md',
  italic: true,
  uppercase: false,
  speed: 40,
  direction: 'left',
  pauseOnHover: true,
  bg2: '#0A0A0A',
  text2: '#F2C14E',
}

export const TICKER_STYLES: { value: TickerStyle; label: string; hint: string }[] = [
  { value: 'flat', label: 'Straight strip', hint: 'Full-width band' },
  { value: 'tilted', label: 'Tilted strip', hint: 'Band at an angle' },
  { value: 'double', label: 'Crossed strips', hint: 'Two bands, opposite ways' },
  { value: 'pill', label: 'Rounded pill', hint: 'Floating rounded bar' },
]

export const TICKER_FONTS: { value: TickerFont; label: string; className: string }[] = [
  { value: 'serif', label: 'Elegant serif', className: 'font-serif' },
  { value: 'display', label: 'Bold display', className: 'font-display font-extrabold tracking-tight' },
  { value: 'sans', label: 'Clean sans', className: 'font-sans font-semibold' },
  { value: 'hand', label: 'Handwritten', className: 'font-hand' },
]

export const TICKER_SIZES: { value: TickerSize; label: string; className: string }[] = [
  { value: 'sm', label: 'Small', className: 'text-base md:text-lg' },
  { value: 'md', label: 'Medium', className: 'text-lg md:text-2xl' },
  { value: 'lg', label: 'Large', className: 'text-2xl md:text-4xl' },
]

export const TICKER_SEPARATORS: { value: TickerSeparator; label: string }[] = [
  { value: 'star', label: '✦ Star' },
  { value: 'dot', label: '● Dot' },
  { value: 'diamond', label: '◆ Diamond' },
  { value: 'chilli', label: '🌶 Chilli' },
  { value: 'leaf', label: '🍃 Leaf' },
  { value: 'custom', label: 'Custom' },
  { value: 'none', label: 'None' },
]

/* ───────── validation ───────── */

const color = (v: unknown, fb: string) => (typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v.trim()) ? v.trim() : fb)
const num = (v: unknown, min: number, max: number, fb: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb }
const oneOf = <T extends string>(v: unknown, list: readonly T[], fb: T): T => (list.includes(v as T) ? (v as T) : fb)
const bool = (v: unknown, fb: boolean) => (typeof v === 'boolean' ? v : fb)

export function sanitizeTicker(input: unknown): TickerConfig {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const d = DEFAULT_TICKER
  const items = (Array.isArray(o.items) ? o.items : [])
    .map((s) => (typeof s === 'string' ? s.trim().slice(0, TICKER_LIMITS.maxItemLength) : ''))
    .filter(Boolean)
    .slice(0, TICKER_LIMITS.maxItems)
  return {
    enabled: bool(o.enabled, d.enabled),
    items: items.length ? items : d.items,
    style: oneOf(o.style, ['flat', 'tilted', 'double', 'pill'] as const, d.style),
    tilt: num(o.tilt, -8, 8, d.tilt),
    bg: color(o.bg, d.bg),
    text: color(o.text, d.text),
    border: color(o.border, d.border),
    borderWidth: num(o.borderWidth, 0, 6, d.borderWidth),
    separator: oneOf(o.separator, ['star', 'dot', 'diamond', 'chilli', 'leaf', 'custom', 'none'] as const, d.separator),
    separatorText: typeof o.separatorText === 'string' ? o.separatorText.slice(0, 6) : d.separatorText,
    separatorColor: color(o.separatorColor, d.separatorColor),
    font: oneOf(o.font, ['serif', 'display', 'sans', 'hand'] as const, d.font),
    size: oneOf(o.size, ['sm', 'md', 'lg'] as const, d.size),
    italic: bool(o.italic, d.italic),
    uppercase: bool(o.uppercase, d.uppercase),
    speed: num(o.speed, 8, 150, d.speed),
    direction: oneOf(o.direction, ['left', 'right'] as const, d.direction),
    pauseOnHover: bool(o.pauseOnHover, d.pauseOnHover),
    bg2: color(o.bg2, d.bg2),
    text2: color(o.text2, d.text2),
  }
}
