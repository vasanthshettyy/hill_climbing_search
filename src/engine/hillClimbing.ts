import type {
  GraphEdge,
  GraphNode,
  NeighborEvaluation,
  ObjectiveMode,
  SolverOptions,
  SolverResult,
  SolverStep,
  StepStatus,
} from '../types/graph'

function isStrictlyBetter(
  candidateValue: number,
  currentValue: number,
  objective: ObjectiveMode,
): boolean {
  return objective === 'maximize'
    ? candidateValue > currentValue
    : candidateValue < currentValue
}

function buildAdjacency(
  nodes: GraphNode[],
  edges: GraphEdge[],
  nodeById: Map<string, GraphNode>,
): Map<string, GraphNode[]> {
  const neighborSets = new Map<string, Set<string>>()
  for (const node of nodes) {
    neighborSets.set(node.id, new Set())
  }

  for (const edge of edges) {
    if (edge.source === edge.target) continue
    const sourceSet = neighborSets.get(edge.source)
    const targetSet = neighborSets.get(edge.target)
    if (!sourceSet || !targetSet) continue
    sourceSet.add(edge.target)
    targetSet.add(edge.source)
  }

  const adjacency = new Map<string, GraphNode[]>()
  for (const [nodeId, ids] of neighborSets) {
    const sorted = Array.from(ids)
      .map((id) => nodeById.get(id)!)
      .sort((a, b) => a.label.localeCompare(b.label))
    adjacency.set(nodeId, sorted)
  }
  return adjacency
}

function formatChecked(evaluated: NeighborEvaluation[]): string {
  if (evaluated.length === 0) return 'No neighbors.'
  return `Checked ${evaluated.map((n) => `${n.label} (${n.value})`).join(', ')}.`
}

function formatSignedDelta(delta: number): string {
  return delta > 0 ? `+${delta}` : String(delta)
}

function buildComparison(current: GraphNode, evaluated: NeighborEvaluation[]): string {
  if (evaluated.length === 0) {
    return `Current ${current.label} (${current.value}). No neighbors.`
  }
  const items = evaluated.map(
    (n) => `${n.label} (${n.value}, ${formatSignedDelta(n.value - current.value)})`,
  )
  return `Current ${current.label} (${current.value}). Neighbors: ${items.join(', ')}.`
}

