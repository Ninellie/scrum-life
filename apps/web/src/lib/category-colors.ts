export const NEUTRAL_COLOR = "var(--muted-foreground)"

// Mirrors the API palette so that new categories get the same next color on both sides.
export const CATEGORY_PALETTE = [
  "#f87171",
  "#fb923c",
  "#fbbf24",
  "#a3e635",
  "#4ade80",
  "#34d399",
  "#2dd4bf",
  "#38bdf8",
  "#60a5fa",
  "#818cf8",
  "#a78bfa",
  "#f472b6",
] as const

export function nextPaletteColor(existingCount: number) {
  return CATEGORY_PALETTE[existingCount % CATEGORY_PALETTE.length]
}
