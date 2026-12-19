import { Outlet, useLocation } from "react-router"

import { HeaderActions } from "@/components/header-actions"
import { NavMenu } from "@/components/nav-menu"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

// Pages that fill the whole content area without padding and scroll on their own.
const FULL_BLEED_PATHS = ["/events"]

export function AppLayout() {
  const { pathname } = useLocation()
  const fullBleed = FULL_BLEED_PATHS.includes(pathname)

  return (
    <TooltipProvider>
      <NavMenu />
      <main className="flex h-svh flex-col pl-14 md:pl-20">
        <header className="flex h-16 shrink-0 items-center justify-end border-b px-3 md:px-6">
          <HeaderActions showLogout inline />
        </header>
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
    </TooltipProvider>
  )
}
