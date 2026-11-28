import {
  CalendarCheckIcon,
  DoorOpenIcon,
  LanguagesIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import { useLogout } from "@/auth/use-auth"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LANGUAGES, setLanguage, type Language } from "@/i18n"

const FLOATING_BUTTON_CLASS = "bg-background/80 backdrop-blur"

export function HeaderActions({ showLogout, inline = false }: { showLogout: boolean; inline?: boolean }) {
  const { t, i18n } = useTranslation()
  const { setTheme } = useTheme()
  const logout = useLogout()

  function toggleTheme() {
    const isDark = document.documentElement.classList.contains("dark")
    setTheme(isDark ? "light" : "dark")
  }

  return (
    <div className={inline ? "flex gap-2" : "fixed top-4 right-3 z-10 flex gap-2 md:right-4"}>
      {showLogout ? (
        <Button
          variant="secondary"
          size="icon-lg"
          aria-label={t("header.currentSprint")}
          asChild
        >
          <Link to="/sprints/current">
            <CalendarCheckIcon />
          </Link>
        </Button>
      ) : null}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon-lg"
            className={FLOATING_BUTTON_CLASS}
            aria-label={t("header.language")}
          >
            <LanguagesIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuRadioGroup
            value={i18n.language}
            onValueChange={(value) => setLanguage(value as Language)}
          >
            {LANGUAGES.map((language) => (
              <DropdownMenuRadioItem key={language} value={language}>
                {t(`languages.${language}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Button
        variant="outline"
        size="icon-lg"
        className={FLOATING_BUTTON_CLASS}
        aria-label={t("header.theme")}
        onClick={toggleTheme}
      >
        <MoonIcon className="dark:hidden" />
        <SunIcon className="hidden dark:block" />
      </Button>

      {showLogout ? (
        <Button
          variant="outline"
          size="icon-lg"
          className={FLOATING_BUTTON_CLASS}
          aria-label={t("header.logout")}
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          <DoorOpenIcon />
        </Button>
      ) : null}
    </div>
  )
}