export function solveHillClimbing(
  nodes: GraphNode[],
  edges: GraphEdge[],
  startNodeId: string,
  options: SolverOptions,
): SolverResult {
  if (nodes.length === 0) {
    throw new Error('Graph must contain at least one node.')
  }

  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  if (!nodeById.has(startNodeId)) {
    throw new Error(`Start node "${startNodeId}" not found in graph.`)
  }

  const adjacency = buildAdjacency(nodes, edges, nodeById)
  const values = nodes.map((node) => node.value)
  const globalBestValue =
    options.objective === 'maximize' ? Math.max(...values) : Math.min(...values)
  const maxSteps = Math.max(nodes.length * 2, 20)

  const steps: SolverStep[] = []
  const path: string[] = [startNodeId]
  const visited = new Set<string>([startNodeId])

  let currentId = startNodeId
  let sidewaysCount = 0
  let totalEvaluations = 0
  let finalStatus: StepStatus = 'local_optimum'

  while (true) {
    const current = nodeById.get(currentId)!

    if (steps.length >= maxSteps) {
      finalStatus = 'step_limit'
      steps.push({
        stepIndex: steps.length,
        currentNodeId: currentId,
        evaluatedNeighbors: [],
        nextNodeId: null,
        status: 'step_limit',
        explanation: `At ${current.label} (${current.value}). Reached step limit (${maxSteps}).`,
        reasoning: {
          rule: 'Termination',
          comparison: `Current ${current.label} (${current.value}). Step cap: ${maxSteps}.`,
          why: `Hit the safety cap of ${maxSteps} steps to prevent an infinite loop.`,
          delta: null,
        },
      })
      break
    }

    const neighbors = adjacency.get(currentId) ?? []
    const evaluatedNeighbors: NeighborEvaluation[] = []
    let chosenBetter: NeighborEvaluation | null = null

    for (const neighbor of neighbors) {
      const better = isStrictlyBetter(neighbor.value, current.value, options.objective)
      const equal = neighbor.value === current.value
      const evaluation: NeighborEvaluation = {
        nodeId: neighbor.id,
        label: neighbor.label,
        value: neighbor.value,
        isBetter: better,
        isEqual: equal,
      }
      evaluatedNeighbors.push(evaluation)

      if (better) {
        if (options.variant === 'simple') {
          chosenBetter = evaluation
          break
        }
        if (
          !chosenBetter ||
          isStrictlyBetter(evaluation.value, chosenBetter.value, options.objective)
        ) {
          chosenBetter = evaluation
        }
      }
    }

    totalEvaluations += evaluatedNeighbors.length

    if (chosenBetter) {
      const isStart = steps.length === 0
      const status: StepStatus = isStart ? 'start' : 'climbing'
      const moveDelta = chosenBetter.value - current.value
      const betterWord = options.objective === 'maximize' ? 'higher' : 'lower'
      const directionWord = options.objective === 'maximize' ? 'gain' : 'drop'
      const moveNote =
        options.variant === 'simple'
          ? `It checked neighbors in label order and committed to ${chosenBetter.label} (${formatSignedDelta(moveDelta)}), the first ${betterWord} neighbor, without inspecting the remaining ones.`
          : `It checked all ${evaluatedNeighbors.length} neighbor${evaluatedNeighbors.length === 1 ? '' : 's'} and picked ${chosenBetter.label} for the largest ${directionWord} (${formatSignedDelta(moveDelta)}), discarding other branches permanently.`
      const why = isStart
        ? `Hill Climbing starts at ${current.label} with no map of the rest of the graph and zero memory of past states. ${moveNote}`
        : moveNote

      steps.push({
        stepIndex: steps.length,
        currentNodeId: currentId,
        evaluatedNeighbors,
        nextNodeId: chosenBetter.nodeId,
        status,
        explanation: `At ${current.label} (${current.value}). ${formatChecked(evaluatedNeighbors)} Moved to ${chosenBetter.label} (${chosenBetter.value}).`,
        reasoning: {
          rule: isStart
            ? 'Start'
            : options.variant === 'simple'
              ? 'Simple First-Better'
              : 'Steepest-Ascent',
          comparison: buildComparison(current, evaluatedNeighbors),
          why,
          delta: isStart ? null : moveDelta,
        },
      })
      sidewaysCount = 0
      currentId = chosenBetter.nodeId
      visited.add(currentId)
      path.push(currentId)
      continue
    }

    const unvisitedEqual = options.allowSideways && sidewaysCount < options.maxSidewaysSteps
      ? evaluatedNeighbors.find((n) => n.isEqual && !visited.has(n.nodeId))
      : undefined

    if (unvisitedEqual) {
      const nextSidewaysCount = sidewaysCount + 1
      const betterWord = options.objective === 'maximize' ? 'higher' : 'lower'
      steps.push({
        stepIndex: steps.length,
        currentNodeId: currentId,
        evaluatedNeighbors,
        nextNodeId: unvisitedEqual.nodeId,
        status: 'sideways',
        explanation: `At ${current.label} (${current.value}). ${formatChecked(evaluatedNeighbors)} Sideways move to ${unvisitedEqual.label} (${unvisitedEqual.value}).`,
        reasoning: {
          rule: 'Sideways Escape',
          comparison: buildComparison(current, evaluatedNeighbors),
          why: `No strictly ${betterWord} neighbor existed, so it moved to equal-value unvisited neighbor ${unvisitedEqual.label} to try crossing a flat plateau (${nextSidewaysCount}/${options.maxSidewaysSteps} sideways steps used).`,
          delta: unvisitedEqual.value - current.value,
        },
      })
      sidewaysCount = nextSidewaysCount
      currentId = unvisitedEqual.nodeId
      visited.add(currentId)
      path.push(currentId)
      continue
    }

    const isGlobal = current.value === globalBestValue
    const hasEqualNeighbor = evaluatedNeighbors.some((n) => n.isEqual)
    finalStatus = isGlobal
      ? 'global_optimum'
      : hasEqualNeighbor
        ? 'plateau'
        : 'local_optimum'

    const optimumWord = options.objective === 'maximize' ? 'maximum' : 'minimum'
    const peakWord = options.objective === 'maximize' ? 'highest' : 'lowest'
    const worseWord = options.objective === 'maximize' ? 'lower' : 'higher'
    const stopReason =
      finalStatus === 'global_optimum'
        ? `Stopped at global ${optimumWord}.`
        : finalStatus === 'plateau'
          ? 'Stopped on plateau.'
          : `Stopped at local ${optimumWord}.`

    const why =
      finalStatus === 'global_optimum'
        ? `No neighbor improves on ${current.value}, so search terminates. In this graph, this value happens to be the ${peakWord} overall.`
        : finalStatus === 'plateau'
          ? options.allowSideways
            ? `The best neighbors tie ${current.value} and sideways moves are exhausted (${sidewaysCount}/${options.maxSidewaysSteps}) or already visited, leaving the search unable to detect a better slope beyond this flat region.`
            : `The best neighbors tie ${current.value} and sideways moves are disabled, leaving the algorithm unable to detect a better slope beyond this flat region.`
          : `Stuck at a local ${optimumWord}: every neighbor is ${worseWord} than ${current.value}, and Hill Climbing cannot backtrack or look beyond immediate neighbors (even though ${globalBestValue} exists elsewhere).`

    steps.push({
      stepIndex: steps.length,
      currentNodeId: currentId,
      evaluatedNeighbors,
      nextNodeId: null,
      status: finalStatus,
      explanation: `At ${current.label} (${current.value}). ${formatChecked(evaluatedNeighbors)} ${stopReason}`,
      reasoning: {
        rule: 'Termination',
        comparison: buildComparison(current, evaluatedNeighbors),
        why,
        delta: null,
      },
    })
    break
  }

  const finalNode = nodeById.get(currentId)!
  return {
    steps,
    path,
    finalNodeId: currentId,
    finalStatus,
    reachedGlobalOptimum: finalNode.value === globalBestValue,
    totalEvaluations,
  }
}
