import { getTicker } from "@/lib/siteContent"
import TickerEditor from "@/components/admin/TickerEditor"

export const dynamic = "force-dynamic"

export default async function SpiceTickerPage() {
  return <TickerEditor initial={await getTicker()} />
}
