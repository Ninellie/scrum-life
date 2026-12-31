import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { forceCollide, forceX, forceY } from "d3-force-3d"
import ForceGraph2D, {
  type ForceGraphMethods,
  type LinkObject,
  type NodeObject,
} from "react-force-graph-2d"

import {
  clearGraphLayout,
  loadGraphLayout,
  saveGraphLayout,
  type GraphNodePosition,
} from "@/projects/graph-layout-storage"
import type {
  ProjectGraphData,
  ProjectGraphLink,
  ProjectGraphNode,
} from "@/projects/graph-model"
import {
  HOVER_CLEAR_DELAY_MS,
  HOVER_LABEL_DIM_ALPHA,
  HOVER_LINK_DIM_ALPHA,
  HOVER_LINK_HIGHLIGHT_ALPHA,
  HOVER_LINK_MAX_WIDTH,
  HOVER_NODE_DIM_VEIL,
  HOVER_SMOOTH_DURATION_MS,
  advanceHoverTween,
  hoverTweenValue,
  lerp,
  linkEndpointId,
  nodeVisualRadius,
  paintNode,
  paintNodeLabel,
  paintNodePointerArea,
  parseColor,
  resolveEndpointId,
  rgbaString,
  type HoverTween,
  type NodeHoverPaint,
} from "@/projects/graph-paint"
import {
  didForceSettingsChange,
  type GraphPhysicsSettings,
} from "@/projects/graph-physics"
import {
  GRAPH_REVEAL_TICK_MS,
  shouldShowNodeLabel,
} from "@/projects/graph-reveal"

type ForceWithStrength = {
  strength?: (value: number) => unknown
}

type LinkForce = {
  distance?: (value: number | ((link: ProjectGraphLink) => number)) => unknown
  strength?: (value: number | ((link: ProjectGraphLink) => number)) => unknown
}

type CollideForce = {
  radius?: (accessor: (node: NodeObject<ProjectGraphNode>) => number) => unknown
}

const ZOOM_MIN = 0.1
const ZOOM_MAX = 12
const ZOOM_WHEEL_SENSITIVITY = 0.0016
const ZOOM_EASE = 0.2

function clampZoom(value: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value))
}

function fitGraphToNodes(
  graph: ForceGraphMethods<NodeObject<ProjectGraphNode>> | undefined,
  nodes: ProjectGraphNode[],
  width: number,
  height: number
) {
  if (!graph || nodes.length === 0 || width === 0 || height === 0) {
    return
  }

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const node of nodes) {
    if (typeof node.x !== "number" || typeof node.y !== "number") {
      continue
    }
    minX = Math.min(minX, node.x)
    maxX = Math.max(maxX, node.x)
    minY = Math.min(minY, node.y)
    maxY = Math.max(maxY, node.y)
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return
  }

  const padding = 96
  const graphWidth = Math.max(48, maxX - minX + 48)
  const graphHeight = Math.max(48, maxY - minY + 48)
  const zoom = clampZoom(
    Math.min(
      2.2,
      (width - padding * 2) / graphWidth,
      (height - padding * 2) / graphHeight
    )
  )
  graph.centerAt((minX + maxX) / 2, (minY + maxY) / 2, 400)
  graph.zoom(zoom, 400)
}

function configurePhysicsForces(
  graph: ForceGraphMethods<NodeObject<ProjectGraphNode>> | undefined,
  settings: GraphPhysicsSettings
) {
  if (!graph) {
    return
  }

  const charge = graph.d3Force("charge") as ForceWithStrength | undefined
  charge?.strength?.(settings.chargeStrength)

  const link = graph.d3Force("link") as LinkForce | undefined
  link?.distance?.((item) =>
    item.kind === "chain" ? settings.linkDistance * 1.7 : settings.linkDistance
  )
  link?.strength?.((item) =>
    item.kind === "chain"
      ? Math.min(1, settings.linkStrength + 0.2)
      : settings.linkStrength * 0.7
  )

  graph.d3Force("center", null)

  if (settings.centerStrength > 0) {
    graph.d3Force("x", forceX(0).strength(settings.centerStrength))
    graph.d3Force("y", forceY(0).strength(settings.centerStrength))
  } else {
    graph.d3Force("x", null)
    graph.d3Force("y", null)
  }

  const collideRadiusForNode = (node: NodeObject<ProjectGraphNode>) =>
    nodeVisualRadius(node, settings) + settings.collideRadius

  if (settings.collideRadius > 0 || settings.baseNodeRadius > 0) {
    const existingCollide = graph.d3Force("collide") as CollideForce | undefined
    if (existingCollide?.radius) {
      existingCollide.radius(collideRadiusForNode)
    } else {
      graph.d3Force("collide", forceCollide(collideRadiusForNode))
    }
  } else {
    graph.d3Force("collide", null)
  }
}

