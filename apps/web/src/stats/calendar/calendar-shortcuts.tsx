import { useTranslation } from "react-i18next"

const SHORTCUTS = [
  { keys: ["←", "→"], label: "stats.calendar.shortcutDay" },
  { keys: ["Ctrl", "←", "→"], label: "stats.calendar.shortcutWeek" },
  { keys: ["D"], label: "stats.calendar.shortcutDuplicate" },
  { keys: ["Delete"], label: "stats.calendar.shortcutDelete" },
  { keys: ["Esc"], label: "stats.calendar.shortcutDeselect" },
] as const

export function CalendarShortcuts() {
  const { t } = useTranslation()

  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <p className="text-sm text-muted-foreground">{t("stats.calendar.panelEmpty")}</p>
      <div className="flex flex-col gap-2">
        <h2 className="text-xs font-medium text-muted-foreground">
          {t("stats.calendar.shortcuts")}
        </h2>
        <ul className="flex flex-col gap-2">
          {SHORTCUTS.map((shortcut) => (
            <li key={shortcut.label} className="flex items-center justify-between gap-3 text-sm">
              <span>{t(shortcut.label)}</span>
              <span className="flex shrink-0 items-center gap-1">
                {shortcut.keys.map((key) => (
                  <kbd
                    key={key}
                    className="rounded-md border bg-muted px-1.5 py-0.5 font-sans text-xs text-muted-foreground"
                  >
                    {key}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
