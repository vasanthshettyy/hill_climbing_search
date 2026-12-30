import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GRAPH_PRESETS } from '../data/presets'
import { encodeGraphState, type SharedGraphState } from '../engine/graphShare'
import { solveHillClimbing } from '../engine/hillClimbing'
import type {
  AlgorithmVariant,
  GraphEdge,
  GraphNode,
  ObjectiveMode,
  SolverResult,
  StepStatus,
} from '../types/graph'
import { GraphCanvas, type EditorMode } from './GraphCanvas'

interface SandboxViewProps {
  initialSharedState?: SharedGraphState | null
}

type MobileDockTab = 'build' | 'run' | 'steps'
type SpeedOption = 0.5 | 1 | 2

const MAX_NODES = 25
const MAX_SIDEWAYS_STEPS = 3
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

const MODE_BUTTONS: { id: EditorMode; label: string }[] = [
  { id: 'move', label: 'Move' },
  { id: 'add', label: 'Add' },
  { id: 'connect', label: 'Link' },
  { id: 'start', label: 'Start' },
  { id: 'delete', label: 'Delete' },
]

const DOCK_TABS: { id: MobileDockTab; label: string }[] = [
  { id: 'build', label: 'Build' },
  { id: 'run', label: 'Run' },
  { id: 'steps', label: 'Steps' },
]

const SPEED_OPTIONS: SpeedOption[] = [0.5, 1, 2]

function clonePreset(presetId: string) {
  const preset = GRAPH_PRESETS.find((item) => item.id === presetId) ?? GRAPH_PRESETS[0]
  return {
    nodes: preset.nodes.map((node) => ({ ...node })),
    edges: preset.edges.map((edge) => ({ ...edge })),
    startNodeId: preset.defaultStartId,
    objective: preset.defaultObjective,
  }
}

function edgeKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`
}

function getNextLabel(nodes: GraphNode[]): string {
  const used = new Set(nodes.map((node) => node.label))
  for (const letter of ALPHABET) {
    if (!used.has(letter)) return letter
  }
  return `N${nodes.length + 1}`
}

function statusMeta(status: StepStatus): { label: string; colorClass: string } {
  if (status === 'global_optimum') return { label: 'GLOBAL PEAK', colorClass: 'text-positive' }
  if (status === 'local_optimum') return { label: 'LOCAL TRAP', colorClass: 'text-danger' }
  if (status === 'plateau') return { label: 'PLATEAU', colorClass: 'text-accent' }
  if (status === 'step_limit') return { label: 'LIMIT', colorClass: 'text-danger' }
  if (status === 'sideways') return { label: 'SIDEWAYS', colorClass: 'text-accent' }
  if (status === 'climbing') return { label: 'CLIMB', colorClass: 'text-positive' }
  return { label: 'START', colorClass: 'text-accent' }
}

export function SandboxView({ initialSharedState = null }: SandboxViewProps) {
  const initial = useMemo(() => {
    if (initialSharedState) {
      return {
        presetId: 'custom',
        nodes: initialSharedState.nodes,
        edges: initialSharedState.edges,
        startNodeId: initialSharedState.startNodeId,
        variant: initialSharedState.options.variant,
        objective: initialSharedState.options.objective,
        allowSideways: initialSharedState.options.allowSideways,
      }
    }
    const preset = clonePreset(GRAPH_PRESETS[0].id)
    return {
      presetId: GRAPH_PRESETS[0].id,
      nodes: preset.nodes,
      edges: preset.edges,
      startNodeId: preset.startNodeId,
      variant: 'steepest' as AlgorithmVariant,
      objective: preset.objective,
      allowSideways: false,
    }
  }, [initialSharedState])
  const edgeCounterRef = useRef(100)
  const shareTimerRef = useRef<number | null>(null)

  const [presetId, setPresetId] = useState<string>(initial.presetId)
  const [nodes, setNodes] = useState<GraphNode[]>(initial.nodes)
  const [edges, setEdges] = useState<GraphEdge[]>(initial.edges)
  const [startNodeId, setStartNodeId] = useState<string>(initial.startNodeId)
  const [mode, setMode] = useState<EditorMode>('move')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [shareCopied, setShareCopied] = useState<boolean>(false)

  const [variant, setVariant] = useState<AlgorithmVariant>(initial.variant)
  const [objective, setObjective] = useState<ObjectiveMode>(initial.objective)
  const [allowSideways, setAllowSideways] = useState<boolean>(initial.allowSideways)

  const [solverResult, setSolverResult] = useState<SolverResult | null>(null)
  const [stepIndex, setStepIndex] = useState<number>(0)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [speed, setSpeed] = useState<SpeedOption>(1)
  const [mobileTab, setMobileTab] = useState<MobileDockTab>('build')
  const [zoom, setZoom] = useState<number>(1)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })

  const handleViewChange = useCallback((nextZoom: number, nextPan: { x: number; y: number }) => {
    setZoom(nextZoom)
    setPan(nextPan)
  }, [])

  const applyZoomStep = (factor: number) => {
    const nextZoom = Math.min(2.5, Math.max(0.75, Number((zoom * factor).toFixed(2))))
    const oldW = 1000 / zoom
    const oldH = 600 / zoom
    const newW = 1000 / nextZoom
    const newH = 600 / nextZoom
    setPan({
      x: pan.x + (oldW - newW) / 2,
      y: pan.y + (oldH - newH) / 2,
    })
    setZoom(nextZoom)
  }

  const handleResetView = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  const renderZoomControls = () => (
    <div className="inline-flex shrink-0 items-center gap-0.5 rounded-md border border-hairline bg-surface p-0.5">
      <button
        type="button"
        aria-label="Zoom out"
        onClick={() => applyZoomStep(0.85)}
        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded bg-canvas font-mono text-sm font-semibold text-primary hover:bg-subtle"
      >
        −
      </button>
      <button
        type="button"
        aria-label="Reset zoom"
        onClick={handleResetView}
        className="min-h-[44px] min-w-[44px] cursor-pointer rounded bg-canvas px-2 font-mono text-xs font-medium text-muted hover:bg-subtle hover:text-primary"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        aria-label="Zoom in"
        onClick={() => applyZoomStep(1.18)}
        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded bg-canvas font-mono text-sm font-semibold text-primary hover:bg-subtle"
      >
        +
      </button>
    </div>
  )

  const isPlayback = solverResult !== null
  const activeStep = solverResult ? solverResult.steps[stepIndex] ?? null : null
  const isFinalStep = solverResult !== null && stepIndex === solverResult.steps.length - 1
  const selectedNode = useMemo(
    () => (selectedNodeId ? nodes.find((node) => node.id === selectedNodeId) ?? null : null),
    [nodes, selectedNodeId],
  )

  const { traversedEdgeKeys, traversedNodeIds } = useMemo(() => {
    const edgeKeys = new Set<string>()
    const nodeIds = new Set<string>()
    if (!solverResult) return { traversedEdgeKeys: edgeKeys, traversedNodeIds: nodeIds }

    for (let i = 0; i <= stepIndex; i += 1) {
      const step = solverResult.steps[i]
      if (!step) break
      nodeIds.add(step.currentNodeId)
      if (i < stepIndex && step.nextNodeId) {
        edgeKeys.add(edgeKey(step.currentNodeId, step.nextNodeId))
        nodeIds.add(step.nextNodeId)
      }
    }
    return { traversedEdgeKeys: edgeKeys, traversedNodeIds: nodeIds }
  }, [solverResult, stepIndex])

  useEffect(() => {
    if (!isPlaying || !solverResult) return
    const delay = Math.round(950 / speed)
    const timer = window.setInterval(() => {
      setStepIndex((current) => {
        if (current >= solverResult.steps.length - 1) {
          setIsPlaying(false)
          return current
        }
        return current + 1
      })
    }, delay)
    return () => window.clearInterval(timer)
  }, [isPlaying, solverResult, speed])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!solverResult) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }

      if (event.code === 'Space') {
        event.preventDefault()
        setIsPlaying((playing) => {
          if (!playing && stepIndex >= solverResult.steps.length - 1) {
            setStepIndex(0)
          }
          return !playing
        })
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setIsPlaying(false)
        setStepIndex((current) => Math.max(0, current - 1))
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        setIsPlaying(false)
        setStepIndex((current) => Math.min(solverResult.steps.length - 1, current + 1))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [solverResult, stepIndex])

  const clearSelectionState = useCallback(() => {
    setSelectedNodeId(null)
    setConnectSourceId(null)
    setNotice(null)
  }, [])

  const handleSelectMode = (nextMode: EditorMode) => {
    if (isPlayback) return
    setMode(nextMode)
    setConnectSourceId(null)
    if (nextMode !== 'move') {
      setSelectedNodeId(null)
    }
    setNotice(null)
  }

  const handleLoadPreset = (id: string) => {
    setSolverResult(null)
    setIsPlaying(false)
    setStepIndex(0)
    clearSelectionState()

    if (id === 'clear') {
      setPresetId('custom')
      setNodes([])
      setEdges([])
      setStartNodeId('')
      setMode('add')
      return
    }

    const next = clonePreset(id)
    setPresetId(id)
    setNodes(next.nodes)
    setEdges(next.edges)
    setStartNodeId(next.startNodeId)
    setObjective(next.objective)
    setMode('move')
  }

  const handleMoveNode = useCallback((nodeId: string, x: number, y: number) => {
    setPresetId('custom')
    setNodes((current) =>
      current.map((node) => (node.id === nodeId ? { ...node, x, y } : node)),
    )
  }, [])

  const handleCanvasAdd = useCallback(
    (x: number, y: number) => {
      if (nodes.length >= MAX_NODES) {
        setNotice(`Limit of ${MAX_NODES} nodes reached. Delete a node first.`)
        return
      }
      const label = getNextLabel(nodes)
      const id = `n-${label}-${Date.now().toString(36)}`
      const newNode: GraphNode = { id, label, value: 5, x, y }
      setNodes((current) => [...current, newNode])
      setPresetId('custom')
      setNotice(null)
      if (!startNodeId) {
        setStartNodeId(id)
      }
    },
    [nodes, startNodeId],
  )

  const handleNodeClick = useCallback(
    (nodeId: string) => {
      setNotice(null)
      if (mode === 'move') {
        setSelectedNodeId((current) => (current === nodeId ? null : nodeId))
        return
      }

      if (mode === 'start') {
        setStartNodeId(nodeId)
        setPresetId('custom')
        return
      }

      if (mode === 'delete') {
        setPresetId('custom')
        setNodes((current) => {
          const remaining = current.filter((node) => node.id !== nodeId)
          if (startNodeId === nodeId) {
            setStartNodeId(remaining[0]?.id ?? '')
          }
          return remaining
        })
        setEdges((current) =>
          current.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
        )
        if (selectedNodeId === nodeId) setSelectedNodeId(null)
        if (connectSourceId === nodeId) setConnectSourceId(null)
        return
      }

      if (mode === 'connect') {
        if (!connectSourceId) {
          setConnectSourceId(nodeId)
          return
        }
        if (connectSourceId === nodeId) {
          setConnectSourceId(null)
          return
        }

        const key = edgeKey(connectSourceId, nodeId)
        setEdges((current) => {
          const exists = current.some((edge) => edgeKey(edge.source, edge.target) === key)
          if (exists) {
            return current.filter((edge) => edgeKey(edge.source, edge.target) !== key)
          }
          edgeCounterRef.current += 1
          return [
            ...current,
            {
              id: `e-${edgeCounterRef.current}`,
              source: connectSourceId,
              target: nodeId,
            },
          ]
        })
        setPresetId('custom')
        setConnectSourceId(null)
      }
    },
    [connectSourceId, mode, selectedNodeId, startNodeId],
  )

  const handleEdgeClick = useCallback(
    (edgeId: string) => {
      if (mode !== 'delete' || isPlayback) return
      setEdges((current) => current.filter((edge) => edge.id !== edgeId))
      setPresetId('custom')
    },
    [isPlayback, mode],
  )

  const handleUpdateNodeValue = (value: number) => {
    if (!selectedNodeId || !Number.isFinite(value)) return
    setNodes((current) =>
      current.map((node) => (node.id === selectedNodeId ? { ...node, value } : node)),
    )
    setPresetId('custom')
  }

  const handleUpdateNodeLabel = (label: string) => {
    if (!selectedNodeId) return
    const trimmed = label.slice(0, 8)
    setNodes((current) =>
      current.map((node) => (node.id === selectedNodeId ? { ...node, label: trimmed } : node)),
    )
    setPresetId('custom')
  }

  const handleToggleConnection = (otherId: string) => {
    if (!selectedNodeId || selectedNodeId === otherId) return
    const key = edgeKey(selectedNodeId, otherId)
    setEdges((current) => {
      const exists = current.some((edge) => edgeKey(edge.source, edge.target) === key)
      if (exists) {
        return current.filter((edge) => edgeKey(edge.source, edge.target) !== key)
      }
      edgeCounterRef.current += 1
      return [
        ...current,
        {
          id: `e-${edgeCounterRef.current}`,
          source: selectedNodeId,
          target: otherId,
        },
      ]
    })
    setPresetId('custom')
  }

  const handleDeleteSelectedNode = () => {
    if (!selectedNodeId) return
    const targetId = selectedNodeId
    setNodes((current) => {
      const remaining = current.filter((node) => node.id !== targetId)
      if (startNodeId === targetId) {
        setStartNodeId(remaining[0]?.id ?? '')
      }
      return remaining
    })
    setEdges((current) =>
      current.filter((edge) => edge.source !== targetId && edge.target !== targetId),
    )
    setSelectedNodeId(null)
    setPresetId('custom')
  }

  const handleRunSearch = () => {
    if (nodes.length === 0 || !startNodeId) {
      setNotice('Add a node and set a start node first.')
      return
    }
    const result = solveHillClimbing(nodes, edges, startNodeId, {
      variant,
      objective,
      allowSideways,
      maxSidewaysSteps: MAX_SIDEWAYS_STEPS,
    })
    setSolverResult(result)
    setStepIndex(0)
    setIsPlaying(false)
    clearSelectionState()
    setMobileTab('run')
  }

  const handleEditGraph = () => {
    setSolverResult(null)
    setIsPlaying(false)
    setStepIndex(0)
  }

  const handleTogglePlay = () => {
    if (!solverResult) return
    if (!isPlaying && stepIndex >= solverResult.steps.length - 1) {
      setStepIndex(0)
    }
    setIsPlaying((playing) => !playing)
  }

  const handleStepBack = () => {
    if (!solverResult) return
    setIsPlaying(false)
    setStepIndex((current) => Math.max(0, current - 1))
  }

  const handleStepForward = () => {
    if (!solverResult) return
    setIsPlaying(false)
    setStepIndex((current) => Math.min(solverResult.steps.length - 1, current + 1))
  }

  const handleResetPlayback = () => {
    if (!solverResult) return
    setIsPlaying(false)
    setStepIndex(0)
  }

  const contextHint = useMemo(() => {
    if (notice) return notice
    if (activeStep && solverResult) {
      return `Step ${activeStep.stepIndex + 1}/${solverResult.steps.length} · ${activeStep.explanation}`
    }
    if (mode === 'move') return 'Drag to move. Tap node to edit value.'
    if (mode === 'add') return `Tap canvas to add node (${nodes.length}/${MAX_NODES}).`
    if (mode === 'connect') {
      return connectSourceId
        ? 'Tap second node to toggle edge.'
        : 'Tap first node to link.'
    }
    if (mode === 'start') return 'Tap a node to set start.'
    return 'Tap a node or edge to delete.'
  }, [activeStep, connectSourceId, mode, nodes.length, notice, solverResult])

  const tickerText = activeStep && solverResult
    ? `Step ${activeStep.stepIndex + 1}/${solverResult.steps.length} · ${activeStep.explanation}`
    : `${nodes.length} nodes · ${edges.length} edges · Ready to run`

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current)
      }
    }
  }, [])

  const handleShareLink = async () => {
    if (nodes.length === 0 || !startNodeId) {
      setNotice('Add a node and set a start node before sharing.')
      return
    }
    const encoded = encodeGraphState({
      nodes,
      edges,
      startNodeId,
      options: {
        variant,
        objective,
        allowSideways,
        maxSidewaysSteps: MAX_SIDEWAYS_STEPS,
      },
    })
    const url = `${window.location.origin}${window.location.pathname}?g=${encoded}#sandbox`
    try {
      await navigator.clipboard.writeText(url)
      setShareCopied(true)
      setNotice(null)
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current)
      shareTimerRef.current = window.setTimeout(() => setShareCopied(false), 2000)
    } catch {
      window.prompt('Copy share link:', url)
    }
  }

  const renderModeToolbar = (compact = false) => (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="inline-flex items-center gap-0.5 rounded-md border border-hairline bg-surface/95 p-0.5">
        {MODE_BUTTONS.map((btn) => {
          const isActive = !isPlayback && mode === btn.id
          return (
            <button
              key={btn.id}
              type="button"
              disabled={isPlayback}
              onClick={() => handleSelectMode(btn.id)}
              className={`min-h-[44px] cursor-pointer rounded-[5px] font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
                compact ? 'px-3 text-[13px]' : 'px-3 text-[13px]'
              } ${
                isActive
                  ? 'bg-accent-soft text-accent'
                  : 'text-muted hover:bg-subtle hover:text-primary'
              }`}
            >
              {btn.label}
            </button>
          )
        })}
      </div>

      <select
        aria-label="Graph preset"
        value={presetId}
        disabled={isPlayback}
        onChange={(event) => handleLoadPreset(event.target.value)}
        className="min-h-[44px] cursor-pointer rounded-md border border-hairline bg-surface px-3 text-[13px] font-medium text-primary disabled:cursor-not-allowed disabled:opacity-45"
      >
        {presetId === 'custom' && <option value="custom">Custom</option>}
        {GRAPH_PRESETS.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {preset.name}
          </option>
        ))}
        <option value="clear">Clear canvas</option>
      </select>

      <button
        type="button"
        disabled={nodes.length === 0 || !startNodeId}
        onClick={handleShareLink}
        className={`min-h-[44px] cursor-pointer rounded-md border px-3 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
          shareCopied
            ? 'border-positive bg-surface text-positive'
            : 'border-hairline bg-surface text-primary hover:bg-subtle'
        }`}
      >
        {shareCopied ? 'Link Copied' : 'Copy Share Link'}
      </button>
    </div>
  )

  const renderAlgorithmControls = () => (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-1 rounded-md border border-hairline bg-canvas p-0.5">
        <button
          type="button"
          disabled={isPlayback}
          onClick={() => setVariant('steepest')}
          className={`min-h-[44px] cursor-pointer rounded-[5px] px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
            variant === 'steepest'
              ? 'border border-hairline bg-surface text-accent'
              : 'border border-transparent text-muted hover:text-primary'
          }`}
        >
          Steepest-Ascent
        </button>
        <button
          type="button"
          disabled={isPlayback}
          onClick={() => setVariant('simple')}
          className={`min-h-[44px] cursor-pointer rounded-[5px] px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
            variant === 'simple'
              ? 'border border-hairline bg-surface text-accent'
              : 'border border-transparent text-muted hover:text-primary'
          }`}
        >
          Simple
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-md border border-hairline bg-canvas p-0.5">
        <button
          type="button"
          disabled={isPlayback}
          onClick={() => setObjective('maximize')}
          className={`min-h-[44px] cursor-pointer rounded-[5px] px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
            objective === 'maximize'
              ? 'border border-hairline bg-surface text-primary'
              : 'border border-transparent text-muted hover:text-primary'
          }`}
        >
          Maximize
        </button>
        <button
          type="button"
          disabled={isPlayback}
          onClick={() => setObjective('minimize')}
          className={`min-h-[44px] cursor-pointer rounded-[5px] px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
            objective === 'minimize'
              ? 'border border-hairline bg-surface text-primary'
              : 'border border-transparent text-muted hover:text-primary'
          }`}
        >
          Minimize
        </button>
      </div>

      <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-md border border-hairline bg-canvas px-3 py-2 text-xs">
        <span className="text-primary">Sideways Moves (max {MAX_SIDEWAYS_STEPS})</span>
        <input
          type="checkbox"
          checked={allowSideways}
          disabled={isPlayback}
          onChange={(event) => setAllowSideways(event.target.checked)}
          className="h-4 w-4 accent-[var(--accent)] disabled:cursor-not-allowed"
        />
      </label>

      {isPlayback ? (
        <button
          type="button"
          onClick={handleEditGraph}
          className="min-h-[44px] w-full cursor-pointer rounded-md border border-hairline bg-subtle px-3 py-2 text-xs font-semibold text-primary hover:bg-canvas"
        >
          Edit Graph
        </button>
      ) : (
        <button
          type="button"
          disabled={nodes.length === 0 || !startNodeId}
          onClick={handleRunSearch}
          className="min-h-[44px] w-full cursor-pointer rounded-md bg-accent px-3 py-2 text-xs font-semibold text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
        >
          Run Search
        </button>
      )}
    </div>
  )

  const renderPlaybackControls = () => (
    <div className="flex flex-col gap-2.5">
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          disabled={!isPlayback || stepIndex === 0}
          onClick={handleStepBack}
          aria-label="Step back"
          className="min-h-[44px] cursor-pointer rounded-md border border-hairline bg-canvas px-2 py-2 font-mono text-xs text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
        >
          Prev
        </button>
        <button
          type="button"
          disabled={!isPlayback}
          onClick={handleTogglePlay}
          className="min-h-[44px] cursor-pointer rounded-md bg-accent px-2 py-2 text-xs font-semibold text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isPlaying ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          disabled={!isPlayback || (solverResult !== null && stepIndex >= solverResult.steps.length - 1)}
          onClick={handleStepForward}
          aria-label="Step forward"
          className="min-h-[44px] cursor-pointer rounded-md border border-hairline bg-canvas px-2 py-2 font-mono text-xs text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
        <button
          type="button"
          disabled={!isPlayback}
          onClick={handleResetPlayback}
          className="min-h-[44px] cursor-pointer rounded-md border border-hairline bg-canvas px-2 py-2 font-mono text-xs text-muted hover:bg-subtle hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          Reset
        </button>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-muted">
          {solverResult
            ? `Step ${stepIndex + 1} / ${solverResult.steps.length}`
            : 'No active run'}
        </span>
        <div className="inline-flex items-center rounded-md border border-hairline bg-canvas p-0.5">
          {SPEED_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              disabled={!isPlayback}
              onClick={() => setSpeed(option)}
              className={`min-h-[44px] min-w-[44px] cursor-pointer rounded-[4px] px-2 font-mono text-[11px] disabled:cursor-not-allowed disabled:opacity-45 ${
                speed === option
                  ? 'bg-surface text-accent'
                  : 'text-muted hover:text-primary'
              }`}
            >
              {option}x
            </button>
          ))}
        </div>
      </div>
    </div>
  )

  const renderStepTrace = () => {
    if (!solverResult) {
      return (
        <div className="rounded-md border border-hairline bg-canvas p-3">
          <p className="font-mono text-xs text-muted">
            Click Run Search to record the step trace.
          </p>
        </div>
      )
    }

    return (
      <ol className="flex flex-col gap-1.5">
        {solverResult.steps.map((step) => {
          const isActive = step.stepIndex === stepIndex
          const meta = statusMeta(step.status)
          return (
            <li key={step.stepIndex}>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false)
                  setStepIndex(step.stepIndex)
                }}
                className={`w-full cursor-pointer rounded-md border p-2.5 text-left ${
                  isActive
                    ? 'border-accent bg-accent-soft'
                    : 'border-hairline bg-canvas hover:bg-subtle'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-primary">
                    #{step.stepIndex + 1}
                  </span>
                  <span className={`font-mono text-[10px] font-semibold tracking-[0.05em] ${meta.colorClass}`}>
                    {meta.label}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] leading-relaxed text-muted">
                  {step.explanation}
                </p>
              </button>
            </li>
          )
        })}
      </ol>
    )
  }

  const renderStepInspector = () => {
    if (!activeStep) return null
    return (
      <div className="mb-3 shrink-0 rounded-md border border-accent bg-surface p-3 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded border border-accent bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.04em] text-accent">
            {activeStep.reasoning.rule}
          </span>
          {activeStep.reasoning.delta !== null && (
            <span
              className={`font-mono text-[11px] font-semibold ${
                activeStep.reasoning.delta > 0
                  ? 'text-positive'
                  : activeStep.reasoning.delta < 0
                    ? 'text-danger'
                    : 'text-accent'
              }`}
            >
              Δ {activeStep.reasoning.delta > 0 ? `+${activeStep.reasoning.delta}` : activeStep.reasoning.delta}
            </span>
          )}
        </div>
        <p className="mt-2 font-mono text-[11px] leading-relaxed text-primary">
          {activeStep.reasoning.comparison}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          <strong className="text-primary">Why: </strong>
          {activeStep.reasoning.why}
        </p>
      </div>
    )
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
      <section
        aria-label="Graph workspace"
        className="topo-grid relative flex min-h-0 h-[58%] shrink-0 flex-col border-b border-hairline lg:h-auto lg:flex-1 lg:border-r lg:border-b-0"
      >
        <div className="pointer-events-none relative z-10 flex flex-col gap-1.5 border-b border-hairline bg-surface/60 p-2.5 lg:p-3.5">
          <div className="pointer-events-auto hidden w-full items-center justify-between gap-2 lg:flex">
            {renderModeToolbar()}
            {renderZoomControls()}
          </div>
          <div className="pointer-events-auto flex w-full items-center justify-between gap-2 lg:hidden">
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-hairline bg-surface px-2.5 py-1 font-mono text-[11px] text-accent">
                {isPlayback ? 'PLAYBACK' : mode.toUpperCase()}
              </span>
              {isPlayback && (
                <button
                  type="button"
                  onClick={handleEditGraph}
                  className="min-h-[44px] cursor-pointer rounded-md border border-hairline bg-surface px-3 text-xs font-medium text-primary"
                >
                  Edit Graph
                </button>
              )}
            </div>
            {renderZoomControls()}
          </div>
          <p className="max-w-xl truncate text-xs text-muted">{contextHint}</p>
        </div>

        <div className="relative min-h-0 flex-1 px-2 pb-2 lg:px-4 lg:pb-4">
          <GraphCanvas
            nodes={nodes}
            edges={edges}
            startNodeId={startNodeId}
            mode={mode}
            isPlayback={isPlayback}
            selectedNodeId={selectedNodeId}
            connectSourceId={connectSourceId}
            activeStep={activeStep}
            traversedEdgeKeys={traversedEdgeKeys}
            traversedNodeIds={traversedNodeIds}
            finalStatus={solverResult?.finalStatus ?? null}
            isFinalStep={isFinalStep}
            zoom={zoom}
            pan={pan}
            onViewChange={handleViewChange}
            onMoveNode={handleMoveNode}
            onNodeClick={handleNodeClick}
            onEdgeClick={handleEdgeClick}
            onCanvasAdd={handleCanvasAdd}
          />

          {selectedNode && !isPlayback && mode === 'move' && (
            <div className="absolute bottom-3 left-3 z-20 flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-2.5 rounded-lg border border-hairline bg-surface p-3 sm:left-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                    <span>Name</span>
                    <input
                      type="text"
                      aria-label="Node label"
                      value={selectedNode.label}
                      onChange={(event) => handleUpdateNodeLabel(event.target.value)}
                      className="min-h-[44px] w-20 rounded border border-hairline bg-canvas px-2 font-mono text-base font-semibold text-accent"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                    <span>Value</span>
                    <input
                      type="number"
                      aria-label={`Value for node ${selectedNode.label}`}
                      value={selectedNode.value}
                      onChange={(event) => handleUpdateNodeValue(Number(event.target.value))}
                      className="min-h-[44px] w-20 rounded border border-hairline bg-canvas px-2 text-center font-mono text-base font-semibold text-primary"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  aria-label="Close node editor"
                  onClick={() => setSelectedNodeId(null)}
                  className="min-h-[44px] cursor-pointer rounded px-3 text-xs font-medium text-muted hover:text-primary"
                >
                  Done
                </button>
              </div>

              {nodes.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[11px] text-muted">Links:</span>
                  {nodes
                    .filter((other) => other.id !== selectedNode.id)
                    .map((other) => {
                      const connected = edges.some(
                        (edge) =>
                          edgeKey(edge.source, edge.target) ===
                          edgeKey(selectedNode.id, other.id),
                      )
                      return (
                        <button
                          key={other.id}
                          type="button"
                          onClick={() => handleToggleConnection(other.id)}
                          className={`min-h-[44px] min-w-[44px] cursor-pointer rounded border px-2 font-mono text-xs font-medium ${
                            connected
                              ? 'border-accent bg-accent-soft text-accent'
                              : 'border-hairline bg-canvas text-muted hover:text-primary'
                          }`}
                        >
                          {other.label || '?'}
                        </button>
                      )
                    })}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-hairline pt-2">
                <button
                  type="button"
                  disabled={startNodeId === selectedNode.id}
                  onClick={() => {
                    setStartNodeId(selectedNode.id)
                    setPresetId('custom')
                  }}
                  className="min-h-[44px] cursor-pointer rounded border border-hairline bg-canvas px-3 text-xs font-medium text-primary hover:bg-subtle disabled:cursor-default disabled:opacity-50"
                >
                  {startNodeId === selectedNode.id ? 'Start Node' : 'Set as Start'}
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelectedNode}
                  className="min-h-[44px] cursor-pointer rounded border border-hairline bg-canvas px-3 text-xs font-medium text-danger hover:bg-subtle"
                >
                  Delete Node
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="flex h-[6%] min-h-[38px] shrink-0 items-center gap-2 border-b border-hairline bg-surface px-3 lg:hidden">
        <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
        <p className="truncate font-mono text-xs text-primary">{tickerText}</p>
      </div>

      <aside
        aria-label="Sandbox inspector"
        className="flex min-h-0 h-[36%] flex-col bg-surface lg:h-auto lg:w-[340px] lg:shrink-0"
      >
        <div
          role="tablist"
          aria-label="Inspector sections"
          className="grid shrink-0 grid-cols-3 border-b border-hairline bg-subtle/50 lg:hidden"
        >
          {DOCK_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mobileTab === tab.id}
              onClick={() => setMobileTab(tab.id)}
              className={`cursor-pointer border-b-2 py-2.5 text-xs font-medium ${
                mobileTab === tab.id
                  ? 'border-accent text-primary'
                  : 'border-transparent text-muted hover:text-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="hidden min-h-0 flex-1 flex-col overflow-hidden lg:flex">
          <section className="shrink-0 border-b border-hairline p-4">
            <h2 className="mb-3 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              Algorithm
            </h2>
            {renderAlgorithmControls()}
          </section>

          <section className="shrink-0 border-b border-hairline p-4">
            <h2 className="mb-3 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              Playback
            </h2>
            {renderPlaybackControls()}
          </section>

          <section className="flex min-h-0 flex-1 flex-col p-4">
            <div className="mb-3 flex shrink-0 items-center justify-between">
              <h2 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                Step Trace
              </h2>
              {solverResult && (
                <span className="font-mono text-[11px] text-muted">
                  {solverResult.totalEvaluations} evals
                </span>
              )}
            </div>
            {renderStepInspector()}
            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">{renderStepTrace()}</div>
          </section>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3.5 lg:hidden">
          {mobileTab === 'build' && (
            <div className="flex flex-col gap-3">
              <h2 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                Tools & Presets
              </h2>
              {renderModeToolbar(true)}
              <button
                type="button"
                disabled={nodes.length === 0 || !startNodeId || isPlayback}
                onClick={handleRunSearch}
                className="mt-1 min-h-[44px] w-full cursor-pointer rounded-md bg-accent px-3 py-2 text-xs font-semibold text-on-accent disabled:cursor-not-allowed disabled:opacity-45"
              >
                Run Search
              </button>
            </div>
          )}
          {mobileTab === 'run' && (
            <div className="flex flex-col gap-3">
              {renderAlgorithmControls()}
              <div className="border-t border-hairline pt-3">{renderPlaybackControls()}</div>
            </div>
          )}
          {mobileTab === 'steps' && (
            <div className="flex flex-col">
              {renderStepInspector()}
              {renderStepTrace()}
            </div>
          )}
        </div>
      </aside>
    </main>
  )
}
