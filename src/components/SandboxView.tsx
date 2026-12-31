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
import { GraphCanvas, type EditorMode, type StepPhase } from './GraphCanvas'

interface SandboxViewProps {
  initialSharedState?: SharedGraphState | null
  requestedMobileTab?: { tab: MobileDockTab; seq: number } | null
}

type MobileDockTab = 'build' | 'run' | 'steps'
type SpeedOption = 0.5 | 1 | 2

interface GraphSnapshot {
  nodes: GraphNode[]
  edges: GraphEdge[]
  startNodeId: string
}

const MAX_NODES = 25
const MAX_HISTORY = 40
const MAX_SIDEWAYS_STEPS = 3
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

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

export function SandboxView({
  initialSharedState = null,
  requestedMobileTab = null,
}: SandboxViewProps) {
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

  const [variant] = useState<AlgorithmVariant>(initial.variant)
  const [objective] = useState<ObjectiveMode>(initial.objective)
  const [allowSideways] = useState<boolean>(initial.allowSideways)

  const [solverResult, setSolverResult] = useState<SolverResult | null>(null)
  const [stepIndex, setStepIndex] = useState<number>(0)
  const [highestStepSeen, setHighestStepSeen] = useState<number>(0)
  const [stepPhase, setStepPhase] = useState<StepPhase>('decide')
  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [speed, setSpeed] = useState<SpeedOption>(1)
  const desktopTraceRef = useRef<HTMLDivElement | null>(null)
  const mobileDockScrollRef = useRef<HTMLDivElement | null>(null)
  const [mobileTab, setMobileTab] = useState<MobileDockTab>('build')

  useEffect(() => {
    if (requestedMobileTab) {
      setMobileTab(requestedMobileTab.tab)
    }
  }, [requestedMobileTab])
  const [zoom, setZoom] = useState<number>(1)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [past, setPast] = useState<GraphSnapshot[]>([])
  const [future, setFuture] = useState<GraphSnapshot[]>([])
  const [mobileCanvasPct, setMobileCanvasPct] = useState<number>(54)
  const [desktopRailWidth, setDesktopRailWidth] = useState<number>(340)
  const mainRef = useRef<HTMLElement | null>(null)
  const resizeRef = useRef<{
    axis: 'row' | 'col'
    pointerId: number
    startPos: number
    startValue: number
  } | null>(null)

  const recordHistory = useCallback(() => {
    const snapshot: GraphSnapshot = {
      nodes: nodes.map((node) => ({ ...node })),
      edges: edges.map((edge) => ({ ...edge })),
      startNodeId,
    }
    setPast((current) => [...current.slice(-(MAX_HISTORY - 1)), snapshot])
    setFuture([])
  }, [edges, nodes, startNodeId])

  const handleUndo = useCallback(() => {
    if (solverResult !== null || past.length === 0) return
    const previous = past[past.length - 1]
    const currentSnapshot: GraphSnapshot = {
      nodes: nodes.map((node) => ({ ...node })),
      edges: edges.map((edge) => ({ ...edge })),
      startNodeId,
    }
    setPast((current) => current.slice(0, -1))
    setFuture((current) => [currentSnapshot, ...current].slice(0, MAX_HISTORY))
    setNodes(previous.nodes)
    setEdges(previous.edges)
    setStartNodeId(previous.startNodeId)
    setPresetId('custom')
    setSelectedNodeId(null)
    setConnectSourceId(null)
  }, [edges, nodes, past, solverResult, startNodeId])

  const handleRedo = useCallback(() => {
    if (solverResult !== null || future.length === 0) return
    const next = future[0]
    const currentSnapshot: GraphSnapshot = {
      nodes: nodes.map((node) => ({ ...node })),
      edges: edges.map((edge) => ({ ...edge })),
      startNodeId,
    }
    setFuture((current) => current.slice(1))
    setPast((current) => [...current.slice(-(MAX_HISTORY - 1)), currentSnapshot])
    setNodes(next.nodes)
    setEdges(next.edges)
    setStartNodeId(next.startNodeId)
    setPresetId('custom')
    setSelectedNodeId(null)
    setConnectSourceId(null)
  }, [edges, future, nodes, solverResult, startNodeId])

  const startResize = (axis: 'row' | 'col', event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    resizeRef.current = {
      axis,
      pointerId: event.pointerId,
      startPos: axis === 'row' ? event.clientY : event.clientX,
      startValue: axis === 'row' ? mobileCanvasPct : desktopRailWidth,
    }
  }

  const moveResize = (event: React.PointerEvent<HTMLDivElement>) => {
    const active = resizeRef.current
    if (!active || active.pointerId !== event.pointerId) return
    if (active.axis === 'row') {
      const totalH = mainRef.current?.getBoundingClientRect().height ?? window.innerHeight
      const deltaPct = ((event.clientY - active.startPos) / Math.max(totalH, 1)) * 100
      setMobileCanvasPct(Math.min(74, Math.max(24, Number((active.startValue + deltaPct).toFixed(1)))))
    } else {
      const deltaX = active.startPos - event.clientX
      setDesktopRailWidth(Math.min(540, Math.max(260, Math.round(active.startValue + deltaX))))
    }
  }

  const endResize = (event: React.PointerEvent<HTMLDivElement>) => {
    const active = resizeRef.current
    if (!active || active.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    resizeRef.current = null
  }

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
        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded bg-canvas font-mono text-sm font-semibold text-primary hover:bg-subtle"
      >
        −
      </button>
      <button
        type="button"
        aria-label="Reset zoom"
        onClick={handleResetView}
        className="h-7 cursor-pointer rounded bg-canvas px-1.5 font-mono text-[11px] font-medium text-muted hover:bg-subtle hover:text-primary"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        aria-label="Zoom in"
        onClick={() => applyZoomStep(1.18)}
        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded bg-canvas font-mono text-sm font-semibold text-primary hover:bg-subtle"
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
    const step = solverResult.steps[stepIndex]
    if (!step) {
      setIsPlaying(false)
      return
    }

    if (stepPhase === 'scan') {
      const timer = window.setTimeout(() => {
        setStepPhase('decide')
      }, Math.round(780 / speed))
      return () => window.clearTimeout(timer)
    }

    if (stepPhase === 'decide') {
      if (!step.nextNodeId || stepIndex >= solverResult.steps.length - 1) {
        setIsPlaying(false)
        return
      }
      const timer = window.setTimeout(() => {
        setStepPhase('move')
      }, Math.round(1050 / speed))
      return () => window.clearTimeout(timer)
    }

    const timer = window.setTimeout(() => {
      const nextIndex = Math.min(solverResult.steps.length - 1, stepIndex + 1)
      setStepIndex(nextIndex)
      setHighestStepSeen((current) => Math.max(current, nextIndex))
      setStepPhase('scan')
    }, Math.round(640 / speed))
    return () => window.clearTimeout(timer)
  }, [isPlaying, solverResult, speed, stepIndex, stepPhase])

  useEffect(() => {
    if (!solverResult) return
    const containers = [desktopTraceRef.current, mobileDockScrollRef.current]
    for (const container of containers) {
      if (!container || container.offsetParent === null) continue
      const activeEl = container.querySelector<HTMLElement>(`[data-step-item="${stepIndex}"]`)
      if (!activeEl) continue
      const containerRect = container.getBoundingClientRect()
      const activeRect = activeEl.getBoundingClientRect()
      const top = activeRect.top - containerRect.top + container.scrollTop
      const bottom = top + activeRect.height
      if (bottom > container.scrollTop + container.clientHeight) {
        container.scrollTo({
          top: bottom - container.clientHeight + 8,
          behavior: 'smooth',
        })
      } else if (top < container.scrollTop) {
        container.scrollTo({
          top: Math.max(0, top - 8),
          behavior: 'smooth',
        })
      }
    }
  }, [solverResult, stepIndex, mobileTab])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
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

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        if (isPlayback) return
        event.preventDefault()
        if (event.shiftKey) handleRedo()
        else handleUndo()
        return
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        if (isPlayback) return
        event.preventDefault()
        handleRedo()
        return
      }

      if (!solverResult) return

      if (event.code === 'Space') {
        event.preventDefault()
        setIsPlaying((playing) => {
          if (!playing) {
            if (stepIndex >= solverResult.steps.length - 1) {
              setStepIndex(0)
              setHighestStepSeen(0)
            }
            setStepPhase('scan')
          } else {
            setStepPhase('decide')
          }
          return !playing
        })
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setIsPlaying(false)
        setStepPhase('decide')
        setStepIndex((current) => Math.max(0, current - 1))
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        setIsPlaying(false)
        setStepPhase('decide')
        setStepIndex((current) => {
          const next = Math.min(solverResult.steps.length - 1, current + 1)
          setHighestStepSeen((prev) => Math.max(prev, next))
          return next
        })
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleRedo, handleUndo, isPlayback, solverResult, stepIndex])

  const clearSelectionState = useCallback(() => {
    setSelectedNodeId(null)
    setConnectSourceId(null)
    setNotice(null)
  }, [])

  const handleLoadPreset = (id: string) => {
    recordHistory()
    setSolverResult(null)
    setIsPlaying(false)
    setStepIndex(0)
    clearSelectionState()

    if (id === 'clear') {
      setPresetId('custom')
      setNodes([])
      setEdges([])
      setStartNodeId('')
      setMode('move')
      return
    }

    const next = clonePreset(id)
    setPresetId(id)
    setNodes(next.nodes)
    setEdges(next.edges)
    setStartNodeId(next.startNodeId)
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
      recordHistory()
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
    [nodes, recordHistory, startNodeId],
  )

  const handleNodeClick = useCallback(
    (nodeId: string) => {
      setNotice(null)
      if (mode === 'move') {
        setSelectedNodeId((current) => {
          const next = current === nodeId ? null : nodeId
          if (next) setMobileTab('build')
          return next
        })
        return
      }

      if (mode === 'start') {
        recordHistory()
        setStartNodeId(nodeId)
        setPresetId('custom')
        return
      }

      if (mode === 'delete') {
        recordHistory()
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

        recordHistory()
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
    [connectSourceId, mode, recordHistory, selectedNodeId, startNodeId],
  )

  const handleEdgeClick = useCallback(
    (edgeId: string) => {
      if (mode !== 'delete' || isPlayback) return
      recordHistory()
      setEdges((current) => current.filter((edge) => edge.id !== edgeId))
      setPresetId('custom')
    },
    [isPlayback, mode, recordHistory],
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
    recordHistory()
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
    recordHistory()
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
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setSolverResult(result)
    setStepIndex(0)
    setHighestStepSeen(0)
    setStepPhase(reduceMotion ? 'decide' : 'scan')
    setIsPlaying(!reduceMotion)
    clearSelectionState()
    setMobileTab('steps')
  }

  const handleEditGraph = () => {
    setSolverResult(null)
    setIsPlaying(false)
    setStepPhase('decide')
    setStepIndex(0)
    setHighestStepSeen(0)
  }

  const handleSkipToAnswer = () => {
    if (!solverResult) return
    const lastIndex = solverResult.steps.length - 1
    setIsPlaying(false)
    setStepPhase('decide')
    setStepIndex(lastIndex)
    setHighestStepSeen(lastIndex)
  }

  const handleTogglePlay = () => {
    if (!solverResult) return
    if (!isPlaying) {
      if (stepIndex >= solverResult.steps.length - 1) {
        setStepIndex(0)
        setHighestStepSeen(0)
      }
      setStepPhase('scan')
      setIsPlaying(true)
    } else {
      setIsPlaying(false)
      setStepPhase('decide')
    }
  }

  const handleStepBack = () => {
    if (!solverResult) return
    setIsPlaying(false)
    setStepPhase('decide')
    setStepIndex((current) => Math.max(0, current - 1))
  }

  const handleStepForward = () => {
    if (!solverResult) return
    setIsPlaying(false)
    setStepPhase('decide')
    setStepIndex((current) => {
      const next = Math.min(solverResult.steps.length - 1, current + 1)
      setHighestStepSeen((prev) => Math.max(prev, next))
      return next
    })
  }

  const handleResetPlayback = () => {
    if (!solverResult) return
    setIsPlaying(false)
    setStepPhase('decide')
    setStepIndex(0)
  }

  const contextHint = useMemo(() => {
    if (notice) return notice
    if (activeStep && solverResult) {
      return `Step ${activeStep.stepIndex + 1}/${solverResult.steps.length} · ${activeStep.explanation}`
    }
    return 'Double-click/tap to add. Drag to move. Tap node to edit.'
  }, [activeStep, notice, solverResult])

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

  const renderPresetActions = () => (
    <div className="flex flex-wrap items-center gap-1.5">
      <select
        aria-label="Graph preset"
        value={presetId}
        disabled={isPlayback}
        onChange={(event) => handleLoadPreset(event.target.value)}
        className="h-8 cursor-pointer rounded-md border border-hairline bg-surface px-2.5 text-xs font-medium text-primary disabled:cursor-not-allowed disabled:opacity-45"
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
        className={`h-8 cursor-pointer rounded-md border px-2.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
          shareCopied
            ? 'border-positive bg-surface text-positive'
            : 'border-hairline bg-surface text-primary hover:bg-subtle'
        }`}
      >
        {shareCopied ? 'Link Copied' : 'Copy Share Link'}
      </button>
    </div>
  )

  const renderUndoRedoButtons = () => (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        disabled={isPlayback || past.length === 0}
        onClick={handleUndo}
        title="Undo (Ctrl+Z)"
        aria-label="Undo"
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-surface/95 text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M9 14L4 9L9 4"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M20 20v-7a4 4 0 0 0-4-4H4"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <button
        type="button"
        disabled={isPlayback || future.length === 0}
        onClick={handleRedo}
        title="Redo (Ctrl+Y)"
        aria-label="Redo"
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-surface/95 text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M15 14L20 9L15 4"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4 20v-7a4 4 0 0 1 4-4h12"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  )

  const renderAlgorithmControls = () => (
    <div className="flex flex-col gap-2">
      {isPlayback ? (
        <button
          type="button"
          onClick={handleEditGraph}
          className="h-8 w-full cursor-pointer rounded-md border border-hairline bg-subtle px-3 text-xs font-semibold text-primary hover:bg-canvas"
        >
          Edit Graph
        </button>
      ) : (
        <button
          type="button"
          disabled={nodes.length === 0 || !startNodeId}
          onClick={handleRunSearch}
          className="h-8 w-full cursor-pointer rounded-md bg-accent px-3 text-xs font-semibold text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
        >
          Run Search
        </button>
      )}
    </div>
  )

  const renderPlaybackControls = () => (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          disabled={!isPlayback || stepIndex === 0}
          onClick={handleStepBack}
          aria-label="Step back"
          className="h-8 cursor-pointer rounded-md border border-hairline bg-canvas px-2 font-mono text-xs text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
        >
          Prev
        </button>
        <button
          type="button"
          disabled={!isPlayback}
          onClick={handleTogglePlay}
          className="h-8 cursor-pointer rounded-md bg-accent px-2 text-xs font-semibold text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isPlaying ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          disabled={!isPlayback || (solverResult !== null && stepIndex >= solverResult.steps.length - 1)}
          onClick={handleStepForward}
          aria-label="Step forward"
          className="h-8 cursor-pointer rounded-md border border-hairline bg-canvas px-2 font-mono text-xs text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
        <button
          type="button"
          disabled={!isPlayback}
          onClick={handleResetPlayback}
          className="h-8 cursor-pointer rounded-md border border-hairline bg-canvas px-2 font-mono text-xs text-muted hover:bg-subtle hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          Reset
        </button>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-muted">
          {solverResult
            ? `Step ${stepIndex + 1} / ${solverResult.steps.length}${
                isPlaying
                  ? stepPhase === 'scan'
                    ? ' · Scanning'
                    : stepPhase === 'move'
                      ? ' · Moving'
                      : ' · Choosing'
                  : isFinalStep
                    ? ' · Done'
                    : ''
              }`
            : 'No active run'}
        </span>
        <div className="inline-flex items-center rounded-md border border-hairline bg-canvas p-0.5">
          {SPEED_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              disabled={!isPlayback}
              onClick={() => setSpeed(option)}
              className={`h-6 cursor-pointer rounded-[4px] px-2 font-mono text-[11px] disabled:cursor-not-allowed disabled:opacity-45 ${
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

      {isPlayback && !isFinalStep && (
        <button
          type="button"
          onClick={handleSkipToAnswer}
          className="h-8 w-full cursor-pointer rounded-md border border-accent bg-accent-soft px-3 text-xs font-semibold text-accent hover:opacity-90"
        >
          Skip to Answer
        </button>
      )}
    </div>
  )

  const renderStepTrace = () => {
    if (!solverResult) {
      return (
        <div className="rounded-md border border-hairline bg-canvas p-3">
          <p className="font-mono text-xs text-muted">
            Click Run Search to animate each step and record explanations.
          </p>
        </div>
      )
    }

    const visibleCount = Math.min(
      solverResult.steps.length,
      Math.max(highestStepSeen, stepIndex) + 1,
    )
    const visibleSteps = solverResult.steps.slice(0, visibleCount)
    const hasHiddenSteps = visibleCount < solverResult.steps.length

    return (
      <div className="flex flex-col gap-2">
        <ol className="flex flex-col gap-2">
          {visibleSteps.map((step) => {
            const isActive = step.stepIndex === stepIndex
            const meta = statusMeta(step.status)
            return (
              <li
                key={step.stepIndex}
                data-step-item={step.stepIndex}
                className="hc-step-in min-w-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false)
                    setStepPhase('decide')
                    setStepIndex(step.stepIndex)
                  }}
                  style={{ whiteSpace: 'normal' }}
                  className={`relative w-full min-w-0 cursor-pointer overflow-hidden rounded-md border p-2.5 text-left whitespace-normal ${
                    isActive
                      ? 'border-accent bg-accent-soft'
                      : 'border-hairline bg-canvas hover:bg-subtle'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-primary">
                        #{step.stepIndex + 1}
                      </span>
                      <span className={`font-mono text-[10px] font-semibold tracking-[0.05em] ${meta.colorClass}`}>
                        {meta.label}
                      </span>
                    </div>
                    {step.reasoning.delta !== null && (
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          step.reasoning.delta > 0
                            ? 'text-positive'
                            : step.reasoning.delta < 0
                              ? 'text-danger'
                              : 'text-accent'
                        }`}
                      >
                        Δ {step.reasoning.delta > 0 ? `+${step.reasoning.delta}` : step.reasoning.delta}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-primary">
                    {step.reasoning.comparison}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    <strong className="text-primary">Why: </strong>
                    {step.reasoning.why}
                  </p>
                  {isActive && isPlaying && (
                    <span
                      key={`phase-${step.stepIndex}-${stepPhase}-${speed}`}
                      aria-hidden="true"
                      className="hc-phase-bar absolute right-0 bottom-0 left-0 h-0.5 bg-accent"
                      style={
                        {
                          '--hc-phase-ms': `${Math.round(
                            (stepPhase === 'scan' ? 780 : stepPhase === 'decide' ? 1050 : 640) / speed,
                          )}ms`,
                        } as React.CSSProperties
                      }
                    />
                  )}
                </button>
              </li>
            )
          })}
        </ol>

        {hasHiddenSteps && (
          <div className="flex items-center justify-between gap-2 rounded-md border border-dashed border-hairline bg-canvas px-2.5 py-2">
            <span className="font-mono text-[11px] text-muted">
              Showing {visibleCount} of {solverResult.steps.length} steps
            </span>
            <button
              type="button"
              onClick={handleSkipToAnswer}
              className="h-7 cursor-pointer rounded border border-accent bg-accent-soft px-2 text-[11px] font-semibold text-accent hover:opacity-90"
            >
              Skip
            </button>
          </div>
        )}
      </div>
    )
  }

  const renderNodeEditor = () => {
    if (!selectedNode || isPlayback || mode !== 'move') return null
    return (
      <>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
              <span>Name</span>
              <input
                type="text"
                aria-label="Node label"
                value={selectedNode.label}
                onFocus={recordHistory}
                onChange={(event) => handleUpdateNodeLabel(event.target.value)}
                className="h-7 w-14 rounded border border-hairline bg-canvas px-2 font-mono text-xs font-semibold text-accent"
              />
            </label>
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
              <span>Value</span>
              <input
                type="number"
                aria-label={`Value for node ${selectedNode.label}`}
                value={selectedNode.value}
                onFocus={recordHistory}
                onChange={(event) => handleUpdateNodeValue(Number(event.target.value))}
                className="h-7 w-14 rounded border border-hairline bg-canvas px-1.5 text-center font-mono text-xs font-semibold text-primary"
              />
            </label>
          </div>

          <button
            type="button"
            aria-label="Close node editor"
            onClick={() => setSelectedNodeId(null)}
            className="cursor-pointer rounded px-2 py-1 text-xs font-medium text-muted hover:text-primary"
          >
            Done
          </button>
        </div>

        {nodes.length > 1 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-mono text-[11px] text-muted">Links:</span>
            {nodes
              .filter((other) => other.id !== selectedNode.id)
              .map((other) => {
                const connected = edges.some(
                  (edge) =>
                    edgeKey(edge.source, edge.target) === edgeKey(selectedNode.id, other.id),
                )
                return (
                  <button
                    key={other.id}
                    type="button"
                    onClick={() => handleToggleConnection(other.id)}
                    className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-xs font-medium ${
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
              recordHistory()
              setStartNodeId(selectedNode.id)
              setPresetId('custom')
            }}
            className="h-7 cursor-pointer rounded border border-hairline bg-canvas px-2.5 text-xs font-medium text-primary hover:bg-subtle disabled:cursor-default disabled:opacity-50"
          >
            {startNodeId === selectedNode.id ? 'Start Node' : 'Set as Start'}
          </button>
          <button
            type="button"
            onClick={handleDeleteSelectedNode}
            className="h-7 cursor-pointer rounded border border-hairline bg-canvas px-2.5 text-xs font-medium text-danger hover:bg-subtle"
          >
            Delete Node
          </button>
        </div>
      </>
    )
  }

  return (
    <main
      ref={mainRef}
      style={
        {
          '--mobile-canvas-h': `${mobileCanvasPct}%`,
          '--rail-w': `${desktopRailWidth}px`,
        } as React.CSSProperties
      }
      className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row"
    >
      <section
        aria-label="Graph workspace"
        className="topo-grid relative flex min-h-0 h-[var(--mobile-canvas-h)] shrink-0 flex-col border-b border-hairline lg:h-auto lg:flex-1 lg:border-b-0"
      >
        <div className="pointer-events-none relative z-10 hidden items-start justify-between gap-3 border-b border-hairline bg-surface/60 px-3.5 py-2 lg:flex">
          <div data-tour="sandbox-presets" className="pointer-events-auto shrink-0">{renderPresetActions()}</div>
          <p className="min-w-0 text-right text-xs leading-relaxed break-words text-muted">{contextHint}</p>
        </div>

        <div data-tour="sandbox-canvas" className="relative min-h-0 flex-1 px-2 pb-2 lg:px-4 lg:pb-4">
          <div data-tour="sandbox-undo" className="pointer-events-auto absolute top-2.5 right-2.5 z-20 lg:top-3 lg:right-3">
            {renderUndoRedoButtons()}
          </div>

          <GraphCanvas
            nodes={nodes}
            edges={edges}
            startNodeId={startNodeId}
            mode={mode}
            isPlayback={isPlayback}
            selectedNodeId={selectedNodeId}
            connectSourceId={connectSourceId}
            activeStep={activeStep}
            stepPhase={stepPhase}
            moveDurationMs={isPlaying ? Math.round(600 / speed) : 360}
            scanDurationMs={Math.round(480 / speed)}
            traversedEdgeKeys={traversedEdgeKeys}
            traversedNodeIds={traversedNodeIds}
            finalStatus={solverResult?.finalStatus ?? null}
            isFinalStep={isFinalStep}
            zoom={zoom}
            pan={pan}
            onViewChange={handleViewChange}
            onMoveStart={recordHistory}
            onMoveNode={handleMoveNode}
            onNodeClick={handleNodeClick}
            onEdgeClick={handleEdgeClick}
            onCanvasAdd={handleCanvasAdd}
          />

          <div data-tour="sandbox-zoom" className="pointer-events-auto absolute right-2.5 bottom-2.5 z-20 lg:right-3 lg:bottom-3">
            {renderZoomControls()}
          </div>

          {selectedNode && !isPlayback && mode === 'move' && (
            <div className="absolute bottom-3 left-4 z-20 hidden w-full max-w-sm flex-col gap-2.5 rounded-lg border border-hairline bg-surface p-3 lg:flex">
              {renderNodeEditor()}
            </div>
          )}
        </div>
      </section>

      <div
        data-tour="sandbox-resize-mobile"
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize graph and bottom panel"
        onPointerDown={(event) => startResize('row', event)}
        onPointerMove={moveResize}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        className="flex h-4 shrink-0 cursor-row-resize touch-none items-center justify-center border-b border-hairline bg-subtle/60 hover:bg-subtle lg:hidden"
      >
        <span aria-hidden="true" className="h-1 w-10 rounded-full bg-muted/60" />
      </div>

      <div className="flex min-h-[36px] shrink-0 items-start justify-between gap-2 border-b border-hairline bg-surface px-3 py-2 lg:hidden">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
          <p className="min-w-0 flex-1 font-mono text-xs leading-relaxed break-words text-primary">
            {tickerText}
          </p>
        </div>
        {isPlayback && !isFinalStep && (
          <button
            type="button"
            onClick={handleSkipToAnswer}
            className="h-7 shrink-0 cursor-pointer rounded border border-accent bg-accent-soft px-2.5 text-[11px] font-semibold text-accent"
          >
            Skip
          </button>
        )}
      </div>

      <div
        data-tour="sandbox-resize-desktop"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize inspector sidebar"
        onPointerDown={(event) => startResize('col', event)}
        onPointerMove={moveResize}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        className="hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center border-r border-l border-hairline bg-canvas hover:bg-accent/30 lg:flex"
      >
        <span aria-hidden="true" className="h-10 w-0.5 rounded-full bg-muted/50" />
      </div>

      <aside
        data-tour="sandbox-dock-mobile"
        aria-label="Sandbox inspector"
        className="flex min-h-0 flex-1 flex-col bg-surface lg:h-auto lg:w-[var(--rail-w)] lg:flex-none lg:shrink-0"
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
          <div data-tour="sandbox-run-desktop" className="shrink-0">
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
          </div>

          <section data-tour="sandbox-trace-desktop" className="flex min-h-0 flex-1 flex-col p-4">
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
            <div
              ref={desktopTraceRef}
              className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto pr-0.5"
            >
              {renderStepTrace()}
            </div>
          </section>
        </div>

        <div
          ref={mobileDockScrollRef}
          className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-3 lg:hidden"
        >
          {mobileTab === 'build' && (
            <div data-tour="sandbox-presets-mobile" className="flex flex-col gap-2.5">
              {selectedNode && !isPlayback && mode === 'move' ? (
                <div className="flex flex-col gap-2.5 rounded-lg border border-hairline bg-canvas p-2.5">
                  {renderNodeEditor()}
                </div>
              ) : (
                <>
                  <p className="text-[11px] text-muted">{contextHint}</p>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <select
                      aria-label="Graph preset"
                      value={presetId}
                      disabled={isPlayback}
                      onChange={(event) => handleLoadPreset(event.target.value)}
                      className="h-8 min-w-0 cursor-pointer rounded-md border border-hairline bg-canvas px-2.5 text-xs font-medium text-primary disabled:cursor-not-allowed disabled:opacity-45"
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
                      className={`h-8 cursor-pointer rounded-md border px-2.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
                        shareCopied
                          ? 'border-positive bg-canvas text-positive'
                          : 'border-hairline bg-canvas text-primary hover:bg-subtle'
                      }`}
                    >
                      {shareCopied ? 'Copied' : 'Share'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isPlayback}
                      onClick={() =>
                        handleCanvasAdd(
                          Math.round(300 + (nodes.length * 47) % 420),
                          Math.round(180 + (nodes.length * 37) % 240),
                        )
                      }
                      className="h-8 cursor-pointer rounded-md border border-hairline bg-canvas px-3 text-xs font-medium text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      + Add Node
                    </button>
                    {isPlayback ? (
                      <button
                        type="button"
                        onClick={handleEditGraph}
                        className="h-8 cursor-pointer rounded-md border border-hairline bg-subtle px-3 text-xs font-semibold text-primary"
                      >
                        Edit Graph
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={nodes.length === 0 || !startNodeId}
                        onClick={handleRunSearch}
                        className="h-8 cursor-pointer rounded-md bg-accent px-3 text-xs font-semibold text-on-accent disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Run Search
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
          {mobileTab === 'run' && (
            <div className="flex flex-col gap-3">
              {renderAlgorithmControls()}
              <div className="border-t border-hairline pt-3">{renderPlaybackControls()}</div>
            </div>
          )}
          {mobileTab === 'steps' && renderStepTrace()}
        </div>
      </aside>
    </main>
  )
}
