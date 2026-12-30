export interface GraphNode {
  id: string
  label: string
  value: number
  x: number
  y: number
}

export interface GraphEdge {
  id: string
  source: string
  target: string
}

export type AlgorithmVariant = 'steepest' | 'simple'

export type ObjectiveMode = 'maximize' | 'minimize'

export type StepStatus =
  | 'start'
  | 'climbing'
  | 'sideways'
  | 'global_optimum'
  | 'local_optimum'
  | 'plateau'
  | 'step_limit'

export interface NeighborEvaluation {
  nodeId: string
  label: string
  value: number
  isBetter: boolean
  isEqual: boolean
}

export interface StepReasoning {
  rule: string
  comparison: string
  why: string
  delta: number | null
}

export interface SolverStep {
  stepIndex: number
  currentNodeId: string
  evaluatedNeighbors: NeighborEvaluation[]
  nextNodeId: string | null
  status: StepStatus
  explanation: string
  reasoning: StepReasoning
}

export interface SolverOptions {
  variant: AlgorithmVariant
  objective: ObjectiveMode
  allowSideways: boolean
  maxSidewaysSteps: number
}

export interface SolverResult {
  steps: SolverStep[]
  path: string[]
  finalNodeId: string
  finalStatus: StepStatus
  reachedGlobalOptimum: boolean
  totalEvaluations: number
}

export interface GraphPreset {
  id: string
  name: string
  description: string
  nodes: GraphNode[]
  edges: GraphEdge[]
  defaultStartId: string
  defaultObjective: ObjectiveMode
}
