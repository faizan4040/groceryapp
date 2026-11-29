import { getPromo } from "@/lib/siteContent"
import PromoEditor from "@/components/admin/PromoEditor"

export const dynamic = "force-dynamic"

export default async function PromoBannerPage() {
  return <PromoEditor initial={await getPromo()} />
}
