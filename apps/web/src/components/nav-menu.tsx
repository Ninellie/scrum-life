import type { ComponentType } from "react"
import {
  CalendarClockIcon,
  CalendarRangeIcon,
  ChartLineIcon,
  FolderKanbanIcon,
  ListTodoIcon,
  WalletIcon,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { NavLink } from "react-router"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

type NavItem = {
  to: string
  labelKey: string
  icon: ComponentType<{ className?: string }>
}

const NAV_ITEMS: NavItem[] = [
  { to: "/wallet", labelKey: "nav.wallet", icon: WalletIcon },
  { to: "/stats", labelKey: "nav.stats", icon: ChartLineIcon },
  { to: "/events", labelKey: "nav.events", icon: CalendarClockIcon },
  { to: "/sprints", labelKey: "nav.sprints", icon: CalendarRangeIcon },
  { to: "/projects", labelKey: "nav.projects", icon: FolderKanbanIcon },
  { to: "/quests", labelKey: "nav.tasks", icon: ListTodoIcon },
]

export function NavMenu() {
  const { t } = useTranslation()

  return (
    <nav className="fixed top-16 bottom-0 left-0 flex w-14 flex-col items-stretch gap-1 border-r bg-sidebar p-2 md:w-20">
      {NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => (
        <Tooltip key={to}>
          <TooltipTrigger asChild>
            <div>
              <NavLink
                to={to}
                aria-label={t(labelKey)}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] leading-none font-medium text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30",
                    isActive &&
                      "bg-primary/20 text-primary hover:bg-primary/25 hover:text-primary"
                  )
                }
              >
                <Icon className="size-5 md:size-6" />
                <span className="hidden md:block">{t(labelKey)}</span>
              </NavLink>
            </div>
          </TooltipTrigger>
          <TooltipContent side="right" className="md:hidden">
            {t(labelKey)}
          </TooltipContent>
        </Tooltip>
      ))}
    </nav>
  )
}
