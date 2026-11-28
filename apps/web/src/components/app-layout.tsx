import { Outlet } from "react-router"

import { HeaderActions } from "@/components/header-actions"
import { NavMenu } from "@/components/nav-menu"
import { TooltipProvider } from "@/components/ui/tooltip"

export function AppLayout() {
  return (
    <TooltipProvider>
      <NavMenu />
      <main className="flex h-svh flex-col pl-14 md:pl-20">
        <header className="flex h-16 shrink-0 items-center justify-end border-b px-3 md:px-6">
          <HeaderActions showLogout inline />
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-auto p-3 md:p-6">
          <Outlet />
        </div>
      </main>
    </TooltipProvider>
  )
}
