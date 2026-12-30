import { describe, expect, it } from 'vitest'
import { GRAPH_PRESETS } from '../data/presets'
import { decodeGraphState, encodeGraphState, type SharedGraphState } from './graphShare'

function makeValidState(): SharedGraphState {
  const preset = GRAPH_PRESETS[0]
  return {
    nodes: preset.nodes.map((node) => ({ ...node })),
    edges: preset.edges.map((edge) => ({ ...edge })),
    startNodeId: preset.defaultStartId,
    options: {
      variant: 'steepest',
      objective: 'maximize',
      allowSideways: true,
      maxSidewaysSteps: 3,
    },
  }
}

describe('graphShare', () => {
  it('round-trips a valid graph state including UTF-8 labels', () => {
    const state = makeValidState()
    state.nodes[0].label = 'α-Peak'
    const encoded = encodeGraphState(state)
    const decoded = decodeGraphState(encoded)

    expect(encoded).not.toMatch(/[+/=]/)
    expect(decoded).toEqual(state)
  })

  it('clamps out-of-range coordinates into 0..1000 and 0..600', () => {
    const state = makeValidState()
    state.nodes[0].x = -50
    state.nodes[0].y = 999
    const decoded = decodeGraphState(encodeGraphState(state))

    expect(decoded?.nodes[0].x).toBe(0)
    expect(decoded?.nodes[0].y).toBe(600)
  })

  it('returns null for corrupted or non-object strings', () => {
    expect(decodeGraphState('')).toBeNull()
    expect(decodeGraphState('!!!not-base64!!!')).toBeNull()
    expect(decodeGraphState('e30')).toBeNull()
    expect(decodeGraphState('bnVsbA')).toBeNull()
  })

  it('rejects states whose startNodeId is missing from nodes', () => {
    const state = makeValidState()
    state.startNodeId = 'MISSING'
    expect(decodeGraphState(encodeGraphState(state))).toBeNull()
  })

  it('filters out self-loops, unknown endpoints, and duplicate edges', () => {
    const state = makeValidState()
    state.edges = [
      { id: 'self', source: 'A', target: 'A' },
      { id: 'ghost', source: 'A', target: 'UNKNOWN' },
      { id: 'ab1', source: 'A', target: 'B' },
      { id: 'ab2', source: 'B', target: 'A' },
    ]
    const decoded = decodeGraphState(encodeGraphState(state))

    expect(decoded?.edges).toEqual([{ id: 'ab1', source: 'A', target: 'B' }])
  })

  it('rejects graphs with more than 25 nodes', () => {
    const state = makeValidState()
    state.nodes = Array.from({ length: 26 }, (_, i) => ({
      id: `n${i}`,
      label: `N${i}`,
      value: i,
      x: i * 30,
      y: 200,
    }))
    state.edges = []
    state.startNodeId = 'n0'

    expect(decodeGraphState(encodeGraphState(state))).toBeNull()
  })
})
