import { useMemo, useState } from 'react'
import {
  LEARN_SCENARIOS,
  type ElevationScenario,
  type GraphScenario,
  type ScenarioId,
} from '../data/scenarios'
import type { GraphNode } from '../types/graph'
import { ElevationStage } from './ElevationStage'
import { ZoomableSvg } from './ZoomableSvg'

function edgeKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`
}

function pairKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`
}

function formatElevationDecision(
  scenario: ElevationScenario,
  index: number,
  action: string,
): string {
  const height = scenario.heights[index]
  const neighbors: string[] = []
  if (index > 0) neighbors.push(`S${index - 1} (${scenario.heights[index - 1]}m)`)
  if (index < scenario.heights.length - 1) {
    neighbors.push(`S${index + 1} (${scenario.heights[index + 1]}m)`)
  }
  return `At S${index} (${height}m) | Visible neighbors: ${neighbors.join(', ')} | ${action}`
}

function formatGraphDecision(
  node: GraphNode,
  neighbors: GraphNode[],
  action: string,
): string {
  const list = neighbors.map((item) => `${item.label} (${item.value})`).join(', ')
  return `At ${node.label} (${node.value}) | Neighbors: ${list} | ${action}`
}

function buildAdjacency(scenario: GraphScenario): Map<string, GraphNode[]> {
  const byId = new Map(scenario.nodes.map((node) => [node.id, node]))
  const sets = new Map<string, Set<string>>()
  for (const node of scenario.nodes) sets.set(node.id, new Set())
  for (const edge of scenario.edges) {
    sets.get(edge.source)?.add(edge.target)
    sets.get(edge.target)?.add(edge.source)
  }
  const map = new Map<string, GraphNode[]>()
  for (const [id, ids] of sets) {
    map.set(
      id,
      Array.from(ids)
        .map((neighborId) => byId.get(neighborId)!)
        .sort((a, b) => a.label.localeCompare(b.label)),
    )
  }
  return map
}

