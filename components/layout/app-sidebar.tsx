"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BookOpen, LayoutDashboardIcon, UserRound, Users } from "lucide-react"

import { AccountMenu, type AccountUser } from "@/components/layout/account-menu"
import { BrandLogo } from "@/components/layout/brand-logo"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"

function navIcon(title: string) {
  if (title === "Courses") {
    return BookOpen
  }

  if (title === "People") {
    return Users
  }

  if (title === "Profile") {
    return UserRound
  }

  return LayoutDashboardIcon
}

export type AppNavItem = {
  title: string
  href: string
}

export function AppShell({
  label,
  items,
  user,
  children,
}: {
  label: string
  items: AppNavItem[]
  user: AccountUser
  children: React.ReactNode
}) {
  const pathname = usePathname()

  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar label={label} items={items} user={user} />
        <SidebarInset>
          <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-background px-4">
            <SidebarTrigger />
            <p className="truncate text-sm font-medium text-foreground">
              {sectionName(pathname)}
            </p>
          </header>
          {children}
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}

function sectionName(pathname: string) {
  if (pathname.startsWith("/learner")) {
    return "My courses"
  }

  if (pathname.startsWith("/admin/users")) {
    return "People"
  }

  if (pathname.startsWith("/instructor/courses")) {
    return "Courses"
  }

  if (pathname.startsWith("/instructor/profile")) {
    return "Profile"
  }

  return "Dashboard"
}

function AppSidebar({
  label,
  items,
  user,
}: {
  label: string
  items: AppNavItem[]
  user: AccountUser
}) {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link href="/" className="flex items-center rounded-md px-2 py-1">
          <span className="group-data-[collapsible=icon]:hidden">
            <BrandLogo />
          </span>
          <span className="hidden group-data-[collapsible=icon]:inline-flex">
            <BrandLogo variant="icon" />
          </span>
        </Link>
        <p className="px-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          {label}
        </p>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`)

                const Icon = navIcon(item.title)

                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.title}
                      render={<Link href={item.href} />}
                    >
                      <Icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="gap-1">
        <ThemeToggle layout="sidebar" />
        <AccountMenu user={user} trigger="sidebar" />
      </SidebarFooter>
    </Sidebar>
  )
}
