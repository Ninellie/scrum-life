export type GraphPhysicsNumericKey =
  | "chargeStrength"
  | "linkDistance"
  | "linkStrength"
  | "centerStrength"
  | "collideRadius"
  | "alphaDecay"
  | "velocityDecay"
  | "baseNodeRadius"
  | "degreeScale"
  | "labelZoomMultiplier"
  | "revealDurationSeconds"

export type GraphPhysicsSettings = {
  [K in GraphPhysicsNumericKey]: number
} & {
  enableNodeDrag: boolean
}

export const DEFAULT_GRAPH_PHYSICS: GraphPhysicsSettings = {
  chargeStrength: -180,
  linkDistance: 56,
  linkStrength: 0.55,
  centerStrength: 0.04,
  collideRadius: 10,
  alphaDecay: 0.03,
  velocityDecay: 0.6,
  baseNodeRadius: 11,
  degreeScale: 0.08,
  labelZoomMultiplier: 1,
  revealDurationSeconds: 6,
  enableNodeDrag: true,
}

const STORAGE_KEY = "projects.graph.physics.v1"

const SETTING_BOUNDS: Record<
  GraphPhysicsNumericKey,
  { min: number; max: number }
> = {
  chargeStrength: { min: -800, max: 0 },
  linkDistance: { min: 5, max: 200 },
  linkStrength: { min: 0, max: 1 },
  centerStrength: { min: 0, max: 1 },
  collideRadius: { min: 0, max: 40 },
  alphaDecay: { min: 0, max: 0.1 },
  velocityDecay: { min: 0, max: 1 },
  baseNodeRadius: { min: 1, max: 20 },
  degreeScale: { min: 0, max: 0.3 },
  labelZoomMultiplier: { min: 0.25, max: 4 },
  revealDurationSeconds: { min: 4, max: 180 },
}

const FIXED_SETTING_KEYS: GraphPhysicsNumericKey[] = [
  "collideRadius",
  "alphaDecay",
  "velocityDecay",
]

function clampNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback
  }
  return Math.min(max, Math.max(min, value))
}

export function normalizeGraphPhysicsSettings(
  value: Partial<GraphPhysicsSettings> | null | undefined
): GraphPhysicsSettings {
  const source = value ?? {}
  const next = { ...DEFAULT_GRAPH_PHYSICS }
  ;(Object.keys(SETTING_BOUNDS) as GraphPhysicsNumericKey[]).forEach((key) => {
    if (FIXED_SETTING_KEYS.includes(key)) {
      next[key] = DEFAULT_GRAPH_PHYSICS[key]
      return
    }
    const bounds = SETTING_BOUNDS[key]
    next[key] = clampNumber(
      source[key],
      DEFAULT_GRAPH_PHYSICS[key],
      bounds.min,
      bounds.max
    )
  })
  next.enableNodeDrag = source.enableNodeDrag !== false
  return next
}

export function readGraphPhysicsSettings(): GraphPhysicsSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return { ...DEFAULT_GRAPH_PHYSICS }
    }
    const parsed = JSON.parse(raw) as Partial<GraphPhysicsSettings>
    return normalizeGraphPhysicsSettings(parsed)
  } catch {
    return { ...DEFAULT_GRAPH_PHYSICS }
  }
}

export function writeGraphPhysicsSettings(
  settings: GraphPhysicsSettings
): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(normalizeGraphPhysicsSettings(settings))
    )
  } catch {
    /* ignore */
  }
}

const FORCE_SETTING_KEYS: GraphPhysicsNumericKey[] = [
  "chargeStrength",
  "linkDistance",
  "linkStrength",
  "centerStrength",
  "collideRadius",
  "alphaDecay",
  "velocityDecay",
  "baseNodeRadius",
  "degreeScale",
]

export function didForceSettingsChange(
  previous: GraphPhysicsSettings,
  next: GraphPhysicsSettings
): boolean {
  return FORCE_SETTING_KEYS.some((key) => previous[key] !== next[key])
}

export function nodeRadiusFromDegree(
  degree: number,
  baseNodeRadius: number,
  degreeScale: number
): number {
  return baseNodeRadius * (1 + Math.max(degree, 0) * degreeScale)
}
