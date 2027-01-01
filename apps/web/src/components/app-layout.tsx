import { Outlet, useLocation } from "react-router"
import { useTranslation } from "react-i18next"

import { BrandEmblem } from "@/components/brand-emblem"
import { HeaderActions } from "@/components/header-actions"
import { NavMenu } from "@/components/nav-menu"
import { Toaster } from "@/components/ui/sonner"
import { cn } from "@/lib/utils"

// Pages that fill the whole content area without padding and scroll on their own.
const FULL_BLEED_PATHS = ["/events", "/sprints", "/projects", "/quests"]

function pageTitleKey(pathname: string) {
  if (pathname.startsWith("/stats")) {
    return "nav.stats"
  }

  if (pathname.startsWith("/events")) {
    return "nav.events"
  }

  if (pathname.startsWith("/sprints")) {
    return "nav.sprints"
  }

  if (pathname.startsWith("/projects")) {
    return "nav.projects"
  }

  if (pathname.startsWith("/quests")) {
    return "nav.tasks"
  }

  return "nav.wallet"
}

function PageTitle({ title }: { title: string }) {
  return (
    <h1 className="relative text-3xl font-semibold tracking-tight">
      <span aria-hidden className="absolute top-0.5 left-0.5 text-chart-2">
        {title}
      </span>
      <span className="relative text-primary">{title}</span>
    </h1>
  )
}

export function AppLayout() {
  const { pathname } = useLocation()
  const { t } = useTranslation()
  const fullBleed = FULL_BLEED_PATHS.some((path) => pathname.startsWith(path))

  return (
    <>
      <header className="app-header fixed inset-x-0 top-0 z-20 flex h-16 overflow-visible">
        <div className="flex w-14 shrink-0 items-center justify-center md:w-20">
          <BrandEmblem
            to="/sprints/current"
            imgClassName="size-12 md:size-14"
          />
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-between gap-3 px-3 md:px-6">
          <PageTitle title={t(pageTitleKey(pathname))} />
          <HeaderActions showLogout inline />
        </div>
      </header>
      <NavMenu />
      <main className="flex h-svh flex-col pt-16 pl-14 md:pl-20">
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col",
            fullBleed ? "overflow-hidden" : "overflow-auto p-3 md:p-6"
          )}
        >
          <Outlet />
        </div>
      </main>
      <Toaster />
    </>
  )
}
