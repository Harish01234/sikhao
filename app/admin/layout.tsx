import { AppShell, type AppNavItem } from "@/components/layout/app-sidebar"
import { requireRole } from "@/lib/auth-redirect"
import { profileImageUrl } from "@/lib/instructor-files"

const items: AppNavItem[] = [
  { title: "Dashboard", href: "/admin/dashboard" },
  { title: "People", href: "/admin/users" },
]

export const instant = false

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await requireRole("admin")
  const image = await profileImageUrl(session.user.image ?? null)

  return (
    <AppShell
      label="Admin"
      items={items}
      user={{
        name: session.user.name,
        email: session.user.email,
        image,
        role: "admin",
      }}
    >
      {children}
    </AppShell>
  )
}
