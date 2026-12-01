import { AppShell, type AppNavItem } from "@/components/layout/app-sidebar"
import { requireRole } from "@/lib/auth-redirect"
import { profileImageUrl } from "@/lib/instructor-files"

const items: AppNavItem[] = [
  { title: "Dashboard", href: "/instructor/dashboard" },
  { title: "Courses", href: "/instructor/courses" },
  { title: "Profile", href: "/instructor/profile" },
]

export const instant = false

export default async function InstructorLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await requireRole("instructor")
  const image = await profileImageUrl(session.user.image ?? null)

  return (
    <AppShell
      label="Instructor"
      items={items}
      user={{
        name: session.user.name,
        email: session.user.email,
        image,
        role: "instructor",
      }}
    >
      {children}
    </AppShell>
  )
}
