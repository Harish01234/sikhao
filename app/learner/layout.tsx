import { AppShell, type AppNavItem } from "@/components/layout/app-sidebar"
import { requireRole } from "@/lib/auth-redirect"
import { profileImageUrl } from "@/lib/instructor-files"

const items: AppNavItem[] = [
  { title: "Dashboard", href: "/learner/dashboard" },
]

export const instant = false

export default async function LearnerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await requireRole("learner")
  const image = await profileImageUrl(session.user.image ?? null)

  return (
    <AppShell
      label="Learner"
      items={items}
      user={{
        name: session.user.name,
        email: session.user.email,
        image,
        role: "learner",
      }}
    >
      {children}
    </AppShell>
  )
}
