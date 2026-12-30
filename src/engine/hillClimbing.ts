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
      const status: StepStatus = steps.length === 0 ? 'start' : 'climbing'
      steps.push({
        stepIndex: steps.length,
        currentNodeId: currentId,
        evaluatedNeighbors,
        nextNodeId: chosenBetter.nodeId,
        status,
        explanation: `At ${current.label} (${current.value}). ${formatChecked(evaluatedNeighbors)} Moved to ${chosenBetter.label} (${chosenBetter.value}).`,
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
      steps.push({
        stepIndex: steps.length,
        currentNodeId: currentId,
        evaluatedNeighbors,
        nextNodeId: unvisitedEqual.nodeId,
        status: 'sideways',
        explanation: `At ${current.label} (${current.value}). ${formatChecked(evaluatedNeighbors)} Sideways move to ${unvisitedEqual.label} (${unvisitedEqual.value}).`,
      })
      sidewaysCount += 1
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

    const stopReason =
      finalStatus === 'global_optimum'
        ? `Stopped at global ${options.objective === 'maximize' ? 'maximum' : 'minimum'}.`
        : finalStatus === 'plateau'
          ? 'Stopped on plateau.'
          : `Stopped at local ${options.objective === 'maximize' ? 'maximum' : 'minimum'}.`

    steps.push({
      stepIndex: steps.length,
      currentNodeId: currentId,
      evaluatedNeighbors,
      nextNodeId: null,
      status: finalStatus,
      explanation: `At ${current.label} (${current.value}). ${formatChecked(evaluatedNeighbors)} ${stopReason}`,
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
