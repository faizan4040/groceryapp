import { getDeals } from "@/lib/siteContent"
import { getUsableCoupons } from "@/lib/coupons"
import DealsEditor from "@/components/admin/DealsEditor"

export const dynamic = "force-dynamic"

export default async function MasalaDealsPage() {
  const [deals, coupons] = await Promise.all([getDeals(), getUsableCoupons()])
  return <DealsEditor initial={deals} coupons={coupons} />
}
