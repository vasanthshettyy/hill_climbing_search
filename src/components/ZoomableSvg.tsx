import { useRef, useState } from 'react'

interface ZoomableSvgProps {
  baseWidth: number
  baseHeight: number
  ariaLabel: string
  children: React.ReactNode
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function ZoomableSvg({ baseWidth, baseHeight, ariaLabel, children }: ZoomableSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchRef = useRef<{
    initialDist: number
    initialZoom: number
    initialPan: { x: number; y: number }
    midClientX: number
    midClientY: number
  } | null>(null)
  const panDragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    offsetX: number
    offsetY: number
  } | null>(null)

  const vw = baseWidth / zoom
  const vh = baseHeight / zoom

  const applyZoom = (nextZoom: number) => {
    const clamped = clamp(Number(nextZoom.toFixed(2)), 0.8, 3)
    const oldW = baseWidth / zoom
    const oldH = baseHeight / zoom
    const newW = baseWidth / clamped
    const newH = baseHeight / clamped
    setPan({
      x: pan.x + (oldW - newW) / 2,
      y: pan.y + (oldH - newH) / 2,
    })
    setZoom(clamped)
  }

  const handleReset = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  const beginPinchIfReady = (svg: SVGSVGElement) => {
    if (pointersRef.current.size !== 2) return
    const pts = Array.from(pointersRef.current.values())
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
    if (dist < 4) return
    panDragRef.current = null
    svg.setPointerCapture(pointersRef.current.keys().next().value!)
    pinchRef.current = {
      initialDist: dist,
      initialZoom: zoom,
      initialPan: { ...pan },
      midClientX: (pts[0].x + pts[1].x) / 2,
      midClientY: (pts[0].y + pts[1].y) / 2,
    }
  }

  const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const svg = svgRef.current
    if (!svg) return
    if (pointersRef.current.size === 2) {
      beginPinchIfReady(svg)
      return
    }
    const target = event.target as Element
    if (target.getAttribute('data-zoom-bg') !== 'true') return
    svg.setPointerCapture(event.pointerId)
    panDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: pan.x,
      offsetY: pan.y,
    }
  }

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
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
      const nextZoom = clamp(Number((pinch.initialZoom * (dist / pinch.initialDist)).toFixed(2)), 0.8, 3)
      const rect = svg.getBoundingClientRect()
      const rx = (pinch.midClientX - rect.left) / Math.max(rect.width, 1)
      const ry = (pinch.midClientY - rect.top) / Math.max(rect.height, 1)
      const initW = baseWidth / pinch.initialZoom
      const initH = baseHeight / pinch.initialZoom
      const nextW = baseWidth / nextZoom
      const nextH = baseHeight / nextZoom
      const midX = (pts[0].x + pts[1].x) / 2
      const midY = (pts[0].y + pts[1].y) / 2
      const shiftX = ((midX - pinch.midClientX) / Math.max(rect.width, 1)) * nextW
      const shiftY = ((midY - pinch.midClientY) / Math.max(rect.height, 1)) * nextH
      setZoom(nextZoom)
      setPan({
        x: clamp(pinch.initialPan.x + rx * (initW - nextW) - shiftX, -baseWidth * 0.3, baseWidth - nextW + baseWidth * 0.3),
        y: clamp(pinch.initialPan.y + ry * (initH - nextH) - shiftY, -baseHeight * 0.3, baseHeight - nextH + baseHeight * 0.3),
      })
      return
    }

    const drag = panDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const rect = svg.getBoundingClientRect()
    const dx = ((event.clientX - drag.startX) / Math.max(rect.width, 1)) * vw
    const dy = ((event.clientY - drag.startY) / Math.max(rect.height, 1)) * vh
    setPan({
      x: clamp(drag.offsetX - dx, -baseWidth * 0.3, baseWidth - vw + baseWidth * 0.3),
      y: clamp(drag.offsetY - dy, -baseHeight * 0.3, baseHeight - vh + baseHeight * 0.3),
    })
  }

  const handlePointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(event.pointerId)
    if (pointersRef.current.size < 2) {
      pinchRef.current = null
    }
    const drag = panDragRef.current
    if (drag && drag.pointerId === event.pointerId) {
      if (svgRef.current?.hasPointerCapture(event.pointerId)) {
        svgRef.current.releasePointerCapture(event.pointerId)
      }
      panDragRef.current = null
    }
  }

  return (
    <div className="relative h-full w-full">
      <svg
        ref={svgRef}
        viewBox={`${pan.x} ${pan.y} ${vw} ${vh}`}
        preserveAspectRatio="xMidYMid meet"
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={(event) => {
          event.preventDefault()
          applyZoom(zoom * (event.deltaY < 0 ? 1.12 : 0.9))
        }}
        className="h-full w-full touch-none cursor-grab select-none active:cursor-grabbing"
      >
        <rect
          x={-baseWidth}
          y={-baseHeight}
          width={baseWidth * 3}
          height={baseHeight * 3}
          fill="transparent"
          data-zoom-bg="true"
        />
        {children}
      </svg>

      <div className="pointer-events-auto absolute right-2 bottom-2 z-10 inline-flex items-center gap-0.5 rounded-md border border-hairline bg-surface/95 p-0.5">
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => applyZoom(zoom * 0.85)}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded bg-canvas font-mono text-sm font-semibold text-primary hover:bg-subtle"
        >
          −
        </button>
        <button
          type="button"
          aria-label="Reset zoom"
          onClick={handleReset}
          className="h-7 cursor-pointer rounded bg-canvas px-1.5 font-mono text-[11px] font-medium text-muted hover:bg-subtle hover:text-primary"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => applyZoom(zoom * 1.18)}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded bg-canvas font-mono text-sm font-semibold text-primary hover:bg-subtle"
        >
          +
        </button>
      </div>
    </div>
  )
}

