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
    expect(result.steps[0].reasoning.rule).toBe('Start')
    expect(result.steps[0].reasoning.comparison).toBe(
      'Current A (2). Neighbors: B (4, +2), C (3, +1).',
    )
    expect(result.steps[0].reasoning.delta).toBeNull()
    expect(result.steps[1].reasoning.rule).toBe('Steepest-Ascent')
    expect(result.steps[1].reasoning.delta).toBe(2)
    expect(result.steps[1].reasoning.why).toContain('largest gain (+2)')
    expect(result.steps[3].reasoning.rule).toBe('Termination')
    expect(result.steps[3].reasoning.delta).toBeNull()
    expect(result.steps[3].reasoning.why).toContain('highest overall')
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
    expect(simple.steps[0].reasoning.why).toContain('first higher neighbor')
    expect(simple.steps[1].reasoning.rule).toBe('Termination')
    expect(simple.steps[1].reasoning.why).toContain('cannot backtrack')

    const multiStepSimple = solveHillClimbing(
      [
        { id: 'A', label: 'A', value: 1, x: 0, y: 0 },
        { id: 'B', label: 'B', value: 3, x: 100, y: 0 },
        { id: 'C', label: 'C', value: 6, x: 200, y: 0 },
        { id: 'D', label: 'D', value: 9, x: 300, y: 0 },
      ],
      [
        { id: 'e1', source: 'A', target: 'B' },
        { id: 'e2', source: 'B', target: 'C' },
        { id: 'e3', source: 'B', target: 'D' },
      ],
      'A',
      {
        variant: 'simple',
        objective: 'maximize',
        allowSideways: false,
        maxSidewaysSteps: 0,
      },
    )
    expect(multiStepSimple.steps[1].reasoning.rule).toBe('Simple First-Better')
    expect(multiStepSimple.steps[1].reasoning.delta).toBe(3)
    expect(multiStepSimple.steps[1].reasoning.comparison).toBe(
      'Current B (3). Neighbors: A (1, -2), C (6, +3).',
    )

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
    expect(blocked.steps[blocked.steps.length - 1].reasoning.rule).toBe('Termination')
    expect(blocked.steps[blocked.steps.length - 1].reasoning.why).toContain('disabled')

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
    const sidewaysStep = escaped.steps.find((step) => step.status === 'sideways')
    expect(sidewaysStep).toBeDefined()
    expect(sidewaysStep?.reasoning.rule).toBe('Sideways Escape')
    expect(sidewaysStep?.reasoning.delta).toBe(0)
    expect(sidewaysStep?.reasoning.why).toContain('1/2 sideways steps used')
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
