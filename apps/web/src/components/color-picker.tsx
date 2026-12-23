import { useRef, useState, type PointerEvent } from "react"

import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/

type Hsv = { h: number; s: number; v: number }

type ColorPickerProps = {
  value: string
  label: string
  disabled?: boolean
  onChange: (color: string) => void
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function hexToRgb(hex: string) {
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16),
  }
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`
}

function rgbToHsv(r: number, g: number, b: number): Hsv {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const delta = max - min
  let h = 0

  if (delta !== 0) {
    if (max === red) {
      h = ((green - blue) / delta) % 6
    } else if (max === green) {
      h = (blue - red) / delta + 2
    } else {
      h = (red - green) / delta + 4
    }
    h *= 60
    if (h < 0) {
      h += 360
    }
  }

  return { h, s: max === 0 ? 0 : delta / max, v: max }
}

function hsvToHex({ h, s, v }: Hsv) {
  const chroma = v * s
  const x = chroma * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - chroma
  let r = 0
  let g = 0
  let b = 0

  if (h < 60) {
    r = chroma
    g = x
  } else if (h < 120) {
    r = x
    g = chroma
  } else if (h < 180) {
    g = chroma
    b = x
  } else if (h < 240) {
    g = x
    b = chroma
  } else if (h < 300) {
    r = x
    b = chroma
  } else {
    r = chroma
    b = x
  }

  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255)
}

function parseHex(value: string) {
  return HEX_PATTERN.test(value) ? value.toLowerCase() : null
}

function hsvFromHex(hex: string, hue: number): Hsv {
  const { r, g, b } = hexToRgb(hex)
  const next = rgbToHsv(r, g, b)
  return next.s === 0 ? { ...next, h: hue } : next
}

export function ColorPicker({ value, label, disabled, onChange }: ColorPickerProps) {
  const areaRef = useRef<HTMLDivElement>(null)
  const parsed = parseHex(value) ?? "#000000"
  const [hue, setHue] = useState(() => hsvFromHex(parsed, 0).h)
  const [hexDraft, setHexDraft] = useState(parsed)
  const hsv = hsvFromHex(parsed, hue)
  const hueColor = hsvToHex({ h: hsv.h, s: 1, v: 1 })

  function commit(next: Hsv) {
    const hex = hsvToHex(next)
    setHue(next.h)
    setHexDraft(hex)
    if (hex !== parsed) {
      onChange(hex)
    }
  }

  function pickFromPointer(event: PointerEvent<HTMLDivElement>) {
    const area = areaRef.current
    if (!area || disabled) {
      return
    }

    const rect = area.getBoundingClientRect()
    commit({
      h: hsv.h,
      s: clamp((event.clientX - rect.left) / rect.width, 0, 1),
      v: 1 - clamp((event.clientY - rect.top) / rect.height, 0, 1),
    })
  }

  return (
    <div
      className={cn("flex flex-col gap-2", disabled && "pointer-events-none opacity-50")}
      aria-label={label}
    >
      <div
        ref={areaRef}
        role="slider"
        aria-label={label}
        aria-valuetext={parsed}
        tabIndex={disabled ? -1 : 0}
        className="relative h-28 w-full cursor-crosshair touch-none overflow-hidden rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{
          backgroundColor: hueColor,
          backgroundImage:
            "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)",
        }}
        onPointerDown={(event) => {
          event.preventDefault()
          event.currentTarget.setPointerCapture(event.pointerId)
          pickFromPointer(event)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            pickFromPointer(event)
          }
        }}
      >
        <span
          className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md ring-1 ring-black/20"
          style={{
            left: `${hsv.s * 100}%`,
            top: `${(1 - hsv.v) * 100}%`,
            backgroundColor: parsed,
          }}
        />
      </div>
      <Slider
        min={0}
        max={360}
        step={1}
        disabled={disabled}
        value={[Math.round(hsv.h)]}
        aria-label={label}
        className="[&_[data-slot=slider-range]]:bg-transparent [&_[data-slot=slider-track]]:bg-[linear-gradient(to_right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)]"
        onValueChange={([nextHue]) => commit({ ...hsv, h: nextHue ?? hsv.h })}
      />
      <div className="flex items-center gap-2">
        <span
          className="size-8 shrink-0 rounded-md ring-1 ring-foreground/10"
          style={{ backgroundColor: parsed }}
        />
        <Input
          value={hexDraft}
          disabled={disabled}
          spellCheck={false}
          aria-label={label}
          className="h-8 font-mono tabular-nums"
          onChange={(event) => {
            const next = event.target.value
            setHexDraft(next)
            const hex = parseHex(next.startsWith("#") ? next : `#${next}`)
            if (hex) {
              setHue(hsvFromHex(hex, hsv.h).h)
              onChange(hex)
            }
          }}
          onBlur={() => setHexDraft(parsed)}
        />
      </div>
    </div>
  )
}
