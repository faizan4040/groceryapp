import React from 'react'
import { DEFAULT_TICKER, TICKER_FONTS, TICKER_SIZES, type TickerConfig } from '@/lib/spiceTicker'

function Separator({ c, color }: { c: TickerConfig; color: string }) {
  const cls = 'shrink-0'
  switch (c.separator) {
    case 'none':
      return null
    case 'star':
      return (
        <svg viewBox="0 0 24 24" className={`${cls} h-[0.6em] w-[0.6em]`} style={{ color }} aria-hidden>
          <path fill="currentColor" d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" />
        </svg>
      )
    case 'diamond':
      return (
        <svg viewBox="0 0 24 24" className={`${cls} h-[0.5em] w-[0.5em]`} style={{ color }} aria-hidden>
          <path fill="currentColor" d="M12 0l12 12-12 12L0 12z" />
        </svg>
      )
    case 'dot':
      return <span className={`${cls} h-[0.35em] w-[0.35em] rounded-full`} style={{ background: color }} aria-hidden />
    case 'chilli':
      return <span className={`${cls} not-italic`} aria-hidden>🌶️</span>
    case 'leaf':
      return <span className={`${cls} not-italic`} aria-hidden>🍃</span>
    case 'custom':
      return <span className={`${cls} not-italic`} style={{ color }} aria-hidden>{c.separatorText}</span>
  }
}

/** One scrolling band. `reverse` flips direction (used by the second crossed strip). */
function Band({ c, bg, fg, reverse = false, className = '', style }: {
  c: TickerConfig; bg: string; fg: string; reverse?: boolean; className?: string; style?: React.CSSProperties
}) {
  const font = TICKER_FONTS.find((f) => f.value === c.font)?.className ?? ''
  const size = TICKER_SIZES.find((s) => s.value === c.size)?.className ?? ''
  const sepColor = reverse ? fg : c.separatorColor
  const goRight = (c.direction === 'right') !== reverse

  const row = (
    <div className="flex shrink-0 items-center gap-6 pr-6 md:gap-10 md:pr-10">
      {c.items.map((t, i) => (
        <React.Fragment key={i}>
          <span className={`whitespace-nowrap ${c.italic ? 'italic' : ''} ${c.uppercase ? 'uppercase' : ''}`}>{t}</span>
          <Separator c={c} color={sepColor} />
        </React.Fragment>
      ))}
    </div>
  )

  return (
    <div
      className={`relative overflow-hidden py-2.5 md:py-3 ${className}`}
      style={{ background: bg, color: fg, borderColor: c.border, borderTopWidth: c.borderWidth, borderBottomWidth: c.borderWidth, borderStyle: 'solid', ...style }}
    >
      <div
        className={`flex w-max animate-marquee ${font} ${size} ${c.pauseOnHover ? 'hover:paused' : ''}`}
        style={{ animationDuration: `${c.speed}s`, animationDirection: goRight ? 'reverse' : 'normal' }}
      >
        {row}
        <div aria-hidden className="flex">{row}</div>
      </div>
    </div>
  )
}

/** Scrolling band of spice names between the hero and the promo banner — fully driven by admin settings. */
export default function SpiceTicker({ config = DEFAULT_TICKER, className = 'mt-10 md:mt-14' }: { config?: TickerConfig; className?: string }) {
  const c = config
  if (!c.enabled || c.items.length === 0) return null

  if (c.style === 'pill') {
    return (
      <div className={`mx-auto w-[95%] max-w-[1600px] ${className}`} aria-label="Our spices">
        <Band c={c} bg={c.bg} fg={c.text} className="rounded-full" style={{ borderWidth: c.borderWidth, borderStyle: 'solid' }} />
      </div>
    )
  }

  if (c.style === 'tilted') {
    return (
      <div className={`overflow-x-clip py-6 md:py-8 ${className}`} aria-label="Our spices">
        <Band c={c} bg={c.bg} fg={c.text} className="scale-x-[1.06]" style={{ rotate: `${c.tilt}deg` }} />
      </div>
    )
  }

  if (c.style === 'double') {
    const t = Math.abs(c.tilt) || 2
    return (
      <div className={`relative overflow-x-clip py-10 md:py-14 ${className}`} aria-label="Our spices">
        <Band c={c} bg={c.bg2} fg={c.text2} reverse className="absolute inset-x-0 top-1/2 -translate-y-1/2 scale-x-[1.08] opacity-95" style={{ rotate: `${t}deg` }} />
        <Band c={c} bg={c.bg} fg={c.text} className="relative z-10 scale-x-[1.08] shadow-[0_12px_24px_-12px_rgba(0,0,0,0.45)]" style={{ rotate: `${-t}deg` }} />
      </div>
    )
  }

  return (
    <div className={className} aria-label="Our spices">
      <Band c={c} bg={c.bg} fg={c.text} />
    </div>
  )
}