function wakePhysics(
  graph: ForceGraphMethods<NodeObject<ProjectGraphNode>> | undefined,
  nodes: ProjectGraphNode[]
) {
  if (!graph) {
    return
  }
  for (const node of nodes) {
    node.fx = undefined
    node.fy = undefined
  }
  graph.d3ReheatSimulation()
}

function collectNodePositions(
  nodes: ProjectGraphNode[]
): Record<string, GraphNodePosition> {
  const positions: Record<string, GraphNodePosition> = {}
  for (const node of nodes) {
    if (
      typeof node.x === "number" &&
      typeof node.y === "number" &&
      Number.isFinite(node.x) &&
      Number.isFinite(node.y)
    ) {
      positions[node.id] = { x: node.x, y: node.y }
    }
  }
  return positions
}

function readCanvasTheme(dark: boolean) {
  if (dark) {
    return {
      background: "#1c2430",
      text: "rgba(250, 250, 250, 0.92)",
      link: "rgba(170, 180, 196, 0.38)",
      highlight: "#f472b6",
    }
  }
  return {
    background: "#f4f7fb",
    text: "#1f2430",
    link: "rgba(70, 80, 96, 0.32)",
    highlight: "#e11d48",
  }
}

type ProjectGraphProps = {
  data: ProjectGraphData
  seedPositions: Record<string, GraphNodePosition>
  physics: GraphPhysicsSettings
  selectedId: string | null
  replayNonce: number
  onNodeClick: (node: ProjectGraphNode) => void
}

