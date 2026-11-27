import { Outlet } from "react-router"

import { HeaderActions } from "@/components/header-actions"
import { NavMenu } from "@/components/nav-menu"
import { TooltipProvider } from "@/components/ui/tooltip"

export function AppLayout() {
  return (
    <TooltipProvider>
      <NavMenu />
      <HeaderActions showLogout />
      <main className="min-h-svh pl-20">
        <div className="p-6 pt-20">
          <Outlet />
        </div>
      </main>
    </TooltipProvider>
  )
}
