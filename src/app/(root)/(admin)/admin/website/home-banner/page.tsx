import { getHomeBanner } from "@/lib/homeBanner"
import HomeBannerEditor from "@/components/admin/HomeBannerEditor"

export const dynamic = "force-dynamic"

export default async function HomeBannerPage() {
  const banner = await getHomeBanner()
  return <HomeBannerEditor initial={banner} />
}
