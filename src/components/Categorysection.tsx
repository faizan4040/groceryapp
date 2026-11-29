'use client'

import React, { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Minus, Plus, ShoppingBag } from 'lucide-react'
import { useDispatch, useSelector } from 'react-redux'
import { AppDispatch, RootState } from '@/redux/store'
import { addToCart, decreaseQty } from '@/redux/cartSlice'
import { IGrocery } from '@/types/grocery'
import { formatPrice } from '@/components/MasalaCard'

/* soft spice-tinted image panels */
const TINTS = ['#FFF3D6', '#FFE9E0', '#FFF8E3', '#FBEBDD', '#FFF1CC', '#FDEEE6']
const INITIAL = 10

function Bolts({ value }: { value: number }) {
  return (
    <span className="flex text-amber-500" aria-label={`${value} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className={`h-3 w-3 ${i < Math.round(value) ? '' : 'opacity-25'}`} aria-hidden>
          <path fill="currentColor" d="M13 2 4 14h7l-1 8 9-12h-7z" />
        </svg>
      ))}
    </span>
  )
}

function ShowcaseCard({ item, i }: { item: IGrocery; i: number }) {
  const dispatch = useDispatch<AppDispatch>()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const id = item._id.toString()
  const only = item.variants?.length === 1 ? item.variants[0] : null
  const lineId = only ? `${id}::${only.label}` : id
  const qty = useSelector((s: RootState) => s.cart.cartData.find((c) => (c.cartKey ?? c._id) === lineId)?.quantity ?? 0)

  const price = Number(item.price)
  const discount = Number(item.discount) || 0
  const original =
    item.originalPrice && Number(item.originalPrice) > price ? Number(item.originalPrice)
      : discount > 0 ? Math.round(price / (1 - discount / 100)) : null
  const outOfStock = item.stock === 0
  const hasOptions = (item.variants?.length ?? 0) > 1
  const bestWith = (item.tags?.length ? item.tags : [item.category]).filter(Boolean).slice(0, 2) as string[]
  const unit = only ? only.label : item.unit || ''

  const add = () =>
    dispatch(addToCart({
      _id: id, name: item.name, price, image: only?.image || item.image, quantity: 1,
      unit: only ? only.label : item.unit || '',
      ...(only ? { variant: only.label, cartKey: lineId } : {}),
    }))

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[22px] bg-white ring-1 ring-black/[0.06] shadow-[0_2px_10px_rgba(0,0,0,0.04)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_22px_34px_-16px_rgba(120,70,0,0.35)] hover:ring-amber-300/70">
      {/* image */}
      <Link
        href={`/products/${id}`}
        className="relative m-2 block aspect-square overflow-hidden rounded-[16px] isolate"
        style={{ background: TINTS[i % TINTS.length] }}
      >
        <span className="absolute left-1/2 top-1/2 h-[75%] w-[75%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70 blur-2xl" />

        {discount > 0 && !outOfStock && (
          <span className="absolute left-2 top-2 z-10 rounded-full bg-neutral-950 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">
            {discount}% off
          </span>
        )}
        {outOfStock && (
          <span className="absolute left-2 top-2 z-10 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-neutral-700 shadow">
            Sold out
          </span>
        )}
        {item.rating ? (
          <span className="absolute bottom-2 left-2 z-10 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-neutral-800 shadow-sm backdrop-blur">
            <svg viewBox="0 0 24 24" className="h-3 w-3 text-amber-500" aria-hidden><path fill="currentColor" d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>
            {item.rating.toFixed(1)}
          </span>
        ) : (
          <span className="absolute bottom-2 left-2 z-10 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-950">New</span>
        )}

        <Image
          src={item.image || '/categories/masalas.webp'}
          alt={item.name}
          fill
          sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 18vw"
          className={`object-contain p-5 mix-blend-multiply drop-shadow-[0_10px_10px_rgba(0,0,0,0.18)] transition-transform duration-700 ease-out group-hover:scale-110 group-hover:-rotate-3 ${outOfStock ? 'grayscale opacity-60' : ''}`}
        />
      </Link>

      {/* info */}
      <div className="flex flex-1 flex-col px-3.5 pb-3.5 pt-1.5">
        <Link href={`/products/${id}`}>
          <h3 className="line-clamp-2 min-h-[2.5rem] text-[14px] font-bold leading-tight text-neutral-900 transition-colors group-hover:text-amber-700 sm:text-[15px]">
            {item.name}
          </h3>
        </Link>

        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {unit && <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-600">{unit}</span>}
          {bestWith.map((b) => (
            <span key={b} className="truncate rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">{b}</span>
          ))}
        </div>

        {item.rating ? (
          <div className="mt-2 flex items-center gap-1.5">
            <Bolts value={item.rating} />
          </div>
        ) : null}

        {/* price + action */}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div className="leading-none">
            {original && <span className="block text-[11px] text-neutral-400 line-through">{formatPrice(original)}</span>}
            <span className="block text-base font-extrabold text-neutral-950 sm:text-[17px]">{formatPrice(price)}</span>
          </div>

          {!mounted ? (
            <div className="h-9 w-9 rounded-full bg-amber-400" />
          ) : outOfStock ? (
            <span className="rounded-full bg-neutral-100 px-3 py-2 text-[11px] font-bold text-neutral-400">Unavailable</span>
          ) : hasOptions ? (
            <Link
              href={`/products/${id}`}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-amber-400 px-3.5 text-[11px] font-extrabold uppercase tracking-wide text-neutral-950 transition hover:bg-neutral-950 hover:text-white"
            >
              Options
            </Link>
          ) : qty > 0 ? (
            <div className="inline-flex h-9 items-center rounded-full bg-neutral-950 text-white">
              <button onClick={() => dispatch(decreaseQty(lineId))} aria-label="Remove one" className="grid h-9 w-8 cursor-pointer place-items-center hover:text-amber-300">
                <Minus size={14} />
              </button>
              <span className="min-w-4 text-center text-xs font-bold">{qty}</span>
              <button onClick={add} aria-label="Add one more" className="grid h-9 w-8 cursor-pointer place-items-center hover:text-amber-300">
                <Plus size={14} />
              </button>
            </div>
          ) : (
            <button
              onClick={add}
              aria-label={`Add ${item.name} to bag`}
              className="group/btn inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-amber-400 pl-3 pr-3.5 text-[11px] font-extrabold uppercase tracking-wide text-neutral-950 transition hover:bg-neutral-950 hover:text-white active:scale-95"
            >
              <ShoppingBag size={14} /> Add
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

export default function ProductShowcase({ products: all = [] }: { products?: IGrocery[] }) {
  const [showAll, setShowAll] = useState(false)
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const active = (params.get('category') || '').trim().toLowerCase()

  // category chips from the products that actually exist
  const cats = Array.from(new Map(all.filter((p) => p.category).map((p) => [p.category!.toLowerCase(), p.category!])).values())
  const products = active ? all.filter((p) => (p.category || '').toLowerCase() === active) : all
  const activeLabel = cats.find((c) => c.toLowerCase() === active) ?? params.get('category')

  const pick = (c: string | null) => {
    setShowAll(false)
    const q = new URLSearchParams(params.toString())
    if (c) q.set('category', c); else q.delete('category')
    const qs = q.toString()
    router.replace(`${pathname}${qs ? `?${qs}` : ''}#shop`, { scroll: false })
  }

  if (!all.length) return null
  const visible = showAll ? products : products.slice(0, INITIAL)

  return (
    <section id="shop" className="scroll-mt-32 mx-auto w-[95%] max-w-[1600px] px-2 pt-16 md:pt-24" aria-labelledby="shop-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-800">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Freshly packed
          </p>
          <h2 id="shop-title" data-anim="lines" className="font-heading text-[30px] font-extrabold leading-[1.05] tracking-tight text-neutral-950 sm:text-[42px] lg:text-[52px]">
            {active ? <span className="capitalize">{activeLabel}</span> : <>Flavours everyone&apos;s talking about</>}
          </h2>
        </div>
        <p data-anim="up" className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-600">
          {products.length} {products.length === 1 ? 'product' : 'products'}
        </p>
      </div>

      {cats.length > 1 && (
        <div className="mt-6 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="Filter by category">
          {[null, ...cats].map((c) => {
            const on = c === null ? !active : c.toLowerCase() === active
            return (
              <button
                key={c ?? 'all'}
                role="tab"
                aria-selected={on}
                onClick={() => pick(c)}
                className={`shrink-0 cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold capitalize transition ${on ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 bg-white text-neutral-700 hover:border-neutral-900'}`}
              >
                {c ?? 'All'}
              </button>
            )
          })}
        </div>
      )}

      {products.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-neutral-300 p-10 text-center">
          <p className="font-semibold text-neutral-800">No products in this category yet.</p>
          <button onClick={() => pick(null)} className="mt-3 cursor-pointer text-sm font-semibold text-orange-600 hover:underline">See all products</button>
        </div>
      )}

      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5">
        {visible.map((p, i) => (
          <div key={p._id.toString()} data-anim="up">
            <ShowcaseCard item={p} i={i} />
          </div>
        ))}
      </div>

      {products.length > INITIAL && (
        <div className="mt-9 text-center">
          <button
            onClick={() => setShowAll((s) => !s)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-neutral-900 bg-white px-7 py-3 text-sm font-semibold text-neutral-900 transition hover:bg-neutral-900 hover:text-white"
          >
            {showAll ? 'Show less' : `View all ${products.length} flavours`}
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className={`text-orange-500 transition-transform duration-300 ${showAll ? 'rotate-180' : ''}`}>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      )}
    </section>
  )
}