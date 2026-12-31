import type { NodeObject } from "react-force-graph-2d"

import type { ProjectGraphNode } from "@/projects/graph-model"
import {
  nodeRadiusFromDegree,
  type GraphPhysicsSettings,
} from "@/projects/graph-physics"
import { shouldShowNodeLabel } from "@/projects/graph-reveal"

export const HOVER_SMOOTH_DURATION_MS = 667
export const HOVER_CLEAR_DELAY_MS = 50
export const HOVER_LABEL_DIM_ALPHA = 0.15
export const HOVER_NODE_DIM_VEIL = 0.82
export const HOVER_LINK_MAX_WIDTH = 2.5
export const HOVER_LINK_HIGHLIGHT_ALPHA = 0.9
export const HOVER_LINK_DIM_ALPHA = 0.06

const TYPE_RADIUS_SCALE: Record<ProjectGraphNode["type"], number> = {
  project: 1.55,
  milestone: 1.15,
  task: 0.72,
}

export type NodeHoverPaint = {
  dim: number
  backgroundColor: string
}

export type Rgba = { r: number; g: number; b: number; a: number }

export type HoverTween = {
  value: number
  from: number
  to: number
  elapsedMs: number
}

export function parseColor(color: string): Rgba {
  if (color.startsWith("#")) {
    const hex = color.slice(1)
    const full =
      hex.length === 3
        ? hex
            .split("")
            .map((char) => char + char)
            .join("")
        : hex
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
      a: 1,
    }
  }
  const match = color.match(/rgba?\(([^)]+)\)/)
  if (match) {
    const parts = match[1].split(",").map((part) => Number(part.trim()))
    return {
      r: parts[0] ?? 0,
      g: parts[1] ?? 0,
      b: parts[2] ?? 0,
      a: parts[3] ?? 1,
    }
  }
  return { r: 0, g: 0, b: 0, a: 1 }
}

export function rgbaString(color: Rgba): string {
  return `rgba(${Math.round(color.r)}, ${Math.round(color.g)}, ${Math.round(color.b)}, ${color.a})`
}

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t
}

export function hoverTweenValue(
  tweens: Map<string, HoverTween>,
  id: string
): number {
  return tweens.get(id)?.value ?? 0
}

export function advanceHoverTween(
  tweens: Map<string, HoverTween>,
  id: string,
  target: number,
  dt: number,
  durationMs: number
): void {
  let tween = tweens.get(id)
  if (!tween) {
    tween = { value: 0, from: 0, to: 0, elapsedMs: durationMs }
    tweens.set(id, tween)
  }
  if (tween.to !== target) {
    tween.from = tween.value
    tween.to = target
    tween.elapsedMs = 0
  }
  if (tween.value === tween.to) {
    return
  }
  tween.elapsedMs += dt
  const progress = Math.min(1, tween.elapsedMs / durationMs)
  tween.value = lerp(tween.from, tween.to, progress)
}

export function nodeVisualRadius(
  node: NodeObject<ProjectGraphNode>,
  settings: GraphPhysicsSettings
): number {
  const typeScale = TYPE_RADIUS_SCALE[node.type] ?? 1
  return (
    nodeRadiusFromDegree(
      node.degree ?? 0,
      settings.baseNodeRadius,
      settings.degreeScale
    ) * typeScale
  )
}

export function paintNode(
  node: NodeObject<ProjectGraphNode>,
  ctx: CanvasRenderingContext2D,
  globalScale: number,
  settings: GraphPhysicsSettings,
  hover: NodeHoverPaint,
  selected: boolean,
  highlightColor: string
) {
  const x = node.x ?? 0
  const y = node.y ?? 0
  const radius = nodeVisualRadius(node, settings)

  ctx.save()

  ctx.beginPath()
  ctx.arc(x, y, radius, 0, 2 * Math.PI)
  ctx.fillStyle = node.color
  ctx.globalAlpha = node.done ? 0.45 : 1
  ctx.fill()
  ctx.globalAlpha = 1

  if (node.type === "milestone") {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
    ctx.strokeStyle = "rgba(0, 0, 0, 0.28)"
    ctx.lineWidth = Math.max(1.25, 1.6 / globalScale)
    ctx.stroke()
  }

  if (selected) {
    ctx.beginPath()
    ctx.arc(x, y, radius + 3 / globalScale, 0, 2 * Math.PI)
    ctx.strokeStyle = highlightColor
    ctx.lineWidth = Math.max(1.5, 2.2 / globalScale)
    ctx.stroke()
  }

  if (hover.dim > 0) {
    ctx.globalAlpha = hover.dim
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
    ctx.fillStyle = hover.backgroundColor
    ctx.fill()
  }

  ctx.restore()
}

export function paintNodeLabel(
  node: NodeObject<ProjectGraphNode>,
  ctx: CanvasRenderingContext2D,
  globalScale: number,
  labelColor: string,
  settings: GraphPhysicsSettings,
  alpha: number,
  forceVisible: boolean
) {
  if (
    !forceVisible &&
    !shouldShowNodeLabel(node.type, globalScale, settings.labelZoomMultiplier)
  ) {
    return
  }

  const x = node.x ?? 0
  const y = node.y ?? 0
  const radius = nodeVisualRadius(node, settings)
  const fontSize = 12 / globalScale
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.font = `${node.type === "project" ? "600 " : ""}${fontSize}px Geist Variable, sans-serif`
  ctx.textAlign = "center"
  ctx.textBaseline = "top"
  ctx.fillStyle = labelColor

  const lines = node.label.split("\n")
  const lineHeight = fontSize * 1.15
  const blockHeight = lines.length * lineHeight
  const startY = y - radius - 2 / globalScale - blockHeight
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, startY + i * lineHeight)
  }
  ctx.restore()
}

export function paintNodePointerArea(
  node: NodeObject<ProjectGraphNode>,
  color: string,
  ctx: CanvasRenderingContext2D,
  settings: GraphPhysicsSettings
) {
  const x = node.x ?? 0
  const y = node.y ?? 0
  const radius = nodeVisualRadius(node, settings)
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, 2 * Math.PI)
  ctx.fillStyle = color
  ctx.fill()
}

export function linkEndpointId(
  endpoint: string | { id?: string | number }
): string {
  if (typeof endpoint === "string") {
    return endpoint
  }
  return String(endpoint.id ?? "")
}

export function resolveEndpointId(
  endpoint: string | number | NodeObject<ProjectGraphNode> | undefined
): string {
  if (endpoint == null) {
    return ""
  }
  if (typeof endpoint === "string") {
    return endpoint
  }
  if (typeof endpoint === "number") {
    return String(endpoint)
  }
  return String(endpoint.id ?? "")
}
