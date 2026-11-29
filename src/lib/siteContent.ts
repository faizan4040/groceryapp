import connectDB from '@/lib/db'
import SiteContent from '@/models/siteContent.model'
import { DEFAULT_TICKER, sanitizeTicker, type TickerConfig } from '@/lib/spiceTicker'
import { DEFAULT_PROMO, sanitizePromo, type PromoConfig } from '@/lib/promoBanner'
import { DEFAULT_DEALS, sanitizeDeals, type DealsConfig } from '@/lib/masalaDeals'
import { DEFAULT_TRENDING, sanitizeTrending, toReelProduct, type ResolvedReel, type TrendingConfig } from '@/lib/trendingReels'
import Grocery from '@/models/grocery.models'
import { DEFAULT_STORY, sanitizeStory, type StoryConfig } from '@/lib/ingredientsStory'

/** Saved spice-ticker settings, or the defaults when nothing is saved yet. */
export async function getTicker(): Promise<TickerConfig> {
  try {
    await connectDB()
    const doc = await SiteContent.findOne({ key: 'ticker' }).lean<{ data: unknown }>()
    return doc ? sanitizeTicker(doc.data) : DEFAULT_TICKER
  } catch (err) {
    console.error('[getTicker]', err)
    return DEFAULT_TICKER
  }
}

/** Saved promo-banner settings, or the defaults when nothing is saved yet. */
export async function getPromo(): Promise<PromoConfig> {
  try {
    await connectDB()
    const doc = await SiteContent.findOne({ key: 'promo' }).lean<{ data: unknown }>()
    return doc ? sanitizePromo(doc.data) : DEFAULT_PROMO
  } catch (err) {
    console.error('[getPromo]', err)
    return DEFAULT_PROMO
  }
}

/** Saved "Masala Deals" settings, or the defaults when nothing is saved yet. */
export async function getDeals(): Promise<DealsConfig> {
  try {
    await connectDB()
    const doc = await SiteContent.findOne({ key: 'deals' }).lean<{ data: unknown }>()
    return doc ? sanitizeDeals(doc.data) : DEFAULT_DEALS
  } catch (err) {
    console.error('[getDeals]', err)
    return DEFAULT_DEALS
  }
}

/** "Currently trending" settings plus each reel's linked product (looked up live, so price/name stay current). */
export async function getTrending(): Promise<{ config: TrendingConfig; reels: ResolvedReel[] }> {
  try {
    await connectDB()
    const doc = await SiteContent.findOne({ key: 'trending' }).lean<{ data: unknown }>()
    const config = doc ? sanitizeTrending(doc.data) : DEFAULT_TRENDING
    const ids = [...new Set(config.reels.map((r) => r.productId).filter(Boolean))]
    const products = ids.length ? await Grocery.find({ _id: { $in: ids } }).lean() : []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const byId = new Map((products as any[]).map((g) => [String(g._id), toReelProduct(g)]))
    const reels = config.reels.map((r) => ({ id: r.id, video: r.video, poster: r.poster, label: r.label, product: byId.get(r.productId) ?? null }))
    return { config, reels }
  } catch (err) {
    console.error('[getTrending]', err)
    return { config: DEFAULT_TRENDING, reels: [] }
  }
}

/** "Real spices. Real process." settings, or the defaults when nothing is saved yet. */
export async function getStory(): Promise<StoryConfig> {
  try {
    await connectDB()
    const doc = await SiteContent.findOne({ key: 'story' }).lean<{ data: unknown }>()
    return doc ? sanitizeStory(doc.data) : DEFAULT_STORY
  } catch (err) {
    console.error('[getStory]', err)
    return DEFAULT_STORY
  }
}
