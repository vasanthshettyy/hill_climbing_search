import type { ElevationScenario } from '../data/scenarios'

interface ElevationStageProps {
  scenario: ElevationScenario
  currentIndex: number
  visitedIndices: Set<number>
  traversedPairs: Set<string>
  revealTerrain: boolean
  isTrapped: boolean
  isSolved: boolean
  onMoveTo: (index: number) => void
}

function pairKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`
}

function indexOrFallback(values: number[], index: number, fallback: number): number {
  return index >= 0 && index < values.length ? values[index] : fallback
}

export function ElevationStage({
  scenario,
  currentIndex,
  visitedIndices,
  traversedPairs,
  revealTerrain,
  isTrapped,
  isSolved,
  onMoveTo,
}: ElevationStageProps) {
  const { heights } = scenario
  const count = heights.length
  const maxHeight = Math.max(...heights)
  const minHeight = Math.min(...heights)
  const span = Math.max(maxHeight - minHeight, 1)

  const padX = 72
  const innerW = 1000 - padX * 2
  const topY = 82
  const bottomY = 324
  const baselineY = 342

  const points = heights.map((height, index) => ({
    index,
    height,
    x: padX + (innerW * index) / Math.max(count - 1, 1),
    y: bottomY - ((height - minHeight) / span) * (bottomY - topY),
  }))

  const isRevealed = (index: number) =>
    revealTerrain || visitedIndices.has(index) || Math.abs(index - currentIndex) <= 1

  const contourLevels = [0.25, 0.5, 0.75, 1]

  return (
    <svg
      viewBox="0 0 1000 400"
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full touch-none select-none"
      aria-label={`${scenario.title} elevation profile`}
    >
      {contourLevels.map((ratio) => {
        const y = bottomY - ratio * (bottomY - topY)
        return (
          <line
            key={ratio}
            x1={padX - 24}
            y1={y}
            x2={1000 - padX + 24}
            y2={y}
            stroke="var(--border-hairline)"
            strokeOpacity={0.5}
            strokeWidth={1}
            strokeDasharray="4 6"
          />
        )
      })}

      <line
        x1={padX - 28}
        y1={baselineY}
        x2={1000 - padX + 28}
        y2={baselineY}
        stroke="var(--border-hairline)"
        strokeWidth={1}
      />

      {points.slice(0, -1).map((point, index) => {
        const next = points[index + 1]
        const bothRevealed = isRevealed(index) && isRevealed(index + 1)
        const traversed = traversedPairs.has(pairKey(index, index + 1))

        if (!bothRevealed) {
          return (
            <line
              key={`seg-${index}`}
              x1={point.x}
              y1={baselineY - 46}
              x2={next.x}
              y2={baselineY - 46}
              stroke="var(--border-hairline)"
              strokeOpacity={0.4}
              strokeWidth={1.5}
              strokeDasharray="4 6"
            />
          )
        }

        return (
          <g key={`seg-${index}`}>
            <polygon
              points={`${point.x},${baselineY} ${point.x},${point.y} ${next.x},${next.y} ${next.x},${baselineY}`}
              fill={traversed ? 'var(--accent-soft)' : 'var(--bg-subtle)'}
              fillOpacity={traversed ? 0.9 : 0.45}
            />
            <line
              x1={point.x}
              y1={point.y}
              x2={next.x}
              y2={next.y}
              stroke={traversed ? 'var(--accent)' : 'var(--border-hairline)'}
              strokeWidth={traversed ? 3.5 : 2}
              strokeLinecap="round"
            />
          </g>
        )
      })}

      {points.map((point) => {
        const revealed = isRevealed(point.index)
        const isCurrent = point.index === currentIndex
        const isNeighbor = Math.abs(point.index - currentIndex) === 1
        const isVisited = visitedIndices.has(point.index)
        const drawY = revealed ? point.y : baselineY - 46
        const canClick = isNeighbor && !isSolved

        const currentHeight = heights[currentIndex]
        const isHigher = point.height > currentHeight
        const neighborRingColor = isHigher
          ? 'var(--positive)'
          : point.height === currentHeight
            ? 'var(--accent)'
            : 'var(--danger)'

        const isAtLocalPeak =
          isCurrent &&
          heights[point.index] >= (indexOrFallback(heights, point.index - 1, -Infinity)) &&
          heights[point.index] >= (indexOrFallback(heights, point.index + 1, -Infinity))

        const statusBadge =
          isCurrent && isSolved && revealTerrain
            ? { label: 'GLOBAL PEAK', color: 'var(--positive)' }
            : isCurrent && isTrapped && revealTerrain
              ? { label: 'LOCAL TRAP', color: 'var(--danger)' }
              : isCurrent && (isSolved || isTrapped) && !revealTerrain
                ? { label: 'PEAK? UNKNOWN', color: 'var(--accent)' }
                : isCurrent && !isAtLocalPeak
                  ? { label: 'YOU ARE HERE', color: 'var(--accent)' }
                  : null

        const circleStroke = statusBadge
          ? statusBadge.color
          : isCurrent
            ? 'var(--accent)'
            : isVisited
              ? 'var(--accent)'
              : revealed
                ? 'var(--border-hairline)'
                : 'var(--border-hairline)'

        return (
          <g
            key={point.index}
            transform={`translate(${point.x}, ${drawY})`}
            role={canClick ? 'button' : undefined}
            tabIndex={canClick ? 0 : -1}
            aria-label={
              revealed
                ? `Station S${point.index}, elevation ${point.height} meters${isCurrent ? ', current position' : canClick ? ', press to move here' : ''}`
                : `Station S${point.index}, hidden by fog`
            }
            style={{
              opacity: revealTerrain && !isCurrent && !isNeighbor && !isVisited ? 0.5 : 1,
              transition: 'opacity 200ms ease-out',
            }}
            className={canClick ? 'cursor-pointer' : 'cursor-default'}
            onClick={() => {
              if (canClick) onMoveTo(point.index)
            }}
            onKeyDown={(event) => {
              if (canClick && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault()
                onMoveTo(point.index)
              }
            }}
          >
            <circle r={36} fill="transparent" />

            {canClick && (
              <g transform="translate(0, -40)" style={{ pointerEvents: 'none' }}>
                <rect
                  x={-12}
                  y={-9}
                  width={24}
                  height={18}
                  rx={4}
                  fill="var(--bg-surface)"
                  stroke={neighborRingColor}
                  strokeWidth={1.25}
                />
                <text
                  y={0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={neighborRingColor}
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    fontFamily: 'var(--font-mono)',
                    userSelect: 'none',
                  }}
                >
                  {isHigher ? '↑' : point.height === currentHeight ? '=' : '↓'}
                </text>
              </g>
            )}

            {isCurrent && (
              <circle
                r={31}
                fill="var(--accent-soft)"
                stroke={statusBadge ? statusBadge.color : 'var(--accent)'}
                strokeWidth={2}
              />
            )}

            {canClick && (
              <circle
                r={29}
                fill="none"
                stroke={neighborRingColor}
                strokeWidth={2}
                strokeDasharray="5 4"
              />
            )}

            <circle
              r={20}
              fill={isCurrent ? 'var(--bg-subtle)' : 'var(--bg-surface)'}
              stroke={circleStroke}
              strokeWidth={isCurrent ? 2.5 : revealed ? 1.75 : 1.25}
              strokeDasharray={revealed ? undefined : '4 3'}
            />

            <text
              y={1}
              textAnchor="middle"
              dominantBaseline="central"
              fill={revealed ? 'var(--text-primary)' : 'var(--text-muted)'}
              style={{
                fontSize: '13px',
                fontWeight: 600,
                fontFamily: 'var(--font-mono)',
                userSelect: 'none',
                pointerEvents: 'none',
              }}
            >
              {revealed ? point.height : '?'}
            </text>

            <text
              y={baselineY - drawY + 24}
              textAnchor="middle"
              dominantBaseline="central"
              fill={isCurrent ? 'var(--accent)' : 'var(--text-muted)'}
              style={{
                fontSize: '11px',
                fontWeight: isCurrent ? 600 : 500,
                fontFamily: 'var(--font-mono)',
                userSelect: 'none',
                pointerEvents: 'none',
              }}
            >
              S{point.index}
            </text>

            {statusBadge && (
              <g transform="translate(0, -45)" style={{ pointerEvents: 'none' }}>
                <rect
                  x={-54}
                  y={-10}
                  width={108}
                  height={20}
                  rx={4}
                  fill="var(--bg-surface)"
                  stroke={statusBadge.color}
                  strokeWidth={1.25}
                />
                <text
                  y={0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={statusBadge.color}
                  style={{
                    fontSize: '9px',
                    fontWeight: 600,
                    letterSpacing: '0.06em',
                    fontFamily: 'var(--font-mono)',
                    userSelect: 'none',
                  }}
                >
                  {statusBadge.label}
                </text>
              </g>
            )}
          </g>
        )
      })}
    </svg>
  )
}
