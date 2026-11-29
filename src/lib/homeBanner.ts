import connectDB from '@/lib/db'
import HomeBanner from '@/models/homeBanner.model'
import { DEFAULT_BANNER, sanitizeBanner, type HeroBanner } from '@/lib/heroSlides'

/** Saved banner from the database, or the built-in default if none is saved yet. */
export async function getHomeBanner(): Promise<HeroBanner> {
  try {
    await connectDB()
    const doc = await HomeBanner.findOne({ key: 'home' }).lean<{ slides: unknown; duration: number }>()
    return (doc && sanitizeBanner(doc)) || DEFAULT_BANNER
  } catch (err) {
    console.error('[getHomeBanner]', err)
    return DEFAULT_BANNER
  }
}
