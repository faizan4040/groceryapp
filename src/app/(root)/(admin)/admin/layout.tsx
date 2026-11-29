import { redirect } from "next/navigation"
import { auth } from "@/auth"
import connectDB from "@/lib/db"
import User from "@/models/user.models"
import AdminShell from "@/components/admin/AdminShell"

/** Every /admin page is admins-only — the role is read from the database, not the (possibly stale) session. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user?.email) redirect("/login")

  await connectDB()
  const dbUser = await User.findOne({ email: session.user.email }, "name email image role").lean<{ name?: string; email: string; image?: string; role?: string }>()
  if (dbUser?.role !== "admin") redirect("/unauthorized")

  return (
    <AdminShell user={{ name: dbUser.name || "Admin", email: dbUser.email, image: dbUser.image ?? null }}>
      {children}
    </AdminShell>
  )
}
