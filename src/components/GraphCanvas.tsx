import { memo, useRef } from 'react'
import type { GraphEdge, GraphNode, NeighborEvaluation, SolverStep, StepStatus } from '../types/graph'

export type EditorMode = 'move' | 'add' | 'connect' | 'start' | 'delete'
export type StepPhase = 'scan' | 'decide' | 'move'

interface GraphCanvasProps {
  nodes: GraphNode[]
  edges: GraphEdge[]
  startNodeId: string
  mode: EditorMode
  isPlayback: boolean
  selectedNodeId: string | null
  connectSourceId: string | null
  activeStep: SolverStep | null
  stepPhase: StepPhase
  moveDurationMs?: number
  scanDurationMs?: number
  traversedEdgeKeys: Set<string>
  traversedNodeIds: Set<string>
  finalStatus: StepStatus | null
  isFinalStep: boolean
  zoom: number
  pan: { x: number; y: number }
  onViewChange: (zoom: number, pan: { x: number; y: number }) => void
  onMoveStart?: () => void
  onMoveNode: (nodeId: string, x: number, y: number) => void
  onNodeClick: (nodeId: string) => void
  onEdgeClick: (edgeId: string) => void
  onCanvasAdd: (x: number, y: number) => void
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function edgeKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`
}

function clientToSvgPoint(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const ctm = svg.getScreenCTM()
  if (!ctm) {
    const rect = svg.getBoundingClientRect()
    return {
      x: ((clientX - rect.left) / Math.max(rect.width, 1)) * 1000,
      y: ((clientY - rect.top) / Math.max(rect.height, 1)) * 600,
    }
  }
  const point = svg.createSVGPoint()
  point.x = clientX
  point.y = clientY
  const transformed = point.matrixTransform(ctm.inverse())
  return { x: transformed.x, y: transformed.y }
}

function badgeMeta(status: StepStatus): { label: string; color: string; bg: string } | null {
  if (status === 'global_optimum') {
    return { label: 'GLOBAL PEAK', color: 'var(--positive)', bg: 'var(--bg-surface)' }
  }
  if (status === 'local_optimum') {
    return { label: 'STUCK: LOCAL MAX', color: 'var(--danger)', bg: 'var(--bg-surface)' }
  }
  if (status === 'plateau') {
    return { label: 'PLATEAU', color: 'var(--accent)', bg: 'var(--bg-surface)' }
  }
  if (status === 'step_limit') {
    return { label: 'STEP LIMIT', color: 'var(--danger)', bg: 'var(--bg-surface)' }
  }
  return null
}

interface EdgeItemProps {
  edge: GraphEdge
  source: GraphNode
  target: GraphNode
  isTraversed: boolean
  isMovingHere: boolean
  neighborEval: NeighborEvaluation | null
  isBestEdge: boolean
  scanKey: string | null
  stepPhase: StepPhase
  scanOrder: number
  scanDurationMs: number
  isDimmed: boolean
  isDeleteMode: boolean
  onEdgeClick: (edgeId: string) => void
}

const EdgeItem = memo(function EdgeItem({
  edge,
  source,
  target,
  isTraversed,
  isMovingHere,
  neighborEval,
  isBestEdge,
  scanKey,
  stepPhase,
  scanOrder,
  scanDurationMs,
  isDimmed,
  isDeleteMode,
  onEdgeClick,
}: EdgeItemProps) {
  let stroke = 'var(--border-hairline)'
  let strokeWidth = 2
  let dashArray: string | undefined
  let edgeOpacity = isDimmed ? 0.28 : 1
  const showBestEmphasis = neighborEval && isBestEdge && (stepPhase === 'decide' || stepPhase === 'move')

  if (isTraversed) {
    stroke = 'var(--accent)'
    strokeWidth = 3.5
  } else if (neighborEval) {
    if (showBestEmphasis) {
      stroke = 'var(--positive)'
      strokeWidth = 3.25
      dashArray = undefined
    } else {
      strokeWidth = 2
      dashArray = '6 4'
      stroke = neighborEval.isBetter
        ? 'var(--positive)'
        : neighborEval.isEqual
          ? 'var(--accent)'
          : 'var(--text-muted)'
      if (stepPhase === 'decide' || stepPhase === 'move') {
        edgeOpacity = 0.52
      }
    }
  }

  return (
    <g
      style={{ opacity: edgeOpacity, transition: 'opacity 220ms ease-out' }}
      className={isDeleteMode ? 'cursor-pointer' : undefined}
      onPointerDown={(event) => {
        if (!isDeleteMode) return
        event.stopPropagation()
        onEdgeClick(edge.id)
      }}
    >
      <line
        x1={source.x}
        y1={source.y}
        x2={target.x}
        y2={target.y}
        stroke="transparent"
        strokeWidth={18}
        strokeLinecap="round"
      />
      <line
        x1={source.x}
        y1={source.y}
        x2={target.x}
        y2={target.y}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={dashArray}
        strokeLinecap="round"
        style={{ transition: 'stroke 180ms ease-out, opacity 200ms ease-out' }}
      />
      {neighborEval && scanKey && (
        <line
          key={`scan-${scanKey}`}
          x1={source.x}
          y1={source.y}
          x2={target.x}
          y2={target.y}
          pathLength={1}
          stroke={showBestEmphasis ? 'var(--positive)' : stroke}
          strokeWidth={showBestEmphasis ? 3.5 : 2.75}
          strokeLinecap="round"
          className="hc-edge-scan"
          style={{
            animationDelay: `${Math.min(scanOrder * Math.round(scanDurationMs * 0.16), Math.round(scanDurationMs * 0.6))}ms`,
            pointerEvents: 'none',
          }}
        />
      )}
      {isMovingHere && scanKey && (
        <line
          key={`move-${scanKey}`}
          x1={source.x}
          y1={source.y}
          x2={target.x}
          y2={target.y}
          pathLength={1}
          stroke="var(--accent)"
          strokeWidth={4}
          strokeLinecap="round"
          className="hc-edge-draw"
          style={{ pointerEvents: 'none' }}
        />
      )}
    </g>
  )
})

interface NodeItemProps {
  node: GraphNode
  isStart: boolean
  isSelected: boolean
  isConnectSource: boolean
  isCurrent: boolean
  isTraversed: boolean
  isBestNext: boolean
  isDimmed: boolean
  pulseKey: number | null
  stepPhase: StepPhase
  currentValue: number | null
  neighborEval: NeighborEvaluation | null
  finalBadge: { label: string; color: string; bg: string } | null
  isDeleteMode: boolean
  cursorClass: string
  onPointerDown: (event: React.PointerEvent<SVGGElement>, node: GraphNode) => void
  onKeyboardActivate: (nodeId: string) => void
}

const NodeItem = memo(function NodeItem({
  node,
  isStart,
  isSelected,
  isConnectSource,
  isCurrent,
  isTraversed,
  isBestNext,
  isDimmed,
  pulseKey,
  stepPhase,
  currentValue,
  neighborEval,
  finalBadge,
  isDeleteMode,
  cursorClass,
  onPointerDown,
  onKeyboardActivate,
}: NodeItemProps) {
  let circleFill = 'var(--bg-surface)'
  let circleStroke = 'var(--border-hairline)'
  let strokeWidth = 1.75
  const showBest = isBestNext && (stepPhase === 'decide' || stepPhase === 'move')

  if (finalBadge) {
    circleStroke = finalBadge.color
    strokeWidth = 2.5
    circleFill = 'var(--bg-subtle)'
  } else if (isCurrent) {
    circleStroke = 'var(--accent)'
    strokeWidth = 2.5
    circleFill = 'var(--bg-subtle)'
  } else if (showBest) {
    circleStroke = 'var(--positive)'
    strokeWidth = 2.5
    circleFill = 'var(--bg-subtle)'
  } else if (isConnectSource) {
    circleStroke = 'var(--accent)'
    strokeWidth = 2.5
  } else if (isSelected) {
    circleStroke = 'var(--accent)'
    strokeWidth = 2.25
    circleFill = 'var(--bg-subtle)'
  } else if (isTraversed) {
    circleStroke = 'var(--accent)'
    strokeWidth = 2
  } else if (isDeleteMode) {
    circleStroke = 'var(--border-hairline)'
  }

  let evalStroke: string | null = null
  if (neighborEval) {
    evalStroke = neighborEval.isBetter
      ? 'var(--positive)'
      : neighborEval.isEqual
        ? 'var(--accent)'
        : 'var(--text-muted)'
  }

  const badgeWidth = finalBadge ? Math.max(finalBadge.label.length * 6.8 + 16, 76) : 0
  const evalDelta = neighborEval && currentValue !== null ? neighborEval.value - currentValue : null
  const deltaText =
    evalDelta === null ? '' : evalDelta > 0 ? `+${evalDelta}` : `${evalDelta}`
  const neighborTag = neighborEval
    ? showBest
      ? { label: evalDelta !== null ? `BEST ${deltaText}` : 'BEST', color: 'var(--positive)' }
      : neighborEval.isBetter
        ? { label: evalDelta !== null ? `↑ ${deltaText}` : '↑', color: 'var(--positive)' }
        : neighborEval.isEqual
          ? { label: evalDelta !== null ? `= ${deltaText}` : '=', color: 'var(--accent)' }
          : { label: evalDelta !== null ? `↓ ${deltaText}` : '↓', color: 'var(--text-muted)' }
    : null
  const neighborTagWidth = neighborTag ? Math.max(neighborTag.label.length * 6.8 + 14, 34) : 0

  return (
    <g
      transform={`translate(${node.x}, ${node.y})`}
      role="button"
      tabIndex={0}
      aria-label={`Node ${node.label}, value ${node.value}${isStart ? ', start node' : ''}${isCurrent ? ', current node' : ''}`}
      style={{ opacity: isDimmed ? 0.28 : 1, transition: 'opacity 220ms ease-out' }}
      className={cursorClass}
      onPointerDown={(event) => onPointerDown(event, node)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onKeyboardActivate(node.id)
        }
      }}
    >
      <circle r={42} fill="transparent" />

      {isCurrent && pulseKey !== null && (
        <circle
          key={`pulse-${pulseKey}`}
          r={34}
          fill="none"
          stroke={finalBadge ? finalBadge.color : 'var(--accent)'}
          strokeWidth={2.5}
          className="hc-ring-pulse"
          style={{ pointerEvents: 'none' }}
        />
      )}

      {isCurrent && (
        <circle
          key={`cur-halo-${pulseKey ?? 'idle'}`}
          r={40}
          fill="var(--accent-soft)"
          stroke={finalBadge ? finalBadge.color : 'var(--accent)'}
          strokeWidth={2}
          className={pulseKey !== null ? 'hc-land-pop' : undefined}
        />
      )}

      {!isCurrent && showBest && pulseKey !== null && (
        <circle
          key={`win-${pulseKey}`}
          r={35}
          fill="none"
          stroke="var(--positive)"
          strokeWidth={2.5}
          className="hc-winner-pulse"
          style={{ pointerEvents: 'none' }}
        />
      )}

      {!isCurrent && evalStroke && (
        <circle
          r={39}
          fill="none"
          stroke={evalStroke}
          strokeWidth={showBest ? 2.75 : 2.25}
          strokeDasharray={showBest ? undefined : '5 4'}
          style={{ transition: 'stroke 180ms ease-out' }}
        />
      )}

      {!isCurrent && !evalStroke && isConnectSource && (
        <circle
          r={39}
          fill="var(--accent-soft)"
          stroke="var(--accent)"
          strokeWidth={2}
          strokeDasharray="4 3"
        />
      )}

      {!isCurrent && !evalStroke && !isConnectSource && isSelected && (
        <circle
          r={38}
          fill="var(--accent-soft)"
          stroke="var(--accent)"
          strokeWidth={1.5}
        />
      )}

      <circle
        r={32}
        fill={circleFill}
        stroke={circleStroke}
        strokeWidth={strokeWidth}
        style={{ transition: 'fill 150ms ease-out, stroke 150ms ease-out' }}
      />

      <text
        y={-8}
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--text-muted)"
        style={{
          fontSize: '13px',
          fontWeight: 600,
          fontFamily: 'var(--font-sans)',
          userSelect: 'none',
          pointerEvents: 'none',
        }}
      >
        {node.label}
      </text>

      <text
        y={11}
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--text-primary)"
        style={{
          fontSize: '18px',
          fontWeight: 700,
          fontFamily: 'var(--font-mono)',
          userSelect: 'none',
          pointerEvents: 'none',
        }}
      >
        {node.value}
      </text>

      {isStart && (
        <g transform="translate(0, 44)" style={{ pointerEvents: 'none' }}>
          <rect
            x={-26}
            y={-9}
            width={52}
            height={18}
            rx={4}
            fill="var(--bg-surface)"
            stroke="var(--accent)"
            strokeWidth={1.25}
          />
          <text
            y={0.5}
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--accent)"
            style={{
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              fontFamily: 'var(--font-mono)',
              userSelect: 'none',
            }}
          >
            START
          </text>
        </g>
      )}

      {finalBadge && (
        <g
          key={`final-${finalBadge.label}`}
          transform="translate(0, -51)"
          style={{ pointerEvents: 'none' }}
        >
          <g className="hc-badge-pop">
            <rect
              x={-badgeWidth / 2}
              y={-10}
              width={badgeWidth}
              height={20}
              rx={4}
              fill={finalBadge.bg}
              stroke={finalBadge.color}
              strokeWidth={1.25}
            />
            <text
              y={0.5}
              textAnchor="middle"
              dominantBaseline="central"
              fill={finalBadge.color}
              style={{
                fontSize: '10px',
                fontWeight: 600,
                letterSpacing: '0.06em',
                fontFamily: 'var(--font-mono)',
                userSelect: 'none',
              }}
            >
              {finalBadge.label}
            </text>
          </g>
        </g>
      )}

      {!finalBadge && neighborTag && (
        <g
          key={`tag-${node.id}-${neighborTag.label}-${pulseKey ?? 'idle'}`}
          transform="translate(0, -48)"
          style={{ pointerEvents: 'none' }}
        >
          <g className="hc-badge-pop">
            <rect
              x={-neighborTagWidth / 2}
              y={-9.5}
              width={neighborTagWidth}
              height={19}
              rx={4}
              fill="var(--bg-surface)"
              stroke={neighborTag.color}
              strokeWidth={showBest ? 1.75 : 1.25}
            />
            <text
              y={0.5}
              textAnchor="middle"
              dominantBaseline="central"
              fill={neighborTag.color}
              style={{
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.04em',
                fontFamily: 'var(--font-mono)',
                userSelect: 'none',
              }}
            >
              {neighborTag.label}
            </text>
          </g>
        </g>
      )}
    </g>
  )
})

export function GraphCanvas({
  nodes,
  edges,
  startNodeId,
  mode,
  isPlayback,
  selectedNodeId,
  connectSourceId,
  activeStep,
  stepPhase,
  moveDurationMs = 420,
  scanDurationMs = 340,
  traversedEdgeKeys,
  traversedNodeIds,
  finalStatus,
  isFinalStep,
  zoom,
  pan,
  onViewChange,
  onMoveStart,
  onMoveNode,
  onNodeClick,
  onEdgeClick,
  onCanvasAdd,
}: GraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchRef = useRef<{
    initialDist: number
    initialZoom: number
    initialPan: { x: number; y: number }
    midClientX: number
    midClientY: number
  } | null>(null)
  const dragRef = useRef<{
    pointerId: number
    kind: 'node' | 'pan'
    nodeId?: string
    startX: number
    startY: number
    offsetX: number
    offsetY: number
    moved: boolean
  } | null>(null)
  const lastBgTapRef = useRef<{ time: number; x: number; y: number } | null>(null)
  const lastAddedAtRef = useRef<number>(0)

  const addNodeAtClientPoint = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const now = Date.now()
    if (now - lastAddedAtRef.current < 250) return
    lastAddedAtRef.current = now
    const pt = clientToSvgPoint(svg, clientX, clientY)
    onCanvasAdd(clamp(Math.round(pt.x), 40, 960), clamp(Math.round(pt.y), 40, 560))
  }

  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const evalByNodeId = new Map<string, NeighborEvaluation>()
  const evalOrderByNodeId = new Map<string, number>()
  if (activeStep) {
    activeStep.evaluatedNeighbors.forEach((evaluation, index) => {
      evalByNodeId.set(evaluation.nodeId, evaluation)
      evalOrderByNodeId.set(evaluation.nodeId, index)
    })
  }

  const finalBadge =
    isPlayback && isFinalStep && finalStatus && (stepPhase === 'decide' || stepPhase === 'move')
      ? badgeMeta(finalStatus)
      : null

  const climberTargetNode =
    isPlayback && activeStep
      ? stepPhase === 'move' && activeStep.nextNodeId
        ? nodeById.get(activeStep.nextNodeId) ?? nodeById.get(activeStep.currentNodeId) ?? null
        : nodeById.get(activeStep.currentNodeId) ?? null
      : null

  const cursorClass = isPlayback
    ? 'cursor-default'
    : mode === 'move'
      ? 'cursor-grab active:cursor-grabbing'
      : mode === 'delete'
        ? 'cursor-pointer'
        : 'cursor-pointer'

  const beginPinchIfReady = (svg: SVGSVGElement) => {
    if (pointersRef.current.size !== 2) return
    const pts = Array.from(pointersRef.current.values())
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
    if (dist < 4) return
    dragRef.current = null
    svg.setPointerCapture(pointersRef.current.keys().next().value!)
    pinchRef.current = {
      initialDist: dist,
      initialZoom: zoom,
      initialPan: { ...pan },
      midClientX: (pts[0].x + pts[1].x) / 2,
      midClientY: (pts[0].y + pts[1].y) / 2,
    }
  }

  const handleNodePointerDown = (
    event: React.PointerEvent<SVGGElement>,
    node: GraphNode,
  ) => {
    event.stopPropagation()
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const svg = svgRef.current
    if (svg && pointersRef.current.size === 2) {
      beginPinchIfReady(svg)
      return
    }

    if (isPlayback) return

    if (mode !== 'move') {
      onNodeClick(node.id)
      return
    }

    if (!svg) return
    const pt = clientToSvgPoint(svg, event.clientX, event.clientY)
    svg.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      kind: 'node',
      nodeId: node.id,
      startX: pt.x,
      startY: pt.y,
      offsetX: node.x - pt.x,
      offsetY: node.y - pt.y,
      moved: false,
    }
  }

  const handleSvgPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    }

    const svg = svgRef.current
    if (!svg) return

    if (pinchRef.current && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values())
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
      if (dist < 4) return
      const pinch = pinchRef.current
      const nextZoom = clamp(Number((pinch.initialZoom * (dist / pinch.initialDist)).toFixed(2)), 0.75, 2.5)
      const rect = svg.getBoundingClientRect()
      const rx = (pinch.midClientX - rect.left) / Math.max(rect.width, 1)
      const ry = (pinch.midClientY - rect.top) / Math.max(rect.height, 1)
      const initW = 1000 / pinch.initialZoom
      const initH = 600 / pinch.initialZoom
      const nextW = 1000 / nextZoom
      const nextH = 600 / nextZoom
      const midX = (pts[0].x + pts[1].x) / 2
      const midY = (pts[0].y + pts[1].y) / 2
      const panShiftX = ((midX - pinch.midClientX) / Math.max(rect.width, 1)) * nextW
      const panShiftY = ((midY - pinch.midClientY) / Math.max(rect.height, 1)) * nextH
      const nextPan = {
        x: clamp(pinch.initialPan.x + rx * (initW - nextW) - panShiftX, -200, 1000 - nextW + 200),
        y: clamp(pinch.initialPan.y + ry * (initH - nextH) - panShiftY, -120, 600 - nextH + 120),
      }
      onViewChange(nextZoom, nextPan)
      return
    }

    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    if (drag.kind === 'pan') {
      const moveDist = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY)
      if (!drag.moved && moveDist > 6) {
        drag.moved = true
      }
      if (!drag.moved) return
      const rect = svg.getBoundingClientRect()
      const vw = 1000 / zoom
      const vh = 600 / zoom
      const dx = ((event.clientX - drag.startX) / Math.max(rect.width, 1)) * vw
      const dy = ((event.clientY - drag.startY) / Math.max(rect.height, 1)) * vh
      onViewChange(zoom, {
        x: clamp(drag.offsetX - dx, -200, 1000 - vw + 200),
        y: clamp(drag.offsetY - dy, -120, 600 - vh + 120),
      })
      return
    }

    const pt = clientToSvgPoint(svg, event.clientX, event.clientY)
    const dist = Math.hypot(pt.x - drag.startX, pt.y - drag.startY)
    if (!drag.moved && dist > 4) {
      drag.moved = true
      onMoveStart?.()
    }
    if (drag.moved && drag.nodeId) {
      onMoveNode(
        drag.nodeId,
        clamp(Math.round(pt.x + drag.offsetX), 40, 960),
        clamp(Math.round(pt.y + drag.offsetY), 40, 560),
      )
    }
  }

  const handleSvgPointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(event.pointerId)
    if (pointersRef.current.size < 2) {
      pinchRef.current = null
    }

    const drag = dragRef.current
    const svg = svgRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    if (svg && svg.hasPointerCapture(event.pointerId)) {
      svg.releasePointerCapture(event.pointerId)
    }
    dragRef.current = null

    if (drag.kind === 'node' && !drag.moved && drag.nodeId) {
      onNodeClick(drag.nodeId)
      return
    }

    if (drag.kind === 'pan' && !drag.moved && !isPlayback && svg) {
      const now = Date.now()
      const last = lastBgTapRef.current
      if (
        last &&
        now - last.time <= 320 &&
        Math.hypot(event.clientX - last.x, event.clientY - last.y) <= 28
      ) {
        lastBgTapRef.current = null
        addNodeAtClientPoint(svg, event.clientX, event.clientY)
      } else {
        lastBgTapRef.current = { time: now, x: event.clientX, y: event.clientY }
      }
    } else if (drag.kind === 'pan' && drag.moved) {
      lastBgTapRef.current = null
    }
  }

  const handleSvgPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const svg = svgRef.current
    if (!svg) return

    if (pointersRef.current.size === 2) {
      beginPinchIfReady(svg)
      return
    }

    const target = event.target as Element
    if (target.getAttribute('data-canvas-bg') !== 'true') return

    if (!isPlayback && mode === 'add') {
      addNodeAtClientPoint(svg, event.clientX, event.clientY)
      return
    }

    svg.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      kind: 'pan',
      startX: event.clientX,
      startY: event.clientY,
      offsetX: pan.x,
      offsetY: pan.y,
      moved: false,
    }
  }

  const applyZoom = (nextZoom: number) => {
    const clamped = clamp(Number(nextZoom.toFixed(2)), 0.75, 2.5)
    const oldW = 1000 / zoom
    const oldH = 600 / zoom
    const newW = 1000 / clamped
    const newH = 600 / clamped
    onViewChange(clamped, {
      x: pan.x + (oldW - newW) / 2,
      y: pan.y + (oldH - newH) / 2,
    })
  }

  const vw = 1000 / zoom
  const vh = 600 / zoom

  return (
    <svg
      ref={svgRef}
      viewBox={`${pan.x} ${pan.y} ${vw} ${vh}`}
      preserveAspectRatio="xMidYMid meet"
      style={
        {
          '--hc-move-ms': `${moveDurationMs}ms`,
          '--hc-scan-ms': `${scanDurationMs}ms`,
        } as React.CSSProperties
      }
      onPointerDown={handleSvgPointerDown}
      onPointerMove={handleSvgPointerMove}
      onPointerUp={handleSvgPointerUp}
      onPointerCancel={handleSvgPointerUp}
      onWheel={(event) => {
        event.preventDefault()
        applyZoom(zoom * (event.deltaY < 0 ? 1.12 : 0.9))
      }}
      className={`h-full w-full touch-none select-none ${
        !isPlayback && mode === 'add' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
      }`}
    >
      <rect
        x={-500}
        y={-500}
        width={2000}
        height={1600}
        fill="transparent"
        data-canvas-bg="true"
        onDoubleClick={(event) => {
          if (isPlayback || mode === 'add') return
          const svg = svgRef.current
          if (!svg) return
          addNodeAtClientPoint(svg, event.clientX, event.clientY)
        }}
      />

      <g>
        {edges.map((edge) => {
          const source = nodeById.get(edge.source)
          const target = nodeById.get(edge.target)
          if (!source || !target) return null

          const isCurrentToNeighbor =
            activeStep !== null &&
            ((edge.source === activeStep.currentNodeId && evalByNodeId.has(edge.target)) ||
              (edge.target === activeStep.currentNodeId && evalByNodeId.has(edge.source)))

          const neighborEval = isCurrentToNeighbor
            ? edge.source === activeStep!.currentNodeId
              ? evalByNodeId.get(edge.target) ?? null
              : evalByNodeId.get(edge.source) ?? null
            : null

          const otherNodeId = neighborEval
            ? edge.source === activeStep!.currentNodeId
              ? edge.target
              : edge.source
            : null
          const isBestEdge =
            activeStep !== null && otherNodeId !== null && activeStep.nextNodeId === otherNodeId
          const isMovingHere = isBestEdge && stepPhase === 'move'
          const scanKey =
            activeStep && isCurrentToNeighbor ? `${activeStep.stepIndex}-${edge.id}` : null
          const scanOrder = otherNodeId ? evalOrderByNodeId.get(otherNodeId) ?? 0 : 0

          const isTraversed = traversedEdgeKeys.has(edgeKey(edge.source, edge.target))
          const isDimmed = isPlayback && activeStep !== null && !isTraversed && !isCurrentToNeighbor

          return (
            <EdgeItem
              key={edge.id}
              edge={edge}
              source={edge.source === activeStep?.currentNodeId ? source : target}
              target={edge.source === activeStep?.currentNodeId ? target : source}
              isTraversed={isTraversed}
              isMovingHere={isMovingHere}
              neighborEval={neighborEval}
              isBestEdge={isBestEdge}
              scanKey={scanKey}
              stepPhase={stepPhase}
              scanOrder={scanOrder}
              scanDurationMs={scanDurationMs}
              isDimmed={isDimmed}
              isDeleteMode={!isPlayback && mode === 'delete'}
              onEdgeClick={onEdgeClick}
            />
          )
        })}
      </g>

      <g>
        {nodes.map((node) => {
          const isCurrent = activeStep !== null && activeStep.currentNodeId === node.id
          const isTraversed = traversedNodeIds.has(node.id)
          const evalItem = activeStep && !isCurrent ? evalByNodeId.get(node.id) ?? null : null
          const isBestNext = activeStep !== null && activeStep.nextNodeId === node.id
          const isDimmed = isPlayback && activeStep !== null && !isCurrent && !isTraversed && evalItem === null
          return (
            <NodeItem
              key={node.id}
              node={node}
              isStart={node.id === startNodeId}
              isSelected={!isPlayback && selectedNodeId === node.id}
              isConnectSource={!isPlayback && mode === 'connect' && connectSourceId === node.id}
              isCurrent={isCurrent}
              isTraversed={isTraversed}
              isBestNext={isBestNext}
              isDimmed={isDimmed}
              pulseKey={
                isCurrent && activeStep
                  ? activeStep.stepIndex
                  : isBestNext && activeStep
                    ? activeStep.stepIndex
                    : null
              }
              stepPhase={stepPhase}
              currentValue={activeStep ? nodeById.get(activeStep.currentNodeId)?.value ?? null : null}
              neighborEval={evalItem}
              finalBadge={isCurrent ? finalBadge : null}
              isDeleteMode={!isPlayback && mode === 'delete'}
              cursorClass={cursorClass}
              onPointerDown={handleNodePointerDown}
              onKeyboardActivate={(nodeId) => {
                if (!isPlayback) onNodeClick(nodeId)
              }}
            />
          )
        })}
      </g>

      {climberTargetNode && (
        <g
          aria-hidden="true"
          className="hc-climber"
          style={{
            transform: `translate(${climberTargetNode.x}px, ${climberTargetNode.y}px)`,
            pointerEvents: 'none',
          }}
        >
          <circle
            r={41}
            fill="none"
            stroke="var(--accent)"
            strokeOpacity={0.3}
            strokeWidth={5}
          />
          <circle
            r={37}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={3}
          />
          <circle
            cx={0}
            cy={-37}
            r={5.5}
            fill="var(--accent)"
            stroke="var(--bg-surface)"
            strokeWidth={2}
          />
        </g>
      )}
    </svg>
  )
}
