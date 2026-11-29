import React from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import mongoose from 'mongoose'
import { ArrowRight, Check, ChevronRight, Star } from 'lucide-react'

import connectDB from '@/lib/db'
import { auth } from '@/auth'
import Grocery from '@/models/grocery.models'
import Review from '@/models/review.model'
import User from '@/models/user.models'
import { IGrocery } from '@/types/grocery'
import { getCouponOffers } from '@/lib/coupons'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ProductView, { type Media, type PVariant } from '@/components/product/ProductView'
import ReviewSection from '@/components/ReviewSection'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ id: string }>
}

/* ───────────────────────────── data ───────────────────────────── */

async function getData(id: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null
  await connectDB()

  const product = await Grocery.findById(id).lean()
  if (!product) return null
  const p = JSON.parse(JSON.stringify(product)) as IGrocery

  const [sameCat, others, ratingAgg, coupons] = await Promise.all([
    Grocery.find({ _id: { $ne: id }, category: p.category }).limit(5).lean(),
    Grocery.find({ _id: { $ne: id }, category: { $ne: p.category } }).sort({ createdAt: -1 }).limit(5).lean(),
    Review.aggregate([
      { $match: { groceryId: new mongoose.Types.ObjectId(id) } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]),
    getCouponOffers(),
  ])

  const related = JSON.parse(JSON.stringify([...sameCat, ...others].slice(0, 5))) as IGrocery[]
  const rating = ratingAgg[0] ? { avg: Math.round(ratingAgg[0].avg * 10) / 10, count: ratingAgg[0].count as number } : null
  return { product: p, related, rating, coupons }
}

/** The signed-in customer's database id (reviews are tied to it). */
async function currentUserId(): Promise<string | null> {
  const session = await auth()
  if (!session?.user?.email) return null
  const u = await User.findOne({ email: session.user.email }, '_id').lean<{ _id: unknown }>()
  return u ? String(u._id) : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  if (!mongoose.Types.ObjectId.isValid(id)) return {}
  await connectDB()
  const p = await Grocery.findById(id).select('name category description').lean<{ name: string; category: string; description?: string }>()
  return p ? { title: `${p.name} | LazzatBits`, description: p.description?.slice(0, 160) || `Buy ${p.name} — pure ${p.category} masala.` } : {}
}

/* ───────────────────────────── page ───────────────────────────── */

export default async function ProductDetailPage({ params }: Props) {
  const { id } = await params
  const [data, userId] = await Promise.all([getData(id), currentUserId()])
  if (!data) return notFound()

  const { product, related, rating, coupons } = data

  /* pack sizes — fall back to the single price when the product has no variants */
  const hasVariants = !!product.variants?.length
  const price = Number(product.price)
  const discount = Number(product.discount) || 0
  const fallbackMrp =
    product.originalPrice && Number(product.originalPrice) > price
      ? Number(product.originalPrice)
      : discount > 0 ? Math.round(price / (1 - discount / 100)) : undefined
  const variants: PVariant[] = hasVariants
    ? product.variants!.map((v) => ({ label: v.label, price: Number(v.price), originalPrice: v.originalPrice ? Number(v.originalPrice) : undefined, stock: v.stock, image: v.image, video: v.video }))
    : [{ label: product.unit === 'pack' || product.unit === 'piece' ? `1 ${product.unit}` : 'Regular pack', price, originalPrice: fallbackMrp, stock: product.stock }]

  /* gallery: product photos, then each pack's photo and video */
  const seen = new Set<string>()
  const media: Media[] = []
  const push = (m: Media) => { if (m.src && !seen.has(m.src)) { seen.add(m.src); media.push(m) } }
  ;[product.image, ...(product.images ?? [])].forEach((src) => push({ type: 'image', src }))
  variants.forEach((v) => { if (v.image) push({ type: 'image', src: v.image }) })
  variants.forEach((v) => { if (v.video) push({ type: 'video', src: v.video, poster: v.image || product.image }) })

  /* details accordions */
  const highlights = (product.highlights ?? []).map((h) => (typeof h === 'string' ? { title: h, text: '' } : h))
  const sections: { title: string; body: React.ReactNode }[] = [
    {
      title: 'Description',
      body: <p>{product.description || `Pure ${product.category?.toLowerCase() || 'masala'} with bold colour and rich aroma — packed fresh for your everyday cooking.`}</p>,
    },
  ]
  if (highlights.length) {
    sections.push({
      title: 'Why you’ll love it',
      body: (
        <ul className="space-y-2.5">
          {highlights.map((h) => (
            <li key={h.title} className="flex gap-2.5">
              <Check size={16} className="mt-0.5 shrink-0 text-emerald-600" />
              <span><b className="text-neutral-900">{h.title}</b>{h.text ? ` — ${h.text}` : ''}</span>
            </li>
          ))}
        </ul>
      ),
    })
  }
  if (product.ingredients) sections.push({ title: 'Ingredients', body: <p>{product.ingredients}</p> })
  if (product.nutrition?.length) {
    sections.push({
      title: 'Nutrition facts',
      body: (
        <>
          {product.nutritionServing && <p className="mb-2 text-xs text-neutral-500">{product.nutritionServing}</p>}
          <dl className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
            {product.nutrition.map((n) => (
              <div key={n.label} className="flex justify-between px-3 py-2">
                <dt>{n.label}</dt>
                <dd className="font-semibold text-neutral-900">{n.value}</dd>
              </div>
            ))}
          </dl>
        </>
      ),
    })
  }
  sections.push({
    title: 'Shipping & returns',
    body: <p>Free shipping on orders over ₹499. Cash on delivery available. Unopened packs can be returned within 7 days — see our <Link href="/refund" className="font-semibold text-[#E4553A] hover:underline">return policy</Link>.</p>,
  })

  return (
    <>
      <Navbar />

      <main className="mx-auto w-[95%] max-w-[1400px] px-2 pb-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 overflow-hidden py-4 text-xs text-neutral-500 md:py-5">
          <Link href="/" className="shrink-0 hover:text-neutral-900">Home</Link>
          <ChevronRight size={12} className="shrink-0" />
          <Link href={`/?category=${encodeURIComponent(product.category || '')}#shop`} className="shrink-0 capitalize hover:text-neutral-900">{product.category || 'Products'}</Link>
          <ChevronRight size={12} className="shrink-0" />
          <span className="truncate font-medium text-neutral-900">{product.name}</span>
        </nav>

        <ProductView
          id={id}
          name={product.name}
          category={product.category || 'Masala'}
          image={product.image}
          unit={product.unit || ''}
          media={media}
          variants={variants}
          hasVariants={hasVariants}
          rating={rating}
          coupons={coupons}
          tags={product.tags ?? []}
          sections={sections}
        />

        {/* reviews */}
        <section id="reviews" className="mt-12 scroll-mt-28 border-t border-neutral-200 pt-10 md:mt-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-heading text-2xl font-extrabold tracking-tight text-neutral-950 md:text-3xl">Customer Reviews</h2>
            {rating && (
              <p className="flex items-center gap-2 text-sm text-neutral-600">
                <span className="flex text-[#E4553A]">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={16} className={i < Math.round(rating.avg) ? 'fill-current' : ''} />)}</span>
                <b className="text-neutral-900">{rating.avg}</b> out of 5 · {rating.count} {rating.count === 1 ? 'review' : 'reviews'}
              </p>
            )}
          </div>
          <ReviewSection groceryId={id} userId={userId} />
        </section>

        {/* you might also love */}
        {related.length > 0 && (
          <section className="mt-12 md:mt-16">
            <div className="mb-5 flex items-end justify-between">
              <h2 className="font-heading text-2xl font-extrabold tracking-tight text-neutral-950 md:text-3xl">You might also love</h2>
              <Link href="/#shop" className="hidden items-center gap-1.5 text-sm font-semibold text-neutral-900 hover:text-[#E4553A] sm:flex">View all <ArrowRight size={16} /></Link>
            </div>
            <div className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:none] md:gap-4 lg:grid lg:grid-cols-5">
              {related.map((r) => {
                const rid = r._id.toString()
                return (
                  <Link key={rid} href={`/products/${rid}`} className="group w-[62%] shrink-0 snap-start overflow-hidden rounded-[20px] border border-neutral-100 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-xl sm:w-[40%] md:w-[30%] lg:w-auto">
                    <div className="relative aspect-[4/3] bg-[#F6F1EA]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={r.image} alt={r.name} className="h-full w-full object-contain p-4 transition-transform duration-500 group-hover:scale-105" />
                    </div>
                    <div className="p-4">
                      <h3 className="line-clamp-1 text-sm font-bold text-neutral-900">{r.name}</h3>
                      <p className="mt-0.5 line-clamp-1 text-xs capitalize text-neutral-500">{r.category}</p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="font-heading font-extrabold text-neutral-950">₹{r.price}</span>
                        <span className="flex items-center gap-1 rounded-full bg-neutral-950 px-3 py-1.5 text-[11px] font-semibold text-white transition group-hover:bg-[#E4553A]">View <ArrowRight size={12} /></span>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </>
  )
}
