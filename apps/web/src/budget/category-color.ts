const LIGHTNESS = [0.74, 0.8, 0.68] as const

function hash(value: string) {
  let result = 2166136261
  for (let index = 0; index < value.length; index++) {
    result ^= value.charCodeAt(index)
    result = Math.imul(result, 16777619)
  }

  return result >>> 0
}

const cache = new Map<string, string>()

export function categoryColor(id: string) {
  const cached = cache.get(id)
  if (cached) {
    return cached
  }

  const value = hash(id)
  const hue = value % 360
  const lightness = LIGHTNESS[Math.floor(value / 360) % LIGHTNESS.length]
  const color = `oklch(${lightness} 0.14 ${hue})`
  cache.set(id, color)

  return color
}

export function categoryTint(id: string) {
  return `color-mix(in oklch, ${categoryColor(id)} 30%, transparent)`
}
