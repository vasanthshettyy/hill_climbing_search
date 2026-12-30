import { describe, expect, it } from 'vitest'
import { GRAPH_PRESETS } from '../data/presets'
import { solveHillClimbing } from './hillClimbing'
import type { GraphEdge, GraphNode } from '../types/graph'

function getPreset(id: string) {
  const preset = GRAPH_PRESETS.find((p) => p.id === id)
  if (!preset) throw new Error(`Preset "${id}" missing`)
  return preset
}

describe('solveHillClimbing', () => {
  it('reaches global optimum on simple-climb with steepest ascent', () => {
    const preset = getPreset('simple-climb')
    const result = solveHillClimbing(preset.nodes, preset.edges, preset.defaultStartId, {
      variant: 'steepest',
      objective: 'maximize',
      allowSideways: false,
      maxSidewaysSteps: 0,
    })

    expect(result.finalNodeId).toBe('F')
    expect(result.finalStatus).toBe('global_optimum')
    expect(result.reachedGlobalOptimum).toBe(true)
    expect(result.path).toEqual(['A', 'B', 'D', 'F'])
    expect(result.steps[0].status).toBe('start')
    expect(result.steps[0].explanation).toBe('At A (2). Checked B (4), C (3). Moved to B (4).')
  })

  it('picks first strictly better neighbor on simple variant', () => {
    const nodes: GraphNode[] = [
      { id: 'A', label: 'A', value: 1, x: 0, y: 0 },
      { id: 'B', label: 'B', value: 3, x: 100, y: 0 },
      { id: 'C', label: 'C', value: 8, x: 200, y: 0 },
    ]
    const edges: GraphEdge[] = [
      { id: 'e1', source: 'A', target: 'B' },
      { id: 'e2', source: 'A', target: 'C' },
    ]

    const simple = solveHillClimbing(nodes, edges, 'A', {
      variant: 'simple',
      objective: 'maximize',
      allowSideways: false,
      maxSidewaysSteps: 0,
    })
    const steepest = solveHillClimbing(nodes, edges, 'A', {
      variant: 'steepest',
      objective: 'maximize',
      allowSideways: false,
      maxSidewaysSteps: 0,
    })

    expect(simple.finalNodeId).toBe('B')
    expect(simple.finalStatus).toBe('local_optimum')
    expect(simple.steps[0].evaluatedNeighbors).toHaveLength(1)

    expect(steepest.finalNodeId).toBe('C')
    expect(steepest.finalStatus).toBe('global_optimum')
    expect(steepest.steps[0].evaluatedNeighbors).toHaveLength(2)
  })

  it('gets trapped at local maximum on local-max-trap from A', () => {
    const preset = getPreset('local-max-trap')
    const result = solveHillClimbing(preset.nodes, preset.edges, preset.defaultStartId, {
      variant: 'steepest',
      objective: 'maximize',
      allowSideways: false,
      maxSidewaysSteps: 0,
    })

    expect(result.finalNodeId).toBe('C')
    expect(result.finalStatus).toBe('local_optimum')
    expect(result.reachedGlobalOptimum).toBe(false)
    expect(result.path).toEqual(['A', 'B', 'C'])
  })

  it('supports minimize objective on local-max-trap', () => {
    const preset = getPreset('local-max-trap')
    const result = solveHillClimbing(preset.nodes, preset.edges, preset.defaultStartId, {
      variant: 'steepest',
      objective: 'minimize',
      allowSideways: false,
      maxSidewaysSteps: 0,
    })

    expect(result.finalNodeId).toBe('D')
    expect(result.finalStatus).toBe('global_optimum')
    expect(result.reachedGlobalOptimum).toBe(true)
    expect(result.path).toEqual(['A', 'D'])
  })

  it('stops on plateau without sideways moves and escapes with sideways moves on flat-ridge', () => {
    const preset = getPreset('flat-ridge')

    const blocked = solveHillClimbing(preset.nodes, preset.edges, preset.defaultStartId, {
      variant: 'steepest',
      objective: 'maximize',
      allowSideways: false,
      maxSidewaysSteps: 0,
    })
    expect(blocked.finalNodeId).toBe('B')
    expect(blocked.finalStatus).toBe('plateau')
    expect(blocked.reachedGlobalOptimum).toBe(false)

    const escaped = solveHillClimbing(preset.nodes, preset.edges, preset.defaultStartId, {
      variant: 'steepest',
      objective: 'maximize',
      allowSideways: true,
      maxSidewaysSteps: 2,
    })
    expect(escaped.finalNodeId).toBe('G')
    expect(escaped.finalStatus).toBe('global_optimum')
    expect(escaped.reachedGlobalOptimum).toBe(true)
    expect(escaped.path).toEqual(['A', 'B', 'C', 'F', 'G'])
    expect(escaped.steps.some((step) => step.status === 'sideways')).toBe(true)
  })

  it('handles minimize and simple variant across all presets without errors', () => {
    for (const preset of GRAPH_PRESETS) {
      for (const variant of ['steepest', 'simple'] as const) {
        for (const objective of ['maximize', 'minimize'] as const) {
          const result = solveHillClimbing(preset.nodes, preset.edges, preset.defaultStartId, {
            variant,
            objective,
            allowSideways: true,
            maxSidewaysSteps: 3,
          })
          expect(result.steps.length).toBeGreaterThan(0)
          expect(result.path[0]).toBe(preset.defaultStartId)
          expect(result.totalEvaluations).toBeGreaterThanOrEqual(0)
        }
      }
    }
  })

  it('ignores self-loops, duplicate edges, and terminates safely on equal-value cycles', () => {
    const nodes: GraphNode[] = [
      { id: 'A', label: 'A', value: 5, x: 0, y: 0 },
      { id: 'B', label: 'B', value: 5, x: 100, y: 0 },
      { id: 'C', label: 'C', value: 5, x: 200, y: 0 },
      { id: 'D', label: 'D', value: 9, x: 300, y: 0 },
    ]
    const edges: GraphEdge[] = [
      { id: 'self', source: 'A', target: 'A' },
      { id: 'ab1', source: 'A', target: 'B' },
      { id: 'ab2', source: 'B', target: 'A' },
      { id: 'bc', source: 'B', target: 'C' },
      { id: 'ca', source: 'C', target: 'A' },
    ]

    const result = solveHillClimbing(nodes, edges, 'A', {
      variant: 'steepest',
      objective: 'maximize',
      allowSideways: true,
      maxSidewaysSteps: 50,
    })

    expect(result.steps.length).toBeLessThanOrEqual(21)
    expect(result.finalStatus).toBe('plateau')
    expect(result.reachedGlobalOptimum).toBe(false)
    expect(result.path).toEqual(['A', 'B', 'C'])
  })

  it('uses deterministic label tie-break for steepest ascent', () => {
    const nodes: GraphNode[] = [
      { id: 'S', label: 'S', value: 1, x: 0, y: 0 },
      { id: 'Z', label: 'Z', value: 5, x: 100, y: 0 },
      { id: 'M', label: 'M', value: 5, x: 200, y: 0 },
    ]
    const edges: GraphEdge[] = [
      { id: 'e1', source: 'S', target: 'Z' },
      { id: 'e2', source: 'S', target: 'M' },
    ]

    const result = solveHillClimbing(nodes, edges, 'S', {
      variant: 'steepest',
      objective: 'maximize',
      allowSideways: false,
      maxSidewaysSteps: 0,
    })

    expect(result.finalNodeId).toBe('M')
    expect(result.finalStatus).toBe('global_optimum')
  })
})
