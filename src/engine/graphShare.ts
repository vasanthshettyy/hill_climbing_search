import type { GraphEdge, GraphNode, SolverOptions } from '../types/graph'

export interface SharedGraphState {
  nodes: GraphNode[]
  edges: GraphEdge[]
  startNodeId: string
  options: SolverOptions
}

const MAX_NODES = 25

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function edgeKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlToBytes(input: string): Uint8Array {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/')
  const padLength = (4 - (base64.length % 4)) % 4
  const padded = base64 + '='.repeat(padLength)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

export function encodeGraphState(payload: SharedGraphState): string {
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  return bytesToBase64Url(bytes)
}

export function decodeGraphState(encoded: string): SharedGraphState | null {
  if (!encoded || typeof encoded !== 'string') return null

  try {
    const bytes = base64UrlToBytes(encoded)
    const json = new TextDecoder().decode(bytes)
    const parsed: unknown = JSON.parse(json)

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const record = parsed as Record<string, unknown>

    if (!Array.isArray(record.nodes) || record.nodes.length === 0 || record.nodes.length > MAX_NODES) {
      return null
    }

    const nodes: GraphNode[] = []
    const nodeIds = new Set<string>()
    for (const rawNode of record.nodes) {
      if (!rawNode || typeof rawNode !== 'object' || Array.isArray(rawNode)) return null
      const item = rawNode as Record<string, unknown>
      if (
        typeof item.id !== 'string' ||
        item.id.length === 0 ||
        typeof item.label !== 'string' ||
        item.label.length === 0 ||
        typeof item.value !== 'number' ||
        !Number.isFinite(item.value) ||
        typeof item.x !== 'number' ||
        !Number.isFinite(item.x) ||
        typeof item.y !== 'number' ||
        !Number.isFinite(item.y)
      ) {
        return null
      }
      if (nodeIds.has(item.id)) return null
      nodeIds.add(item.id)
      nodes.push({
        id: item.id,
        label: item.label,
        value: item.value,
        x: clamp(item.x, 0, 1000),
        y: clamp(item.y, 0, 600),
      })
    }

    if (typeof record.startNodeId !== 'string' || !nodeIds.has(record.startNodeId)) {
      return null
    }

    if (!Array.isArray(record.edges)) return null
    const edges: GraphEdge[] = []
    const seenEdges = new Set<string>()
    for (let i = 0; i < record.edges.length; i += 1) {
      const rawEdge = record.edges[i]
      if (!rawEdge || typeof rawEdge !== 'object' || Array.isArray(rawEdge)) continue
      const item = rawEdge as Record<string, unknown>
      if (typeof item.source !== 'string' || typeof item.target !== 'string') continue
      if (item.source === item.target) continue
      if (!nodeIds.has(item.source) || !nodeIds.has(item.target)) continue
      const key = edgeKey(item.source, item.target)
      if (seenEdges.has(key)) continue
      seenEdges.add(key)
      edges.push({
        id: typeof item.id === 'string' && item.id.length > 0 ? item.id : `e-${i + 1}`,
        source: item.source,
        target: item.target,
      })
    }

    if (!record.options || typeof record.options !== 'object' || Array.isArray(record.options)) {
      return null
    }
    const rawOptions = record.options as Record<string, unknown>
    if (
      (rawOptions.variant !== 'steepest' && rawOptions.variant !== 'simple') ||
      (rawOptions.objective !== 'maximize' && rawOptions.objective !== 'minimize') ||
      typeof rawOptions.allowSideways !== 'boolean' ||
      typeof rawOptions.maxSidewaysSteps !== 'number' ||
      !Number.isFinite(rawOptions.maxSidewaysSteps) ||
      rawOptions.maxSidewaysSteps < 0
    ) {
      return null
    }

    return {
      nodes,
      edges,
      startNodeId: record.startNodeId,
      options: {
        variant: rawOptions.variant,
        objective: rawOptions.objective,
        allowSideways: rawOptions.allowSideways,
        maxSidewaysSteps: rawOptions.maxSidewaysSteps,
      },
    }
  } catch {
    return null
  }
}
