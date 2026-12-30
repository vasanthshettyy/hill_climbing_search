import { memo, useRef } from 'react'
import type { GraphEdge, GraphNode, NeighborEvaluation, SolverStep, StepStatus } from '../types/graph'

export type EditorMode = 'move' | 'add' | 'connect' | 'start' | 'delete'

interface GraphCanvasProps {
  nodes: GraphNode[]
  edges: GraphEdge[]
  startNodeId: string
  mode: EditorMode
  isPlayback: boolean
  selectedNodeId: string | null
  connectSourceId: string | null
  activeStep: SolverStep | null
  traversedEdgeKeys: Set<string>
  traversedNodeIds: Set<string>
  finalStatus: StepStatus | null
  isFinalStep: boolean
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
    return { label: 'LOCAL TRAP', color: 'var(--danger)', bg: 'var(--bg-surface)' }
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
  neighborEval: NeighborEvaluation | null
  isDeleteMode: boolean
  onEdgeClick: (edgeId: string) => void
}

const EdgeItem = memo(function EdgeItem({
  edge,
  source,
  target,
  isTraversed,
  neighborEval,
  isDeleteMode,
  onEdgeClick,
}: EdgeItemProps) {
  let stroke = 'var(--border-hairline)'
  let strokeWidth = 2
  let dashArray: string | undefined

  if (isTraversed) {
    stroke = 'var(--accent)'
    strokeWidth = 3.5
  } else if (neighborEval) {
    strokeWidth = 2
    dashArray = '6 4'
    stroke = neighborEval.isBetter
      ? 'var(--positive)'
      : neighborEval.isEqual
        ? 'var(--accent)'
        : 'var(--text-muted)'
  }

  return (
    <g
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
        style={{ transition: 'stroke 150ms ease-out, stroke-width 150ms ease-out' }}
      />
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
  neighborEval: NeighborEvaluation | null
  finalBadge: { label: string; color: string; bg: string } | null
  isDeleteMode: boolean
  cursorClass: string
  onPointerDown: (event: React.PointerEvent<SVGGElement>, node: GraphNode) => void
}

const NodeItem = memo(function NodeItem({
  node,
  isStart,
  isSelected,
  isConnectSource,
  isCurrent,
  isTraversed,
  neighborEval,
  finalBadge,
  isDeleteMode,
  cursorClass,
  onPointerDown,
}: NodeItemProps) {
  let circleFill = 'var(--bg-surface)'
  let circleStroke = 'var(--border-hairline)'
  let strokeWidth = 1.75

  if (finalBadge) {
    circleStroke = finalBadge.color
    strokeWidth = 2.5
    circleFill = 'var(--bg-subtle)'
  } else if (isCurrent) {
    circleStroke = 'var(--accent)'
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

  const badgeWidth = finalBadge ? Math.max(finalBadge.label.length * 6.8 + 14, 72) : 0

  return (
    <g
      transform={`translate(${node.x}, ${node.y})`}
      className={cursorClass}
      onPointerDown={(event) => onPointerDown(event, node)}
    >
      <circle r={36} fill="transparent" />

      {isCurrent && (
        <circle
          r={34}
          fill="var(--accent-soft)"
          stroke={finalBadge ? finalBadge.color : 'var(--accent)'}
          strokeWidth={1.75}
        />
      )}

      {!isCurrent && evalStroke && (
        <circle
          r={33}
          fill="none"
          stroke={evalStroke}
          strokeWidth={2}
          strokeDasharray="5 4"
        />
      )}

      {!isCurrent && !evalStroke && isConnectSource && (
        <circle
          r={33}
          fill="var(--accent-soft)"
          stroke="var(--accent)"
          strokeWidth={1.75}
          strokeDasharray="4 3"
        />
      )}

      {!isCurrent && !evalStroke && !isConnectSource && isSelected && (
        <circle
          r={32}
          fill="var(--accent-soft)"
          stroke="var(--accent)"
          strokeWidth={1.25}
        />
      )}

      <circle
        r={26}
        fill={circleFill}
        stroke={circleStroke}
        strokeWidth={strokeWidth}
        style={{ transition: 'fill 150ms ease-out, stroke 150ms ease-out' }}
      />

      <text
        y={-6}
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--text-muted)"
        style={{
          fontSize: '11px',
          fontWeight: 600,
          fontFamily: 'var(--font-sans)',
          userSelect: 'none',
          pointerEvents: 'none',
        }}
      >
        {node.label}
      </text>

      <text
        y={10}
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--text-primary)"
        style={{
          fontSize: '14px',
          fontWeight: 600,
          fontFamily: 'var(--font-mono)',
          userSelect: 'none',
          pointerEvents: 'none',
        }}
      >
        {node.value}
      </text>

      {isStart && (
        <g transform="translate(0, 38)" style={{ pointerEvents: 'none' }}>
          <rect
            x={-22}
            y={-8}
            width={44}
            height={16}
            rx={4}
            fill="var(--bg-surface)"
            stroke="var(--accent)"
            strokeWidth={1}
          />
          <text
            y={0.5}
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--accent)"
            style={{
              fontSize: '9px',
              fontWeight: 600,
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
        <g transform="translate(0, -45)" style={{ pointerEvents: 'none' }}>
          <rect
            x={-badgeWidth / 2}
            y={-9.5}
            width={badgeWidth}
            height={19}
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
              fontSize: '9.5px',
              fontWeight: 600,
              letterSpacing: '0.06em',
              fontFamily: 'var(--font-mono)',
              userSelect: 'none',
            }}
          >
            {finalBadge.label}
          </text>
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
  traversedEdgeKeys,
  traversedNodeIds,
  finalStatus,
  isFinalStep,
  onMoveNode,
  onNodeClick,
  onEdgeClick,
  onCanvasAdd,
}: GraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const dragRef = useRef<{
    pointerId: number
    nodeId: string
    startX: number
    startY: number
    offsetX: number
    offsetY: number
    moved: boolean
  } | null>(null)

  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const evalByNodeId = new Map<string, NeighborEvaluation>()
  if (activeStep) {
    for (const evaluation of activeStep.evaluatedNeighbors) {
      evalByNodeId.set(evaluation.nodeId, evaluation)
    }
  }

  const finalBadge =
    isPlayback && isFinalStep && finalStatus ? badgeMeta(finalStatus) : null

  const cursorClass = isPlayback
    ? 'cursor-default'
    : mode === 'move'
      ? 'cursor-grab active:cursor-grabbing'
      : mode === 'delete'
        ? 'cursor-pointer'
        : 'cursor-pointer'

  const handleNodePointerDown = (
    event: React.PointerEvent<SVGGElement>,
    node: GraphNode,
  ) => {
    event.stopPropagation()
    if (isPlayback) return

    if (mode !== 'move') {
      onNodeClick(node.id)
      return
    }

    const svg = svgRef.current
    if (!svg) return
    const pt = clientToSvgPoint(svg, event.clientX, event.clientY)
    svg.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      nodeId: node.id,
      startX: pt.x,
      startY: pt.y,
      offsetX: node.x - pt.x,
      offsetY: node.y - pt.y,
      moved: false,
    }
  }

  const handleSvgPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current
    const svg = svgRef.current
    if (!drag || !svg || drag.pointerId !== event.pointerId) return

    const pt = clientToSvgPoint(svg, event.clientX, event.clientY)
    const dist = Math.hypot(pt.x - drag.startX, pt.y - drag.startY)
    if (!drag.moved && dist > 4) {
      drag.moved = true
    }
    if (drag.moved) {
      onMoveNode(
        drag.nodeId,
        clamp(Math.round(pt.x + drag.offsetX), 40, 960),
        clamp(Math.round(pt.y + drag.offsetY), 40, 560),
      )
    }
  }

  const handleSvgPointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current
    const svg = svgRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    if (svg && svg.hasPointerCapture(event.pointerId)) {
      svg.releasePointerCapture(event.pointerId)
    }
    dragRef.current = null

    if (!drag.moved) {
      onNodeClick(drag.nodeId)
    }
  }

  const handleSvgPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (isPlayback) return
    if (mode !== 'add') return
    const target = event.target as Element
    if (target.getAttribute('data-canvas-bg') !== 'true') return

    const svg = svgRef.current
    if (!svg) return
    const pt = clientToSvgPoint(svg, event.clientX, event.clientY)
    onCanvasAdd(clamp(Math.round(pt.x), 40, 960), clamp(Math.round(pt.y), 40, 560))
  }

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1000 600"
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={handleSvgPointerDown}
      onPointerMove={handleSvgPointerMove}
      onPointerUp={handleSvgPointerUp}
      onPointerCancel={handleSvgPointerUp}
      className={`h-full w-full touch-none select-none ${
        !isPlayback && mode === 'add' ? 'cursor-crosshair' : ''
      }`}
    >
      <rect x={0} y={0} width={1000} height={600} fill="transparent" data-canvas-bg="true" />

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

          return (
            <EdgeItem
              key={edge.id}
              edge={edge}
              source={source}
              target={target}
              isTraversed={traversedEdgeKeys.has(edgeKey(edge.source, edge.target))}
              neighborEval={neighborEval}
              isDeleteMode={!isPlayback && mode === 'delete'}
              onEdgeClick={onEdgeClick}
            />
          )
        })}
      </g>

      <g>
        {nodes.map((node) => {
          const isCurrent = activeStep !== null && activeStep.currentNodeId === node.id
          return (
            <NodeItem
              key={node.id}
              node={node}
              isStart={node.id === startNodeId}
              isSelected={!isPlayback && selectedNodeId === node.id}
              isConnectSource={!isPlayback && mode === 'connect' && connectSourceId === node.id}
              isCurrent={isCurrent}
              isTraversed={traversedNodeIds.has(node.id)}
              neighborEval={activeStep && !isCurrent ? evalByNodeId.get(node.id) ?? null : null}
              finalBadge={isCurrent ? finalBadge : null}
              isDeleteMode={!isPlayback && mode === 'delete'}
              cursorClass={cursorClass}
              onPointerDown={handleNodePointerDown}
            />
          )
        })}
      </g>
    </svg>
  )
}