export function LearnView() {
  const [selectedId, setSelectedId] = useState<ScenarioId>('foggy-peak')
  const [completedIds, setCompletedIds] = useState<Set<ScenarioId>>(() => new Set())

  const s1 = LEARN_SCENARIOS[0] as ElevationScenario
  const s2 = LEARN_SCENARIOS[1] as ElevationScenario
  const s3 = LEARN_SCENARIOS[2] as GraphScenario

  const [elevState, setElevState] = useState<{
    index: number
    visited: Set<number>
    pairs: Set<string>
    moves: number
    reveal: boolean
    decision: string
  }>({
    index: s1.startIndex,
    visited: new Set([s1.startIndex]),
    pairs: new Set(),
    moves: 0,
    reveal: false,
    decision: formatElevationDecision(s1, s1.startIndex, 'Start here. Tap the taller neighbor.'),
  })

  const [restartCursor, setRestartCursor] = useState(0)
  const [warning, setWarning] = useState<string | null>(null)

  const [graphState, setGraphState] = useState<{
    currentId: string
    visited: Set<string>
    edges: Set<string>
    moves: number
    sidewaysUsed: number
    allowSideways: boolean
    decision: string
  }>(() => {
    const adj = buildAdjacency(s3)
    const startNode = s3.nodes.find((n) => n.id === s3.startNodeId)!
    return {
      currentId: s3.startNodeId,
      visited: new Set([s3.startNodeId]),
      edges: new Set(),
      moves: 0,
      sidewaysUsed: 0,
      allowSideways: false,
      decision: formatGraphDecision(
        startNode,
        adj.get(s3.startNodeId) ?? [],
        'Start at A (5). Tap a higher neighbor.',
      ),
    }
  })

  const activeScenario =
    LEARN_SCENARIOS.find((item) => item.id === selectedId) ?? LEARN_SCENARIOS[0]

  const s3Adjacency = useMemo(() => buildAdjacency(s3), [s3])
  const s3ById = useMemo(() => new Map(s3.nodes.map((node) => [node.id, node])), [s3])

  const markCompleted = (id: ScenarioId) => {
    setCompletedIds((current) => {
      if (current.has(id)) return current
      const next = new Set(current)
      next.add(id)
      return next
    })
  }

  const resetElevation = (
    scenario: ElevationScenario,
    startIndex = scenario.startIndex,
    note?: string,
    keepReveal = false,
  ) => {
    setElevState({
      index: startIndex,
      visited: new Set([startIndex]),
      pairs: new Set(),
      moves: 0,
      reveal: keepReveal,
      decision: formatElevationDecision(
        scenario,
        startIndex,
        note ?? `Start at S${startIndex} (${scenario.heights[startIndex]}m). Tap the taller neighbor.`,
      ),
    })
  }

  const resetGraph = (allowSideways = false) => {
    const startNode = s3ById.get(s3.startNodeId)!
    setGraphState({
      currentId: s3.startNodeId,
      visited: new Set([s3.startNodeId]),
      edges: new Set(),
      moves: 0,
      sidewaysUsed: 0,
      allowSideways,
      decision: formatGraphDecision(
        startNode,
        s3Adjacency.get(s3.startNodeId) ?? [],
        'Start at A (5). Tap a higher neighbor.',
      ),
    })
  }

  const handleSelectScenario = (id: ScenarioId) => {
    setSelectedId(id)
    setWarning(null)
    if (id === 'foggy-peak') resetElevation(s1)
    else if (id === 'false-summit') resetElevation(s2)
    else resetGraph(false)
  }

  const isElevationPeak = (scenario: ElevationScenario, index: number): boolean => {
    const current = scenario.heights[index]
    const leftHigher = index > 0 && scenario.heights[index - 1] > current
    const rightHigher = index < scenario.heights.length - 1 && scenario.heights[index + 1] > current
    return !leftHigher && !rightHigher
  }

  const activeElevation = activeScenario.kind === 'elevation' ? activeScenario : null
  const isAtElevGlobalPeak =
    activeElevation !== null && elevState.index === activeElevation.globalPeakIndex
  const isAtAnyElevPeak =
    activeElevation !== null && isElevationPeak(activeElevation, elevState.index)
  const isElevTrapped = isAtAnyElevPeak && !isAtElevGlobalPeak
  const isElevVerified = isAtElevGlobalPeak && elevState.reveal

  const handleElevationMove = (targetIndex: number) => {
    if (!activeElevation || isElevVerified) return
    if (Math.abs(targetIndex - elevState.index) !== 1) return

    const prevHeight = activeElevation.heights[elevState.index]
    const nextHeight = activeElevation.heights[targetIndex]

    if (nextHeight < prevHeight) {
      const msg = `Blocked: S${targetIndex} (${nextHeight}m) is lower than S${elevState.index} (${prevHeight}m). Hill Climbing never backtracks or moves to lower-scoring nodes.`
      setWarning(msg)
      setElevState((prev) => ({
        ...prev,
        decision: formatElevationDecision(activeElevation, prev.index, msg),
      }))
      return
    }

    setWarning(null)
    const nextVisited = new Set(elevState.visited)
    nextVisited.add(targetIndex)
    const nextPairs = new Set(elevState.pairs)
    nextPairs.add(pairKey(elevState.index, targetIndex))
    const hitPeak = isElevationPeak(activeElevation, targetIndex)
    const isGlobal = targetIndex === activeElevation.globalPeakIndex

    const action = hitPeak
      ? elevState.reveal
        ? isGlobal
          ? `Confirmed global peak at S${targetIndex} (${nextHeight}m).`
          : `Trapped at S${targetIndex} (${nextHeight}m). Algorithm returns ${nextHeight}m as its goal.`
        : `Stopped at S${targetIndex} (${nextHeight}m) and treats it as the goal. Reveal Graph to check if a taller peak exists.`
      : `Climbed to S${targetIndex} (${nextHeight}m).`

    setElevState({
      ...elevState,
      index: targetIndex,
      visited: nextVisited,
      pairs: nextPairs,
      moves: elevState.moves + 1,
      decision: formatElevationDecision(activeElevation, targetIndex, action),
    })

    if (isGlobal && elevState.reveal) {
      markCompleted(activeElevation.id)
    }
  }

  const handleToggleReveal = () => {
    if (!activeElevation) return
    setWarning(null)
    const nextReveal = !elevState.reveal
    const hitPeak = isElevationPeak(activeElevation, elevState.index)
    const isGlobal = elevState.index === activeElevation.globalPeakIndex

    let action = nextReveal
      ? 'Full terrain revealed. Compare your spot against the whole map.'
      : 'Fog restored. You can only see immediate neighbors again.'

    if (nextReveal && hitPeak) {
      action = isGlobal
        ? `Global peak confirmed at S${elevState.index} (${activeElevation.heights[elevState.index]}m).`
        : `Local trap revealed! S${activeElevation.globalPeakIndex} (${activeElevation.heights[activeElevation.globalPeakIndex]}m) is taller.`
    }

    setElevState((prev) => ({
      ...prev,
      reveal: nextReveal,
      decision: formatElevationDecision(activeElevation, prev.index, action),
    }))

    if (nextReveal && isGlobal) {
      markCompleted(activeElevation.id)
    }
  }

  const handleElevationBotStep = () => {
    if (!activeElevation || isElevVerified) return
    const currentHeight = activeElevation.heights[elevState.index]
    const candidates: number[] = []
    if (elevState.index > 0) candidates.push(elevState.index - 1)
    if (elevState.index < activeElevation.heights.length - 1) {
      candidates.push(elevState.index + 1)
    }
    const best = candidates
      .filter((idx) => activeElevation.heights[idx] > currentHeight)
      .sort((a, b) => activeElevation.heights[b] - activeElevation.heights[a])[0]

    if (best === undefined) {
      setElevState((current) => ({
        ...current,
        decision: formatElevationDecision(
          activeElevation,
          current.index,
          current.reveal
            ? isAtElevGlobalPeak
              ? 'Bot stops: global peak already confirmed.'
              : 'Bot is trapped: no higher neighbor. Try Random Restart.'
            : 'Bot stops: no higher neighbor visible. Reveal Graph to verify.',
        ),
      }))
      return
    }
    handleElevationMove(best)
  }

  const handleRandomRestart = () => {
    if (activeScenario.id !== 'false-summit') return
    setWarning(null)
    const pool = activeScenario.restartIndices ?? [activeScenario.startIndex]
    const nextStart = pool[restartCursor % pool.length]
    setRestartCursor((c) => c + 1)
    resetElevation(
      activeScenario,
      nextStart,
      `Random restart landed at S${nextStart} (${activeScenario.heights[nextStart]}m). Climb again.`,
      elevState.reveal,
    )
  }

  const isGraphSolved = graphState.currentId === s3.globalPeakNodeId
  const graphNeighbors = s3Adjacency.get(graphState.currentId) ?? []
  const graphCurrentNode = s3ById.get(graphState.currentId)!
  const graphHasBetter = graphNeighbors.some((n) => n.value > graphCurrentNode.value)
  const graphHasEqual = graphNeighbors.some((n) => n.value === graphCurrentNode.value)
  const isGraphStalled =
    !isGraphSolved &&
    !graphHasBetter &&
    graphHasEqual &&
    (!graphState.allowSideways || graphState.sidewaysUsed >= s3.maxSidewaysSteps)

  const handleGraphMove = (targetId: string) => {
    if (isGraphSolved) return
    if (!graphNeighbors.some((item) => item.id === targetId)) return

    const target = s3ById.get(targetId)!
    const current = graphCurrentNode

    if (target.value < current.value) {
      const msg = `Blocked: ${target.label} (${target.value}) is lower than ${current.label} (${current.value}). Hill Climbing never backtracks or moves to lower-scoring nodes.`
      setWarning(msg)
      setGraphState((prev) => ({
        ...prev,
        decision: formatGraphDecision(current, graphNeighbors, msg),
      }))
      return
    }

    if (target.value === current.value) {
      if (!graphState.allowSideways) {
        const msg = `Blocked: ${target.label} (${target.value}) ties ${current.value}. Enable Allow Sideways to cross.`
        setWarning(msg)
        setGraphState((prev) => ({
          ...prev,
          decision: formatGraphDecision(current, graphNeighbors, msg),
        }))
        return
      }
      if (graphState.sidewaysUsed >= s3.maxSidewaysSteps) {
        const msg = `Sideways limit reached (${s3.maxSidewaysSteps}/${s3.maxSidewaysSteps}).`
        setWarning(msg)
        setGraphState((prev) => ({
          ...prev,
          decision: formatGraphDecision(current, graphNeighbors, msg),
        }))
        return
      }
    }

    setWarning(null)

    const nextVisited = new Set(graphState.visited)
    nextVisited.add(targetId)
    const nextEdges = new Set(graphState.edges)
    nextEdges.add(edgeKey(current.id, targetId))
    const nextSideways = target.value === current.value ? graphState.sidewaysUsed + 1 : 0
    const nextNeighbors = s3Adjacency.get(targetId) ?? []

    const action =
      targetId === s3.globalPeakNodeId
        ? `Reached ${target.label} (${target.value})! Sideways escape worked.`
        : target.value === current.value
          ? `Sideways move to ${target.label} (${target.value}) [${nextSideways}/${s3.maxSidewaysSteps}].`
          : target.value > current.value
            ? `Climbed to ${target.label} (${target.value}).`
            : `Stepped down to ${target.label} (${target.value}).`

    setGraphState({
      ...graphState,
      currentId: targetId,
      visited: nextVisited,
      edges: nextEdges,
      moves: graphState.moves + 1,
      sidewaysUsed: nextSideways,
      decision: formatGraphDecision(target, nextNeighbors, action),
    })

    if (targetId === s3.globalPeakNodeId) {
      markCompleted('flat-ridge')
    }
  }

  const handleGraphBotStep = () => {
    if (isGraphSolved) return
    const bestBetter = graphNeighbors
      .filter((n) => n.value > graphCurrentNode.value)
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))[0]

    if (bestBetter) {
      handleGraphMove(bestBetter.id)
      return
    }

    if (graphState.allowSideways && graphState.sidewaysUsed < s3.maxSidewaysSteps) {
      const equalUnvisited = graphNeighbors.find(
        (n) => n.value === graphCurrentNode.value && !graphState.visited.has(n.id),
      )
      if (equalUnvisited) {
        handleGraphMove(equalUnvisited.id)
        return
      }
    }

    setGraphState((prev) => ({
      ...prev,
      decision: formatGraphDecision(
        graphCurrentNode,
        graphNeighbors,
        graphHasEqual
          ? 'Bot stopped on plateau. Enable Allow Sideways to continue.'
          : 'Bot stopped at local optimum.',
      ),
    }))
  }

  const handleToggleSideways = (enabled: boolean) => {
    setGraphState((prev) => ({
      ...prev,
      allowSideways: enabled,
      decision: formatGraphDecision(
        graphCurrentNode,
        graphNeighbors,
        enabled
          ? `Sideways moves enabled (max ${s3.maxSidewaysSteps}). Tap an equal neighbor.`
          : 'Strict uphill only. Equal moves blocked.',
      ),
    }))
  }

  const coachStep = useMemo(() => {
    if (warning) {
      return {
        label: 'MOVE BLOCKED',
        tone: 'text-danger',
        text: warning,
      }
    }

    if (activeElevation) {
      if (isElevVerified) {
        return {
          label: 'CONFIRMED',
          tone: 'text-positive',
          text: activeElevation.takeaway,
        }
      }
      if (isAtAnyElevPeak && !elevState.reveal) {
        return {
          label: 'ALGORITHM RETURNS THIS PEAK',
          tone: 'text-accent',
          text: `Stopped at S${elevState.index} (${activeElevation.heights[elevState.index]}m). Because no neighbor is higher, the algorithm treats this peak as its goal and returns ${activeElevation.heights[elevState.index]}m. That is its drawback—click Reveal Graph to see if it missed a taller peak.`,
        }
      }
      if (isElevTrapped && elevState.reveal) {
        return {
          label: 'LOCAL TRAP REVEALED',
          tone: 'text-danger',
          text: `${activeElevation.trapExplanation} Click Random Restart to start on a different slope.`,
        }
      }
      if (elevState.moves === 0) {
        return {
          label: 'STEP 1 · START',
          tone: 'text-accent',
          text: `You are at S${elevState.index} (${activeElevation.heights[elevState.index]}m). Compare only the dashed neighbors beside you and tap the taller one (or click Next Step →).`,
        }
      }
      return {
        label: 'CLIMBING',
        tone: 'text-primary',
        text: activeElevation.howItDecides,
      }
    }

    if (isGraphSolved) {
      return {
        label: 'SOLVED',
        tone: 'text-positive',
        text: s3.takeaway,
      }
    }
    if (isGraphStalled) {
      return {
        label: 'PLATEAU STALL',
        tone: 'text-accent',
        text: s3.trapExplanation,
      }
    }
    if (graphState.allowSideways && !graphHasBetter && graphHasEqual) {
      return {
        label: 'CROSSING RIDGE',
        tone: 'text-accent',
        text: `Sideways moves are ON (${graphState.sidewaysUsed}/${s3.maxSidewaysSteps} used). Tap the equal-value node (12) to keep walking across the ridge.`,
      }
    }
    return {
      label: 'STEP 1 · CLIMB',
      tone: 'text-accent',
      text: graphState.moves === 0
        ? 'You start at A (5). Tap B (12) or E (8) to move uphill using local comparisons.'
        : s3.howItDecides,
    }
  }, [
    activeElevation,
    elevState.index,
    elevState.moves,
    elevState.reveal,
    graphHasBetter,
    graphHasEqual,
    graphState.allowSideways,
    graphState.moves,
    graphState.sidewaysUsed,
    isAtAnyElevPeak,
    isElevTrapped,
    isElevVerified,
    isGraphSolved,
    isGraphStalled,
    s3,
    warning,
  ])

  const currentMoves = activeElevation ? elevState.moves : graphState.moves
  const currentDone = activeElevation ? isElevVerified : isGraphSolved
  const currentDecision = activeElevation ? elevState.decision : graphState.decision

  const handleAdvance = () => {
    if (activeScenario.id === 'foggy-peak') handleSelectScenario('false-summit')
    else if (activeScenario.id === 'false-summit') handleSelectScenario('flat-ridge')
    else window.location.hash = '#sandbox'
  }

  const neighborIdSet = new Set(graphNeighbors.map((item) => item.id))

  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-hidden px-3 py-3 sm:px-4 sm:py-4 lg:px-6 lg:py-5">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-2.5 lg:gap-3">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div
            data-tour="learn-tabs"
            role="tablist"
            aria-label="Learning scenarios"
            className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
          >
            {LEARN_SCENARIOS.map((scenario) => {
              const isActive = scenario.id === activeScenario.id
              const isDone = completedIds.has(scenario.id)
              return (
                <button
                  key={scenario.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSelectScenario(scenario.id)}
                  className={`flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-left text-xs font-medium whitespace-nowrap ${
                    isActive
                      ? 'border-accent bg-surface text-primary'
                      : 'border-hairline bg-surface/70 text-muted hover:bg-subtle hover:text-primary'
                  }`}
                >
                  <span className={`font-mono text-xs ${isActive ? 'text-accent' : 'text-muted'}`}>
                    {scenario.index}
                  </span>
                  <span>{scenario.title}</span>
                  {isDone && (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      aria-label="Completed"
                      className="shrink-0"
                    >
                      <path
                        d="M3.5 8.5L6.5 11.5L12.5 5"
                        stroke="var(--positive)"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              window.location.hash = '#guide'
            }}
            className="h-8 shrink-0 cursor-pointer rounded-md border border-hairline bg-surface px-2.5 text-xs font-medium text-muted hover:bg-subtle hover:text-primary"
          >
            Read Full Guide
          </button>
        </div>

        <div
          data-tour="learn-actions"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-md border border-hairline bg-surface px-3 py-2"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-hairline bg-canvas px-2 py-1 font-mono text-[11px] font-semibold text-primary">
              Moves {currentMoves}
            </span>

            <button
              type="button"
              disabled={currentDone}
              onClick={activeElevation ? handleElevationBotStep : handleGraphBotStep}
              className="h-7 cursor-pointer rounded border border-hairline bg-canvas px-2.5 text-xs font-medium text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next Step →
            </button>

            <button
              type="button"
              onClick={() => {
                setWarning(null)
                if (activeElevation) resetElevation(activeElevation)
                else resetGraph(false)
              }}
              className="h-7 cursor-pointer rounded border border-hairline bg-canvas px-2.5 text-xs font-medium text-muted hover:bg-subtle hover:text-primary"
            >
              Reset
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeElevation && (
              <button
                type="button"
                onClick={handleToggleReveal}
                className={`h-7 cursor-pointer rounded border px-2.5 text-xs font-semibold ${
                  isAtAnyElevPeak && !elevState.reveal
                    ? 'border-accent bg-accent text-on-accent hover:opacity-90'
                    : elevState.reveal
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-hairline bg-canvas text-muted hover:bg-subtle hover:text-primary'
                }`}
              >
                {elevState.reveal ? 'Hide Graph' : 'Reveal Graph'}
              </button>
            )}

            {activeScenario.id === 'false-summit' && (
              <button
                type="button"
                onClick={handleRandomRestart}
                className={`h-7 cursor-pointer rounded border px-2.5 text-xs font-semibold ${
                  isElevTrapped && elevState.reveal
                    ? 'border-accent bg-accent text-on-accent hover:opacity-90'
                    : 'border-hairline bg-canvas text-primary hover:bg-subtle'
                }`}
              >
                Random Restart
              </button>
            )}

            {activeScenario.id === 'flat-ridge' && (
              <label className="flex cursor-pointer items-center gap-2 rounded border border-hairline bg-canvas px-2.5 py-1 text-xs text-primary">
                <span>
                  Allow Sideways ({graphState.sidewaysUsed}/{s3.maxSidewaysSteps})
                </span>
                <input
                  type="checkbox"
                  checked={graphState.allowSideways}
                  onChange={(event) => handleToggleSideways(event.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent)]"
                />
              </label>
            )}
          </div>
        </div>

        <section
          data-tour="learn-stage"
          aria-label={`${activeScenario.title} interactive stage`}
          className="topo-grid relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-hairline"
        >
          <div className="shrink-0 border-b border-hairline bg-surface/90 px-3 py-2 sm:px-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`font-mono text-[10px] font-semibold tracking-[0.06em] ${coachStep.tone}`}>
                {coachStep.label}
              </span>
              <span className="font-mono text-[10px] text-muted">
                · {activeScenario.conceptTag}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-primary">{coachStep.text}</p>
          </div>

          <div className="min-h-0 flex-1 p-1 sm:p-3">
            {activeElevation ? (
              <ElevationStage
                scenario={activeElevation}
                currentIndex={elevState.index}
                visitedIndices={elevState.visited}
                traversedPairs={elevState.pairs}
                revealTerrain={elevState.reveal}
                isTrapped={isElevTrapped}
                isSolved={isAtElevGlobalPeak}
                onMoveTo={handleElevationMove}
              />
            ) : (
              <ZoomableSvg
                baseWidth={1000}
                baseHeight={600}
                ariaLabel="Flat Ridge graph scenario"
              >
                <g>
                  {s3.edges.map((edge) => {
                    const source = s3ById.get(edge.source)!
                    const target = s3ById.get(edge.target)!
                    const isTraversed = graphState.edges.has(edgeKey(edge.source, edge.target))
                    return (
                      <line
                        key={edge.id}
                        x1={source.x}
                        y1={source.y}
                        x2={target.x}
                        y2={target.y}
                        stroke={isTraversed ? 'var(--accent)' : 'var(--border-hairline)'}
                        strokeWidth={isTraversed ? 3.5 : 2}
                        strokeLinecap="round"
                      />
                    )
                  })}
                </g>

                <g>
                  {s3.nodes.map((node) => {
                    const isCurrent = node.id === graphState.currentId
                    const isVisited = graphState.visited.has(node.id)
                    const isNeighbor = neighborIdSet.has(node.id) && !isGraphSolved
                    const isHigher = node.value > graphCurrentNode.value
                    const isEqual = node.value === graphCurrentNode.value

                    const neighborColor = isHigher
                      ? 'var(--positive)'
                      : isEqual
                        ? 'var(--accent)'
                        : 'var(--text-muted)'

                    const badge =
                      isCurrent && isGraphSolved
                        ? { label: 'PEAK REACHED', color: 'var(--positive)' }
                        : isCurrent && isGraphStalled
                          ? { label: 'PLATEAU STALL', color: 'var(--accent)' }
                          : isCurrent && graphState.moves === 0
                            ? { label: 'YOU ARE HERE', color: 'var(--accent)' }
                            : null

                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        role={isNeighbor ? 'button' : undefined}
                        tabIndex={isNeighbor ? 0 : -1}
                        aria-label={`Node ${node.label}, value ${node.value}${isCurrent ? ', current node' : isNeighbor ? ', press to move here' : ''}`}
                        style={{
                          opacity: !isCurrent && !isNeighbor && !isVisited ? 0.5 : 1,
                          transition: 'opacity 200ms ease-out',
                        }}
                        className={isNeighbor ? 'cursor-pointer' : 'cursor-default'}
                        onClick={() => {
                          if (isNeighbor) handleGraphMove(node.id)
                        }}
                        onKeyDown={(event) => {
                          if (isNeighbor && (event.key === 'Enter' || event.key === ' ')) {
                            event.preventDefault()
                            handleGraphMove(node.id)
                          }
                        }}
                      >
                        <circle r={40} fill="transparent" />

                        {isNeighbor && (
                          <g transform="translate(0, -44)" style={{ pointerEvents: 'none' }}>
                            <rect
                              x={-12}
                              y={-9}
                              width={24}
                              height={18}
                              rx={4}
                              fill="var(--bg-surface)"
                              stroke={neighborColor}
                              strokeWidth={1.25}
                            />
                            <text
                              y={0.5}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill={neighborColor}
                              style={{
                                fontSize: '10px',
                                fontWeight: 700,
                                fontFamily: 'var(--font-mono)',
                                userSelect: 'none',
                              }}
                            >
                              {isHigher ? '↑' : isEqual ? '=' : '↓'}
                            </text>
                          </g>
                        )}

                        {isCurrent && (
                          <circle
                            r={40}
                            fill="var(--accent-soft)"
                            stroke={badge ? badge.color : 'var(--accent)'}
                            strokeWidth={2.25}
                          />
                        )}

                        {isNeighbor && (
                          <circle
                            r={39}
                            fill="none"
                            stroke={neighborColor}
                            strokeWidth={2.25}
                            strokeDasharray="5 4"
                          />
                        )}

                        <circle
                          r={32}
                          fill={isCurrent ? 'var(--bg-subtle)' : 'var(--bg-surface)'}
                          stroke={
                            badge
                              ? badge.color
                              : isCurrent || isVisited
                                ? 'var(--accent)'
                                : 'var(--border-hairline)'
                          }
                          strokeWidth={isCurrent ? 2.5 : 2}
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

                        {badge && (
                          <g transform="translate(0, -52)" style={{ pointerEvents: 'none' }}>
                            <rect
                              x={-54}
                              y={-10}
                              width={108}
                              height={20}
                              rx={4}
                              fill="var(--bg-surface)"
                              stroke={badge.color}
                              strokeWidth={1.25}
                            />
                            <text
                              y={0.5}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill={badge.color}
                              style={{
                                fontSize: '9px',
                                fontWeight: 600,
                                letterSpacing: '0.06em',
                                fontFamily: 'var(--font-mono)',
                                userSelect: 'none',
                              }}
                            >
                              {badge.label}
                            </text>
                          </g>
                        )}
                      </g>
                    )
                  })}
                </g>
              </ZoomableSvg>
            )}
          </div>

          {currentDone && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-hairline bg-surface px-3.5 py-2.5">
              <div className="flex min-w-0 flex-1 items-start gap-2">
                <span className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full bg-positive" />
                <p className="text-xs leading-relaxed text-primary">
                  {activeScenario.takeaway}
                </p>
              </div>
              <button
                type="button"
                onClick={handleAdvance}
                className="h-8 shrink-0 cursor-pointer rounded-md bg-accent px-3 text-xs font-semibold text-on-accent hover:opacity-90"
              >
                {activeScenario.id === 'flat-ridge' ? 'Open Sandbox' : 'Next Scenario'}
              </button>
            </div>
          )}
        </section>

        <div
          data-tour="learn-decision"
          aria-live="polite"
          className="flex h-11 shrink-0 items-center gap-2.5 rounded-md border border-hairline bg-surface px-3.5"
        >
          <span
            className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
              warning
                ? 'bg-danger'
                : currentDone
                  ? 'bg-positive'
                  : isElevTrapped && elevState.reveal
                    ? 'bg-danger'
                    : 'bg-accent'
            }`}
          />
          <p className="truncate font-mono text-xs text-primary">{currentDecision}</p>
        </div>
      </div>
    </main>
  )
}
