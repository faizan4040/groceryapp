import { auth } from "@/auth"
import { getDashboardData } from "@/lib/adminDashboard"
import DashboardView from "@/components/admin/DashboardView"

export const dynamic = "force-dynamic"

export default async function DashboardPage() {
  const [session, data] = await Promise.all([auth(), getDashboardData()])
  return <DashboardView data={data} name={session?.user?.name || "Admin"} />
}
