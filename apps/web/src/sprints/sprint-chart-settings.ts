import { useState } from "react"

export const SPRINT_CHARTS = ["burndown", "expense", "remainingBudget", "points"] as const

export type SprintChartId = (typeof SPRINT_CHARTS)[number]

export type SprintChartSettings = {
  type: "line" | "bar"
  showValues: boolean
  comparePrevious: boolean
  compareAverage: boolean
}

type SettingsByChart = Record<SprintChartId, SprintChartSettings>

const STORAGE_KEY = "sprints:charts:v1"

const LINE: SprintChartSettings = {
  type: "line",
  showValues: false,
  comparePrevious: true,
  compareAverage: false,
}

const DEFAULTS: SettingsByChart = {
  burndown: LINE,
  expense: { ...LINE, type: "bar" },
  remainingBudget: LINE,
  points: { ...LINE, type: "bar" },
}

function readSettings(): SettingsByChart {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<SettingsByChart>
    return Object.fromEntries(
      SPRINT_CHARTS.map((id) => [id, { ...DEFAULTS[id], ...stored?.[id] }])
    ) as SettingsByChart
  } catch {
    // Storage can be unavailable or contain something unreadable.
    return DEFAULTS
  }
}

/** Look of the sprint charts, remembered in the browser. */
export function useSprintChartSettings() {
  const [settings, setSettings] = useState(readSettings)

  function change(id: SprintChartId, patch: Partial<SprintChartSettings>) {
    const next = { ...settings, [id]: { ...settings[id], ...patch } }
    setSettings(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Storage can be unavailable in private mode or when disabled.
    }
  }

  return { settings, change }
}
