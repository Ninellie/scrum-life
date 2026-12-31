import type { GraphNodeType } from "@/projects/graph-model"

export const GRAPH_REVEAL_TICK_MS = 50

const TYPE_ORDER: Record<GraphNodeType, number> = {
  project: 0,
  milestone: 1,
  task: 2,
}

const LABEL_LOD_MIN_SCALE: Record<GraphNodeType, number> = {
  project: 0.55,
  milestone: 0.9,
  task: 0.8,
}

export function compareNodesByRevealOrder(
  left: { id: string; type: GraphNodeType },
  right: { id: string; type: GraphNodeType }
): number {
  const typeDiff = TYPE_ORDER[left.type] - TYPE_ORDER[right.type]
  if (typeDiff !== 0) {
    return typeDiff
  }
  return left.id.localeCompare(right.id)
}

export function shouldShowNodeLabel(
  type: GraphNodeType,
  globalScale: number,
  labelZoomMultiplier: number
): boolean {
  const effectiveScale = globalScale * labelZoomMultiplier
  return effectiveScale >= LABEL_LOD_MIN_SCALE[type]
}
