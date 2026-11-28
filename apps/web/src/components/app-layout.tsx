import { Outlet } from "react-router"

import { HeaderActions } from "@/components/header-actions"
import { NavMenu } from "@/components/nav-menu"
import { TooltipProvider } from "@/components/ui/tooltip"

export function AppLayout() {
  return (
    <TooltipProvider>
      <NavMenu />
      <HeaderActions showLogout />
      <main className="flex h-svh flex-col pl-14 md:pl-20">
        <div className="flex min-h-0 flex-1 flex-col overflow-auto p-3 pt-20 md:p-6 md:pt-20">
          <Outlet />
        </div>
      </main>
    </TooltipProvider>
  )
}
