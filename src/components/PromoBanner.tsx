import React from 'react'
import Link from 'next/link'
import { ArrowRight, Award, FlaskConical, Flame, Gem, Heart, Leaf, ShieldCheck, Sparkles, Sprout, Truck } from 'lucide-react'
import { DEFAULT_PROMO, type PromoConfig, type PromoIcon } from '@/lib/promoBanner'

const ICON: Record<PromoIcon, React.ElementType> = {
  leaf: Leaf, shield: ShieldCheck, gem: Gem, flame: Flame, award: Award,
  truck: Truck, heart: Heart, sparkles: Sparkles, sprout: Sprout, flask: FlaskConical,
}

function LeafPair({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 48" className={className} aria-hidden>
      <path d="M31 46 C 18 40, 8 26, 12 6 C 26 12, 34 28, 31 46 Z" fill="#4C8A2E" />
      <path d="M33 46 C 36 30, 46 16, 60 12 C 60 30, 50 42, 33 46 Z" fill="#6BAA3A" />
      <path d="M31 45 C 26 32, 20 20, 13 8" stroke="#2F5E1A" strokeWidth="1.4" fill="none" />
      <path d="M34 45 C 42 34, 50 22, 59 13" stroke="#3F7A22" strokeWidth="1.4" fill="none" />
    </svg>
  )
}

function Leaf3D({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 80 120" className={className} style={style} aria-hidden>
      <defs>
        <linearGradient id="promo-leaf" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#7FC04A" />
          <stop offset="100%" stopColor="#2F6B1C" />
        </linearGradient>
      </defs>
      <path d="M40 118 C 6 92, 0 44, 40 2 C 80 44, 74 92, 40 118 Z" fill="url(#promo-leaf)" />
      <path d="M40 116 L40 8" stroke="#24521A" strokeWidth="2" opacity=".6" />
    </svg>
  )
}

/** Brand banner below the spice ticker — every piece is editable from Admin → Website → Promo Banner. */
export default function PromoBanner({ config = DEFAULT_PROMO, preview = false }: { config?: PromoConfig; preview?: boolean }) {
  const c = config
  if (!c.enabled) return null

  const gold = { backgroundImage: `linear-gradient(180deg, ${c.gold1}, ${c.gold2})` }

  return (
    <section className={preview ? '' : 'mx-auto mt-8 w-[95%] max-w-[1600px] px-2 md:mt-12'} aria-label={`${c.headline1} ${c.headline2}`}>
      <div
        className="group relative isolate flex flex-col overflow-hidden rounded-[20px] lg:block shadow-xl shadow-black/20 md:rounded-[32px] lg:min-h-[440px] xl:min-h-[500px]"
        style={{ background: `linear-gradient(110deg, ${c.bgFrom} 0%, ${c.bgTo} 100%)`, color: c.textColor }}
      >
        {/* warm glow */}
        <div aria-hidden className="pointer-events-none absolute -z-10 left-[30%] top-[-20%] h-[140%] w-[60%] rounded-full opacity-60 blur-[90px]" style={{ background: c.glow }} />

        {/* product image — right side on desktop, below on mobile */}
        <div className="relative order-2 aspect-[16/10] w-full lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:w-[64%]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={c.image}
            alt={c.imageAlt}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.03] [mask-image:linear-gradient(to_bottom,transparent,black_22%)] lg:[mask-image:linear-gradient(to_right,transparent,black_22%)]"
            style={{ objectPosition: `${c.imagePosition}% 50%` }}
          />
        </div>

        {c.showLeaves && (
          <>
            <Leaf3D className="pointer-events-none absolute -bottom-6 -left-4 w-16 rotate-[35deg] opacity-80 blur-[1px] md:w-24" />
            <Leaf3D className="pointer-events-none absolute right-[18%] -top-8 hidden w-14 -rotate-[140deg] opacity-80 blur-[2px] lg:block" />
            <Leaf3D className="pointer-events-none absolute -right-3 top-[8%] hidden w-16 -rotate-[30deg] opacity-90 lg:block" />
          </>
        )}

        {/* copy */}
        <div className="relative z-10 order-1 flex flex-col px-6 pb-2 pt-8 sm:px-10 lg:max-w-[44%] lg:justify-center lg:py-12 lg:pl-14 lg:pr-0 xl:pl-20">
          {c.showBrand && (
            <div className="mb-4 w-fit text-center lg:mb-5">
              <LeafPair className="mx-auto -mb-2 h-8 w-auto md:h-10" />
              <p className="relative inline-block bg-clip-text font-serif text-[40px] leading-none text-transparent md:text-[56px]" style={gold}>
                {c.brandTitle}
                {c.showTm && <span className="absolute -right-5 top-0 text-xs font-sans md:text-sm" style={{ color: c.gold1 }}>™</span>}
              </p>
              {c.brandSub && (
                <p className="mt-2 flex items-center justify-center gap-3 text-xs font-semibold tracking-[0.55em] md:text-base" style={{ color: c.gold1 }}>
                  <span className="h-px w-8 md:w-14" style={{ background: c.gold2 }} />
                  {c.brandSub}
                  <span className="h-px w-8 md:w-14" style={{ background: c.gold2 }} />
                </p>
              )}
            </div>
          )}

          <h2 className="font-serif text-[38px] leading-[1.02] tracking-tight md:text-[56px] xl:text-[64px]">
            <span className="block">{c.headline1}</span>
            <span className="block bg-clip-text text-transparent" style={gold}>{c.headline2}</span>
          </h2>

          {c.text && <p className="mt-4 max-w-md text-[15px] leading-snug opacity-90 md:text-xl">{c.text}</p>}

          {c.features.length > 0 && (
            <ul className="mt-6 flex flex-wrap items-center gap-y-3">
              {c.features.map((f, i) => {
                const Icon = ICON[f.icon] ?? Leaf
                return (
                  <li key={i} className={`flex items-center gap-2.5 pr-4 md:pr-5 ${i > 0 ? 'border-l pl-4 md:pl-5' : ''}`} style={{ borderColor: `${c.gold2}66` }}>
                    <Icon size={28} strokeWidth={1.4} style={{ color: c.gold2 }} className="shrink-0" />
                    <span className="text-[13px] leading-tight md:text-[15px]">{f.line1}<br />{f.line2}</span>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="mt-7">
            {(() => {
              const cls = 'group/btn inline-flex items-center gap-3 rounded-full px-8 py-3.5 text-base font-semibold shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] transition hover:-translate-y-0.5 md:text-xl'
              const style = { background: `linear-gradient(180deg, ${c.buttonBg}, ${c.buttonBg}E6)`, color: c.buttonText }
              const inner = <>{c.button.label} <ArrowRight size={20} className="transition-transform group-hover/btn:translate-x-1" /></>
              // in the admin preview the button must not navigate away
              return preview
                ? <span className={cls} style={style}>{inner}</span>
                : <Link href={c.button.href} className={cls} style={style}>{inner}</Link>
            })()}
          </div>
        </div>
      </div>
    </section>
  )
}
