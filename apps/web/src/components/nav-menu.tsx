import type { ComponentType } from "react"
import { CalendarRangeIcon, WalletIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { NavLink } from "react-router"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

type NavItem = {
  to: string
  labelKey: string
  icon: ComponentType
}

const NAV_ITEMS: NavItem[] = [
  { to: "/wallet", labelKey: "nav.wallet", icon: WalletIcon },
  { to: "/sprints", labelKey: "nav.sprints", icon: CalendarRangeIcon },
]

export function NavMenu() {
  const { t } = useTranslation()

  return (
    <nav className="fixed inset-y-0 left-0 flex w-14 flex-col items-center gap-2 border-r bg-background p-2 md:w-20 md:p-3">
      {NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => (
        <Tooltip key={to}>
          <TooltipTrigger asChild>
            <NavLink to={to} aria-label={t(labelKey)}>
              {({ isActive }) => (
                <Button
                  asChild
                  variant={isActive ? "default" : "ghost"}
                  className="size-10 rounded-2xl md:size-14 [&_svg:not([class*='size-'])]:size-5 md:[&_svg:not([class*='size-'])]:size-7"
                >
                  <span>
                    <Icon />
                  </span>
                </Button>
              )}
            </NavLink>
          </TooltipTrigger>
          <TooltipContent side="right">{t(labelKey)}</TooltipContent>
        </Tooltip>
      ))}
    </nav>
  )
}
