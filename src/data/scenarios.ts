import type { GraphEdge, GraphNode } from '../types/graph'

export type ScenarioId = 'foggy-peak' | 'false-summit' | 'flat-ridge'

export interface ElevationScenario {
  id: 'foggy-peak' | 'false-summit'
  kind: 'elevation'
  index: '01' | '02'
  title: string
  conceptTag: string
  prompt: string
  howItDecides: string
  trapExplanation: string
  takeaway: string
  heights: number[]
  startIndex: number
  globalPeakIndex: number
  localTrapIndex?: number
  restartIndices?: number[]
}

export interface GraphScenario {
  id: 'flat-ridge'
  kind: 'graph'
  index: '03'
  title: string
  conceptTag: string
  prompt: string
  howItDecides: string
  trapExplanation: string
  takeaway: string
  nodes: GraphNode[]
  edges: GraphEdge[]
  startNodeId: string
  globalPeakNodeId: string
  maxSidewaysSteps: number
}

export type LearnScenario = ElevationScenario | GraphScenario

export const LEARN_SCENARIOS: LearnScenario[] = [
  {
    id: 'foggy-peak',
    kind: 'elevation',
    index: '01',
    title: 'Foggy Peak',
    conceptTag: 'Greedy Local Choice',
    prompt: 'Only adjacent stations are visible. Climb uphill to reach the summit (21m).',
    howItDecides: 'Compare the current station to its immediate left and right neighbors. Move strictly uphill to the taller neighbor and stop when neither is higher.',
    trapExplanation: 'Because this slope has only one peak, stepping downhill is unnecessary. Greedy local moves always make progress until the top.',
    takeaway: 'On a single smooth slope, greedy local comparisons always reach the global peak. In real problems, you only get this guarantee when the score surface has no competing hills.',
    heights: [3, 5, 8, 12, 16, 21, 18, 14, 10, 7, 4],
    startIndex: 1,
    globalPeakIndex: 5,
  },
  {
    id: 'false-summit',
    kind: 'elevation',
    index: '02',
    title: 'False Summit',
    conceptTag: 'Local Maximum Trap',
    prompt: 'Climb greedily from S1. When trapped on a lower peak, use Random Restart to find 24m.',
    howItDecides: 'Follow the steepest uphill neighbor from your current slope. You cannot see across the valley to check whether a taller peak exists.',
    trapExplanation: 'At S3 (14m), both neighbors (12m and 11m) are lower. Hill Climbing refuses to step downhill into the valley, so it stops even though 24m sits across the gap.',
    takeaway: 'Greedy ascent stops at the first peak it hits because it cannot backtrack or accept temporary drops. Running random restarts from new starting points is a standard way to escape local traps.',
    heights: [6, 9, 12, 14, 11, 7, 10, 15, 20, 24, 17, 9],
    startIndex: 1,
    globalPeakIndex: 9,
    localTrapIndex: 3,
    restartIndices: [6, 7, 10, 11],
  },
  {
    id: 'flat-ridge',
    kind: 'graph',
    index: '03',
    title: 'Flat Ridge',
    conceptTag: 'Plateau & Sideways Moves',
    prompt: 'Strict climbing stalls at 12. Toggle Allow Sideways (max 3) to cross the ridge to 19.',
    howItDecides: 'Check every connected neighbor and pick the highest one above your current score. With sideways moves enabled, you can step onto an unvisited equal-value node when no strictly higher neighbor exists.',
    trapExplanation: 'At B (12), no neighbor scores higher than 12. Without sideways moves, the algorithm halts on the flat ridge and never discovers the path from D (12) up to G (19).',
    takeaway: 'Strict Hill Climbing stalls on flat plateaus whenever neighbors share the same score. Allowing a capped number of sideways moves lets the search cross shoulders while preventing infinite loops.',
    startNodeId: 'A',
    globalPeakNodeId: 'G',
    maxSidewaysSteps: 3,
    nodes: [
      { id: 'A', label: 'A', value: 5, x: 110, y: 400 },
      { id: 'B', label: 'B', value: 12, x: 285, y: 270 },
      { id: 'C', label: 'C', value: 12, x: 475, y: 270 },
      { id: 'D', label: 'D', value: 12, x: 665, y: 270 },
      { id: 'E', label: 'E', value: 8, x: 320, y: 460 },
      { id: 'F', label: 'F', value: 10, x: 565, y: 460 },
      { id: 'G', label: 'G', value: 19, x: 865, y: 185 },
    ],
    edges: [
      { id: 's3-e1', source: 'A', target: 'B' },
      { id: 's3-e2', source: 'A', target: 'E' },
      { id: 's3-e3', source: 'B', target: 'C' },
      { id: 's3-e4', source: 'B', target: 'E' },
      { id: 's3-e5', source: 'C', target: 'D' },
      { id: 's3-e6', source: 'C', target: 'F' },
      { id: 's3-e7', source: 'D', target: 'F' },
      { id: 's3-e8', source: 'D', target: 'G' },
      { id: 's3-e9', source: 'E', target: 'F' },
    ],
  },
]