export function ProjectGraph({
  data,
  seedPositions,
  physics,
  selectedId,
  replayNonce,
  onNodeClick,
}: ProjectGraphProps) {
  const suppressNextNodeClickRef = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef<
    ForceGraphMethods<NodeObject<ProjectGraphNode>> | undefined
  >(undefined)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const physicsRef = useRef(physics)
  const [visibleCount, setVisibleCount] = useState(0)
  const visibleCountRef = useRef(0)
  const [revealGeneration, setRevealGeneration] = useState(0)
  const [revealNodes, setRevealNodes] = useState<ProjectGraphNode[]>([])
  const [revealLinks, setRevealLinks] = useState<ProjectGraphLink[]>([])
  const [layoutReady, setLayoutReady] = useState(false)
  const [darkTheme, setDarkTheme] = useState(() =>
    document.documentElement.classList.contains("dark")
  )
  const layoutPositionsRef = useRef<Record<string, GraphNodePosition>>({})
  const revealCompletedRef = useRef(false)
  const revealNodesRef = useRef<ProjectGraphNode[]>([])
  const bootstrappedGenerationRef = useRef<number | null>(null)
  const allowRevealReheatRef = useRef(false)
  const physicsConfiguredRef = useRef(false)
  const previousPhysicsRef = useRef<GraphPhysicsSettings | null>(null)
  const dataRef = useRef(data)
  const seedPositionsRef = useRef(seedPositions)
  const revealGenerationRef = useRef(revealGeneration)
  const revealTimerIdsRef = useRef<number[]>([])

  const adjacencyRef = useRef<Map<string, Set<string>>>(new Map())
  const hoveredIdRef = useRef<string | null>(null)
  const hoverNeighborsRef = useRef<Set<string>>(new Set())
  const nodeIntenRef = useRef<Map<string, HoverTween>>(new Map())
  const linkIntenRef = useRef<Map<string, HoverTween>>(new Map())
  const lastFrameRef = useRef(0)
  const hoverClearTimerRef = useRef<number | null>(null)
  const zoomTargetKRef = useRef<number | null>(null)
  const zoomAnchorRef = useRef<{ screenX: number; screenY: number } | null>(
    null
  )
  const zoomAnimRef = useRef(0)
  const selectedIdRef = useRef(selectedId)
  const stepZoomRef = useRef<() => void>(() => {})

  useEffect(() => {
    physicsRef.current = physics
  }, [physics])

  useEffect(() => {
    dataRef.current = data
  }, [data])

  useEffect(() => {
    seedPositionsRef.current = seedPositions
  }, [seedPositions])

  useEffect(() => {
    revealGenerationRef.current = revealGeneration
  }, [revealGeneration])

  useEffect(() => {
    revealNodesRef.current = revealNodes
  }, [revealNodes])

  useEffect(() => {
    visibleCountRef.current = visibleCount
  }, [visibleCount])

  useEffect(() => {
    selectedIdRef.current = selectedId
  }, [selectedId])

  useEffect(() => {
    let cancelled = false
    void loadGraphLayout().then((record) => {
      if (cancelled) {
        return
      }
      layoutPositionsRef.current = record.positions
      revealCompletedRef.current = record.revealCompleted
      setLayoutReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setDarkTheme(document.documentElement.classList.contains("dark"))
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })
    return () => observer.disconnect()
  }, [])

  const flushLayout = useCallback(() => {
    if (visibleCountRef.current > 0) {
      revealCompletedRef.current = true
    }
    void saveGraphLayout({
      revealCompleted: revealCompletedRef.current,
      positions: collectNodePositions(revealNodesRef.current),
    })
  }, [])

  const clearRevealTimers = useCallback(() => {
    for (const timerId of revealTimerIdsRef.current) {
      window.clearTimeout(timerId)
      window.clearInterval(timerId)
    }
    revealTimerIdsRef.current = []
  }, [])

  const visibleGraphData = useMemo(() => {
    const nodes = revealNodes.slice(0, visibleCount)
    const visibleIds = new Set(nodes.map((node) => node.id))
    const links = revealLinks.filter((link) => {
      const sourceId = linkEndpointId(link.source)
      const targetId = linkEndpointId(link.target)
      return visibleIds.has(sourceId) && visibleIds.has(targetId)
    })
    return { nodes, links }
  }, [revealNodes, revealLinks, visibleCount])

  const adjacency = useMemo(() => {
    const map = new Map<string, Set<string>>()
    const connect = (from: string, to: string) => {
      let neighbors = map.get(from)
      if (!neighbors) {
        neighbors = new Set<string>()
        map.set(from, neighbors)
      }
      neighbors.add(to)
    }
    for (const link of visibleGraphData.links) {
      const sourceId = linkEndpointId(link.source)
      const targetId = linkEndpointId(link.target)
      connect(sourceId, targetId)
      connect(targetId, sourceId)
    }
    return map
  }, [visibleGraphData.links])

  useEffect(() => {
    adjacencyRef.current = adjacency
  }, [adjacency])

  const colors = useMemo(() => readCanvasTheme(darkTheme), [darkTheme])

  useEffect(() => {
    const element = containerRef.current
    if (!element) {
      return
    }

    const updateSize = () => {
      setSize({
        width: element.clientWidth,
        height: element.clientHeight,
      })
    }

    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onPageHide = () => {
      flushLayout()
    }
    const onVisibilityChange = () => {
      if (document.hidden) {
        flushLayout()
      }
    }
    window.addEventListener("pagehide", onPageHide)
    document.addEventListener("visibilitychange", onVisibilityChange)
    return () => {
      window.removeEventListener("pagehide", onPageHide)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      flushLayout()
    }
  }, [flushLayout])

  useEffect(() => {
    if (replayNonce === 0) {
      return
    }
    void clearGraphLayout().then(() => {
      layoutPositionsRef.current = {}
      revealCompletedRef.current = false
      bootstrappedGenerationRef.current = null
      allowRevealReheatRef.current = true
      physicsConfiguredRef.current = false
      previousPhysicsRef.current = null
      setVisibleCount(0)
      setRevealNodes([])
      setRevealLinks([])
      setRevealGeneration((generation) => generation + 1)
    })
  }, [replayNonce])

  useEffect(() => {
    return () => {
      clearRevealTimers()
    }
  }, [clearRevealTimers])

  useEffect(() => {
    if (!layoutReady) {
      return
    }

    const totalNodes = data.nodes.length
    const isNewGeneration =
      bootstrappedGenerationRef.current !== revealGeneration

    const freshLinks = data.links.map((link) => ({
      source: linkEndpointId(link.source),
      target: linkEndpointId(link.target),
      kind: link.kind,
    }))

    const positionOf = (nodeId: string) =>
      layoutPositionsRef.current[nodeId] ?? seedPositions[nodeId]

    if (!isNewGeneration) {
      setRevealLinks(freshLinks)
      setRevealNodes((previousNodes) => {
        const previousById = new Map(
          previousNodes.map((node) => [node.id, node])
        )
        return data.nodes.map((node) => {
          const previous = previousById.get(node.id)
          if (!previous) {
            const seeded = positionOf(node.id)
            return seeded ? { ...node, x: seeded.x, y: seeded.y } : { ...node }
          }
          return {
            ...node,
            x: previous.x,
            y: previous.y,
            fx: previous.fx,
            fy: previous.fy,
          }
        })
      })
      setVisibleCount((current) => {
        if (revealCompletedRef.current || totalNodes > current) {
          return totalNodes
        }
        if (totalNodes === 0) {
          return 0
        }
        return Math.min(Math.max(current, 1), totalNodes)
      })
      return
    }

    bootstrappedGenerationRef.current = revealGeneration
    clearRevealTimers()

    const skipReveal = revealCompletedRef.current
    allowRevealReheatRef.current = !skipReveal

    const timeoutId = window.setTimeout(() => {
      if (revealGenerationRef.current !== revealGeneration) {
        return
      }

      const latestData = dataRef.current
      const latestSeeds = seedPositionsRef.current
      const latestTotal = latestData.nodes.length
      const latestLinks = latestData.links.map((link) => ({
        source: linkEndpointId(link.source),
        target: linkEndpointId(link.target),
        kind: link.kind,
      }))
      const latestPositionOf = (nodeId: string) =>
        layoutPositionsRef.current[nodeId] ?? latestSeeds[nodeId]
      const freshNodes = latestData.nodes.map((node) => {
        const cached = latestPositionOf(node.id)
        if (cached) {
          return {
            ...node,
            x: cached.x,
            y: cached.y,
            fx: skipReveal ? cached.x : undefined,
            fy: skipReveal ? cached.y : undefined,
          }
        }
        return { ...node }
      })

      revealNodesRef.current = freshNodes
      setRevealNodes(freshNodes)
      setRevealLinks(latestLinks)

      if (latestTotal === 0) {
        setVisibleCount(0)
        return
      }

      if (skipReveal) {
        setVisibleCount(latestTotal)
        return
      }

      setVisibleCount(1)
      let revealedElapsedMs = 0
      const durationMs = physicsRef.current.revealDurationSeconds * 1000
      const intervalId = window.setInterval(() => {
        if (revealGenerationRef.current !== revealGeneration) {
          return
        }
        if (document.hidden) {
          return
        }
        revealedElapsedMs += GRAPH_REVEAL_TICK_MS
        const liveTotal = Math.max(
          revealNodesRef.current.length,
          dataRef.current.nodes.length
        )
        const progress = Math.min(1, revealedElapsedMs / durationMs)
        if (progress >= 1) {
          setVisibleCount(liveTotal)
          revealCompletedRef.current = true
          allowRevealReheatRef.current = false
          window.clearInterval(intervalId)
          flushLayout()
          return
        }
        const revealed = Math.min(
          liveTotal,
          Math.max(1, Math.ceil(progress * liveTotal))
        )
        setVisibleCount((current) => Math.max(current, revealed))
      }, GRAPH_REVEAL_TICK_MS)
      revealTimerIdsRef.current.push(intervalId)
    }, 0)
    revealTimerIdsRef.current.push(timeoutId)
  }, [
    clearRevealTimers,
    data,
    flushLayout,
    revealGeneration,
    layoutReady,
    seedPositions,
  ])

  useEffect(() => {
    if (
      size.width === 0 ||
      size.height === 0 ||
      !layoutReady ||
      visibleGraphData.nodes.length === 0
    ) {
      return
    }

    let attempts = 0
    let timeoutId = 0
    const tryFit = () => {
      const nodes = revealNodesRef.current.slice(
        0,
        visibleGraphData.nodes.length
      )
      const positionedCount = nodes.filter(
        (node) => typeof node.x === "number" && typeof node.y === "number"
      ).length
      if (positionedCount < nodes.length && attempts < 12) {
        attempts += 1
        timeoutId = window.setTimeout(tryFit, 80)
        return
      }
      fitGraphToNodes(graphRef.current, nodes, size.width, size.height)
    }
    timeoutId = window.setTimeout(tryFit, 80)
    const settleId = window.setTimeout(() => {
      fitGraphToNodes(
        graphRef.current,
        revealNodesRef.current.slice(0, visibleGraphData.nodes.length),
        size.width,
        size.height
      )
    }, 480)
    return () => {
      window.clearTimeout(timeoutId)
      window.clearTimeout(settleId)
    }
  }, [
    layoutReady,
    revealGeneration,
    size.height,
    size.width,
    visibleGraphData.nodes.length,
    visibleGraphData.nodes,
  ])

  useEffect(() => {
    if (size.width === 0 || !layoutReady) {
      return
    }

    const frameId = requestAnimationFrame(() => {
      const graph = graphRef.current
      configurePhysicsForces(graph, physics)

      const previousPhysics = previousPhysicsRef.current
      previousPhysicsRef.current = physics

      if (!physicsConfiguredRef.current) {
        physicsConfiguredRef.current = true
        return
      }

      if (
        previousPhysics !== null &&
        didForceSettingsChange(previousPhysics, physics)
      ) {
        wakePhysics(graph, revealNodesRef.current)
      }
    })
    return () => cancelAnimationFrame(frameId)
  }, [physics, size.width, size.height, revealGeneration, layoutReady])

  useEffect(() => {
    if (visibleCount === 0 || !allowRevealReheatRef.current) {
      return
    }
    graphRef.current?.d3ReheatSimulation()
  }, [visibleCount])

  const linkColors = useMemo(
    () => ({
      base: parseColor(colors.link),
      highlight: parseColor(colors.highlight),
    }),
    [colors.link, colors.highlight]
  )

  const advanceHoverState = useCallback(() => {
    const now = performance.now()
    const last = lastFrameRef.current || now
    lastFrameRef.current = now
    const dt = Math.min(100, now - last)
    const hoveredId = hoveredIdRef.current
    const neighbors = hoverNeighborsRef.current

    const nodeInten = nodeIntenRef.current
    for (const node of visibleGraphData.nodes) {
      const nodeId = String(node.id ?? "")
      const target =
        hoveredId != null && nodeId !== hoveredId && !neighbors.has(nodeId)
          ? 1
          : 0
      advanceHoverTween(nodeInten, nodeId, target, dt, HOVER_SMOOTH_DURATION_MS)
    }

    const linkInten = linkIntenRef.current
    for (const link of visibleGraphData.links) {
      const sourceId = linkEndpointId(link.source)
      const targetId = linkEndpointId(link.target)
      const key = `${sourceId}|${targetId}`
      const connected =
        hoveredId != null && (sourceId === hoveredId || targetId === hoveredId)
      const target = hoveredId == null ? 0 : connected ? 1 : -1
      advanceHoverTween(linkInten, key, target, dt, HOVER_SMOOTH_DURATION_MS)
    }
  }, [visibleGraphData.nodes, visibleGraphData.links])

  const paintNodeCallback = useCallback(
    (
      node: NodeObject<ProjectGraphNode>,
      ctx: CanvasRenderingContext2D,
      globalScale: number
    ) => {
      const nodeId = String(node.id ?? "")
      const dimAmount = hoverTweenValue(nodeIntenRef.current, nodeId)
      const hover: NodeHoverPaint = {
        dim: dimAmount * HOVER_NODE_DIM_VEIL,
        backgroundColor: colors.background,
      }
      paintNode(
        node,
        ctx,
        globalScale,
        physics,
        hover,
        selectedIdRef.current === nodeId,
        colors.highlight
      )
    },
    [physics, colors.background, colors.highlight]
  )

  const paintLabelsOverlay = useCallback(
    (ctx: CanvasRenderingContext2D, globalScale: number) => {
      const hoveredId = hoveredIdRef.current
      const selected = selectedIdRef.current
      for (const node of visibleGraphData.nodes) {
        const nodeId = String(node.id ?? "")
        const isActive = hoveredId === nodeId || selected === nodeId
        const normallyVisible = shouldShowNodeLabel(
          node.type,
          globalScale,
          physics.labelZoomMultiplier
        )
        if (!isActive && !normallyVisible) {
          continue
        }
        const dimAmount = hoverTweenValue(nodeIntenRef.current, nodeId)
        const alpha = 1 - dimAmount * (1 - HOVER_LABEL_DIM_ALPHA)
        paintNodeLabel(
          node,
          ctx,
          globalScale,
          colors.text,
          physics,
          alpha,
          isActive
        )
      }
    },
    [visibleGraphData.nodes, colors.text, physics]
  )

  const paintPointerAreaCallback = useCallback(
    (
      node: NodeObject<ProjectGraphNode>,
      color: string,
      ctx: CanvasRenderingContext2D
    ) => {
      paintNodePointerArea(node, color, ctx, physics)
    },
    [physics]
  )

  const linkColorCallback = useCallback(
    (link: LinkObject<NodeObject<ProjectGraphNode>>) => {
      const key = `${resolveEndpointId(link.source)}|${resolveEndpointId(link.target)}`
      const intensity = hoverTweenValue(linkIntenRef.current, key)
      if (intensity === 0) {
        return colors.link
      }
      const base = linkColors.base
      if (intensity > 0) {
        const highlight = linkColors.highlight
        return rgbaString({
          r: lerp(base.r, highlight.r, intensity),
          g: lerp(base.g, highlight.g, intensity),
          b: lerp(base.b, highlight.b, intensity),
          a: lerp(base.a, HOVER_LINK_HIGHLIGHT_ALPHA, intensity),
        })
      }
      return rgbaString({
        r: base.r,
        g: base.g,
        b: base.b,
        a: lerp(base.a, HOVER_LINK_DIM_ALPHA, -intensity),
      })
    },
    [colors.link, linkColors]
  )

  const linkWidthCallback = useCallback(
    (link: LinkObject<NodeObject<ProjectGraphNode>>) => {
      const key = `${resolveEndpointId(link.source)}|${resolveEndpointId(link.target)}`
      const intensity = hoverTweenValue(linkIntenRef.current, key)
      const chainBoost = (link as ProjectGraphLink).kind === "chain" ? 0.6 : 0
      return (
        1 + chainBoost + Math.max(0, intensity) * (HOVER_LINK_MAX_WIDTH - 1)
      )
    },
    []
  )

  const handleNodeDrag = useCallback(
    (draggedNode: NodeObject<ProjectGraphNode>) => {
      suppressNextNodeClickRef.current = true
      const draggedId = draggedNode.id
      const nodes = revealNodesRef.current
      for (let index = 0; index < nodes.length; index++) {
        const node = nodes[index]
        if (node.id === draggedId) {
          continue
        }
        node.fx = undefined
        node.fy = undefined
      }
    },
    []
  )

  const handleNodeDragEnd = useCallback(() => {
    const nodes = revealNodesRef.current
    wakePhysics(graphRef.current, nodes)
    window.setTimeout(() => {
      suppressNextNodeClickRef.current = false
    }, 0)
  }, [])

  const handleNodeClick = useCallback(
    (node: NodeObject<ProjectGraphNode>) => {
      if (suppressNextNodeClickRef.current) {
        suppressNextNodeClickRef.current = false
        return
      }
      flushLayout()
      onNodeClick(node)
    },
    [flushLayout, onNodeClick]
  )

  const scheduleHoverClear = useCallback(() => {
    if (hoverClearTimerRef.current != null) {
      window.clearTimeout(hoverClearTimerRef.current)
    }
    hoverClearTimerRef.current = window.setTimeout(() => {
      hoverClearTimerRef.current = null
      hoveredIdRef.current = null
    }, HOVER_CLEAR_DELAY_MS)
  }, [])

  const handleNodeHover = useCallback(
    (node: NodeObject<ProjectGraphNode> | null) => {
      if (!node) {
        scheduleHoverClear()
        return
      }
      if (hoverClearTimerRef.current != null) {
        window.clearTimeout(hoverClearTimerRef.current)
        hoverClearTimerRef.current = null
      }
      const nodeId = String(node.id ?? "")
      const neighbors = new Set<string>(adjacencyRef.current.get(nodeId) ?? [])
      neighbors.add(nodeId)
      hoverNeighborsRef.current = neighbors
      hoveredIdRef.current = nodeId
    },
    [scheduleHoverClear]
  )

  const stepZoom = useCallback(() => {
    const graph = graphRef.current
    const target = zoomTargetKRef.current
    const anchor = zoomAnchorRef.current
    const rect = containerRef.current?.getBoundingClientRect()
    if (!graph || target == null || !anchor || !rect) {
      zoomAnimRef.current = 0
      return
    }
    const currentK = graph.zoom()
    const nextK = currentK + (target - currentK) * ZOOM_EASE
    const settled = Math.abs(target - nextK) <= target * 0.002
    const appliedK = settled ? target : nextK
    const graphUnderCursor = graph.screen2GraphCoords(
      anchor.screenX,
      anchor.screenY
    )
    graph.zoom(appliedK)
    const centerX =
      graphUnderCursor.x - (anchor.screenX - rect.width / 2) / appliedK
    const centerY =
      graphUnderCursor.y - (anchor.screenY - rect.height / 2) / appliedK
    graph.centerAt(centerX, centerY)
    if (settled) {
      zoomAnimRef.current = 0
      zoomTargetKRef.current = null
      return
    }
    zoomAnimRef.current = requestAnimationFrame(() => stepZoomRef.current())
  }, [])

  useEffect(() => {
    stepZoomRef.current = stepZoom
  }, [stepZoom])

  useEffect(() => {
    const container = containerRef.current
    if (!container) {
      return
    }
    const onWheel = (event: WheelEvent) => {
      const graph = graphRef.current
      if (!graph) {
        return
      }
      event.preventDefault()
      const rect = container.getBoundingClientRect()
      const cursorX = event.clientX - rect.left
      const cursorY = event.clientY - rect.top
      zoomAnchorRef.current = {
        screenX: cursorX,
        screenY: cursorY,
      }
      const lineFactor = event.deltaMode === 1 ? 16 : 1
      const scaleFactor = Math.exp(
        -event.deltaY * ZOOM_WHEEL_SENSITIVITY * lineFactor
      )
      const base = zoomTargetKRef.current ?? graph.zoom()
      zoomTargetKRef.current = clampZoom(base * scaleFactor)
      if (zoomAnimRef.current === 0) {
        zoomAnimRef.current = requestAnimationFrame(() => stepZoomRef.current())
      }
    }
    container.addEventListener("wheel", onWheel, { passive: false })
    return () => container.removeEventListener("wheel", onWheel)
  }, [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) {
      return
    }
    const setPanning = (active: boolean) => {
      container.classList.toggle("graph-page-canvas--panning", active)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) {
        return
      }
      setPanning(true)
    }
    const onPointerUp = () => setPanning(false)
    container.addEventListener("pointerdown", onPointerDown)
    window.addEventListener("pointerup", onPointerUp)
    window.addEventListener("pointercancel", onPointerUp)
    return () => {
      container.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("pointerup", onPointerUp)
      window.removeEventListener("pointercancel", onPointerUp)
      container.classList.remove("graph-page-canvas--panning")
    }
  }, [])

  useEffect(() => {
    return () => {
      if (zoomAnimRef.current !== 0) {
        cancelAnimationFrame(zoomAnimRef.current)
        zoomAnimRef.current = 0
      }
      if (hoverClearTimerRef.current != null) {
        window.clearTimeout(hoverClearTimerRef.current)
        hoverClearTimerRef.current = null
      }
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className="graph-page-canvas relative min-h-0 w-full flex-1"
    >
      {size.width > 0 && size.height > 0 && layoutReady ? (
        <ForceGraph2D<ProjectGraphNode, ProjectGraphLink>
          key={revealGeneration}
          ref={graphRef}
          width={size.width}
          height={size.height}
          graphData={visibleGraphData}
          backgroundColor={colors.background}
          nodeCanvasObjectMode={() => "replace"}
          nodeCanvasObject={paintNodeCallback}
          nodePointerAreaPaint={paintPointerAreaCallback}
          onRenderFramePre={advanceHoverState}
          onRenderFramePost={paintLabelsOverlay}
          enableNodeDrag={physics.enableNodeDrag}
          onNodeDrag={handleNodeDrag}
          onNodeDragEnd={handleNodeDragEnd}
          onNodeClick={handleNodeClick}
          onNodeHover={handleNodeHover}
          showPointerCursor
          linkColor={linkColorCallback}
          linkWidth={linkWidthCallback}
          d3AlphaDecay={physics.alphaDecay}
          d3VelocityDecay={physics.velocityDecay}
          cooldownTicks={Infinity}
          autoPauseRedraw={false}
          enableZoomInteraction={false}
          minZoom={ZOOM_MIN}
          maxZoom={ZOOM_MAX}
        />
      ) : null}
    </div>
  )
}
