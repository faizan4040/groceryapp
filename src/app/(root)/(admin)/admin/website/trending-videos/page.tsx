import connectDB from "@/lib/db"
import Grocery from "@/models/grocery.models"
import { getTrending } from "@/lib/siteContent"
import { toReelProduct } from "@/lib/trendingReels"
import TrendingEditor from "@/components/admin/TrendingEditor"

export const dynamic = "force-dynamic"

export default async function TrendingVideosPage() {
  await connectDB()
  const [{ config }, groceries] = await Promise.all([getTrending(), Grocery.find().sort({ name: 1 }).lean()])
  const products = JSON.parse(JSON.stringify(groceries.map(toReelProduct)))
  return <TrendingEditor initial={config} products={products} />
}
