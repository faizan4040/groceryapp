import { redirect } from "next/navigation"
import { auth } from "@/auth"
import connectDB from "@/lib/db"
import User from "@/models/user.models"
import AdminShell from "@/components/admin/AdminShell"

// saved choice, else the device setting; the shell removes these classes when leaving the admin
const THEME_SCRIPT = `try{var t=localStorage.getItem('lazzatbits:admin-theme');var d=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;var c=document.documentElement.classList;c.toggle('admin-dark',d);c.toggle('dark',d)}catch(e){}`

/** Every /admin page is admins-only — the role is read from the database, not the (possibly stale) session. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user?.email) redirect("/login")

  await connectDB()
  const dbUser = await User.findOne({ email: session.user.email }, "name email image role").lean<{ name?: string; email: string; image?: string; role?: string }>()
  if (dbUser?.role !== "admin") redirect("/unauthorized")

  return (
    <>
      {/* apply the saved light/dark choice before the first paint (no white flash) */}
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <AdminShell user={{ name: dbUser.name || "Admin", email: dbUser.email, image: dbUser.image ?? null }}>
        {children}
      </AdminShell>
    </>
  )
}
