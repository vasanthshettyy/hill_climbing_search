import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import type { AppView } from './TopBar'

export type TourMobileTab = 'build' | 'run' | 'steps'

export interface TourStep {
  id: string
  view: AppView
  mobileTab?: TourMobileTab
  desktopTarget?: string
  mobileTarget?: string
  badge: string
  title: string
  body: string
  tip?: string
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    view: 'learn',
    badge: 'WELCOME',
    title: 'Welcome to Contour',
    body: 'This website teaches Hill Climbing search in a simple, visual way. You can learn by playing, build your own graphs, and read the full guide in plain words.',
    tip: 'You can press Skip at the top right anytime, or tap the ? button in the header to watch this tour again.',
  },
  {
    id: 'top-tabs',
    view: 'learn',
    desktopTarget: '[data-tour="top-tabs"]',
    mobileTarget: '[data-tour="top-tabs"]',
    badge: 'TOP BAR',
    title: 'The 3 Main Pages',
    body: 'Learn gives you 3 short interactive lessons. Sandbox lets you build and test your own graphs. Guide explains how the algorithm works, its variants, and its pros and cons.',
  },
  {
    id: 'theme-and-help',
    view: 'learn',
    desktopTarget: '[data-tour="header-actions"]',
    mobileTarget: '[data-tour="header-actions"]',
    badge: 'TOP BAR',
    title: 'Tour Replay & Theme',
    body: 'Press the ? button anytime to restart this tutorial. Press the sun/moon button right next to it to switch between Dark and Light mode.',
  },
  {
    id: 'learn-tabs',
    view: 'learn',
    desktopTarget: '[data-tour="learn-tabs"]',
    mobileTarget: '[data-tour="learn-tabs"]',
    badge: 'LEARN PAGE',
    title: 'Pick a Lesson',
    body: 'Start with 01 Foggy Peak (basic uphill climbing), then 02 False Summit (getting stuck at a lower peak), then 03 Flat Ridge (crossing flat equal values). A green checkmark appears when you finish one.',
    tip: 'You can also tap Read Full Guide beside these tabs whenever you want theory.',
  },
  {
    id: 'learn-actions',
    view: 'learn',
    desktopTarget: '[data-tour="learn-actions"]',
    mobileTarget: '[data-tour="learn-actions"]',
    badge: 'LEARN PAGE',
    title: 'Lesson Buttons Explained',
    body: 'Moves counts how many steps you took. Next Step → lets the algorithm pick one move for you. Reset starts over. Reveal Graph lifts the fog so you can check if you truly found the tallest peak.',
    tip: 'In Lesson 2 you also get Random Restart to try a new slope. In Lesson 3 you can step straight across equal-value nodes to cross the flat ridge.',
  },
  {
    id: 'learn-stage',
    view: 'learn',
    desktopTarget: '[data-tour="learn-stage"]',
    mobileTarget: '[data-tour="learn-stage"]',
    badge: 'LEARN PAGE',
    title: 'Fog-of-War Climbing',
    body: 'Hidden stations show ? because Hill Climbing cannot see the whole map. You can only compare the dashed neighbors beside you (↑ higher, = equal, ↓ lower). Tapping a lower node warns you because the algorithm never goes downhill.',
    tip: 'On phone, pinch with two fingers to zoom in or drag to pan. On PC, scroll the mouse wheel to zoom.',
  },
  {
    id: 'learn-decision',
    view: 'learn',
    desktopTarget: '[data-tour="learn-decision"]',
    mobileTarget: '[data-tour="learn-decision"]',
    badge: 'LEARN PAGE',
    title: 'Live Decision Bar',
    body: 'Every time you move, get blocked, or stop at a peak, this bar explains in one plain line where you are, which neighbors you can see, and why that move happened.',
  },
  {
    id: 'sandbox-canvas',
    view: 'sandbox',
    mobileTab: 'build',
    desktopTarget: '[data-tour="sandbox-canvas"]',
    mobileTarget: '[data-tour="sandbox-canvas"]',
    badge: 'SANDBOX',
    title: 'Build & Edit Your Graph',
    body: 'Double-click (PC) or double-tap (phone) empty space to create a new node. Drag any node to move it around, and drag empty space to pan the view.',
    tip: 'Tap any node to edit its Name, Value, Links (connections), Set as Start, or Delete Node. On PC the editor floats inside the corner; on phone it opens cleanly below in the Build tab.',
  },
  {
    id: 'sandbox-undo',
    view: 'sandbox',
    mobileTab: 'build',
    desktopTarget: '[data-tour="sandbox-undo"]',
    mobileTarget: '[data-tour="sandbox-undo"]',
    badge: 'SANDBOX',
    title: 'Undo & Redo',
    body: 'Made a mistake? Use these round arrow buttons inside the top-right corner of the graph to undo or redo any change (add, move, rename, link, delete, or preset switch).',
    tip: 'On PC you can also press Ctrl+Z to undo and Ctrl+Y to redo.',
  },
  {
    id: 'sandbox-zoom',
    view: 'sandbox',
    mobileTab: 'build',
    desktopTarget: '[data-tour="sandbox-zoom"]',
    mobileTarget: '[data-tour="sandbox-zoom"]',
    badge: 'SANDBOX',
    title: 'Zoom Controls',
    body: 'Use − to zoom out, + to zoom in, and tap the % number in the middle to snap back to 100%.',
    tip: 'On phone you can also pinch with two fingers directly on the graph to zoom in and out.',
  },
  {
    id: 'sandbox-presets',
    view: 'sandbox',
    mobileTab: 'build',
    desktopTarget: '[data-tour="sandbox-presets"]',
    mobileTarget: '[data-tour="sandbox-presets-mobile"]',
    badge: 'SANDBOX',
    title: 'Presets, Share & Add Node',
    body: 'Pick a ready-made graph (Simple Climb, Local Max Trap, Flat Ridge) or choose Clear canvas to start blank. Copy Share Link / Share turns your custom graph into a URL anyone can open.',
    tip: 'On phone, the Build tab also has a quick + Add Node button and a Run Search button.',
  },
  {
    id: 'sandbox-resize',
    view: 'sandbox',
    mobileTab: 'build',
    desktopTarget: '[data-tour="sandbox-resize-desktop"]',
    mobileTarget: '[data-tour="sandbox-resize-mobile"]',
    badge: 'SANDBOX',
    title: 'Resize Your Workspace',
    body: 'Drag this divider bar to give more room to the graph while building, or more room to the controls and step explanations while reading results.',
  },
  {
    id: 'sandbox-run',
    view: 'sandbox',
    mobileTab: 'run',
    desktopTarget: '[data-tour="sandbox-run-desktop"]',
    mobileTarget: '[data-tour="sandbox-dock-mobile"]',
    badge: 'SANDBOX',
    title: 'Run Search & Playback',
    body: 'Press Run Search to lock your graph and run Hill Climbing. Then use Prev, Play/Pause, Next, Reset, and speed (0.5x, 1x, 2x) to watch every step. Press Edit Graph to unlock editing again.',
    tip: 'On PC, Space plays/pauses and the Left / Right arrow keys step backward and forward.',
  },
  {
    id: 'sandbox-trace',
    view: 'sandbox',
    mobileTab: 'steps',
    desktopTarget: '[data-tour="sandbox-trace-desktop"]',
    mobileTarget: '[data-tour="sandbox-dock-mobile"]',
    badge: 'SANDBOX',
    title: 'Step-by-Step Explanations',
    body: 'Each numbered box (#1, #2, #3...) explains only that step: its status tag, score change (Δ), checked neighbors, and Why it chose or stopped there. Tap any box to jump straight to that step.',
  },
  {
    id: 'guide-content',
    view: 'guide',
    desktopTarget: '[data-tour="guide-content"]',
    mobileTarget: '[data-tour="guide-content"]',
    badge: 'GUIDE PAGE',
    title: 'Full Theory & Examples',
    body: 'Scroll through the 4-Step Loop, a concrete Worked Example, a Variants Comparison table, and clear Advantages (+) and Disadvantages (−) in simple language.',
  },
  {
    id: 'finish',
    view: 'learn',
    badge: 'ALL SET',
    title: 'You Are Ready to Explore',
    body: 'Try Lesson 01 (Foggy Peak) first to feel how Hill Climbing thinks, then experiment with your own graphs in Sandbox. Remember you can press ? in the top bar anytime to replay this tour.',
  },
]

interface TourOverlayProps {
  isOpen: boolean
  stepIndex: number
  onStepChange: (nextIndex: number) => void
  onClose: () => void
  onNavigate: (view: AppView, mobileTab?: TourMobileTab) => void
}

interface RectBox {
  top: number
  left: number
  width: number
  height: number
}

function findVisibleRect(selector?: string): RectBox | null {
  if (!selector) return null
  const nodes = document.querySelectorAll(selector)
  for (const node of nodes) {
    const rect = node.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) {
      return {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      }
    }
  }
  return null
}

function getViewportSize() {
  return {
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }
}

export function TourOverlay({
  isOpen,
  stepIndex,
  onStepChange,
  onClose,
  onNavigate,
}: TourOverlayProps) {
  const [targetRect, setTargetRect] = useState<RectBox | null>(null)
  const [viewport, setViewport] = useState(getViewportSize)

  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0]
  const isFirst = stepIndex === 0
  const isLast = stepIndex === TOUR_STEPS.length - 1
  const isMobile = viewport.width < 640
  const isCompactLayout = viewport.width < 1024

  const measure = useCallback(() => {
    setViewport(getViewportSize())
    const selector = isCompactLayout ? step.mobileTarget : step.desktopTarget
    setTargetRect(findVisibleRect(selector))
  }, [isCompactLayout, step.desktopTarget, step.mobileTarget])

  useEffect(() => {
    if (!isOpen) return
    onNavigate(step.view, step.mobileTab)
  }, [isOpen, onNavigate, step.mobileTab, step.view])

  useLayoutEffect(() => {
    if (!isOpen) return
    measure()
    const raf1 = window.requestAnimationFrame(() => {
      measure()
      window.requestAnimationFrame(measure)
    })
    const timer = window.setTimeout(measure, 120)

    const handleResize = () => measure()
    window.addEventListener('resize', handleResize)
    window.addEventListener('scroll', handleResize, true)
    return () => {
      window.cancelAnimationFrame(raf1)
      window.clearTimeout(timer)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('scroll', handleResize, true)
    }
  }, [isOpen, measure, stepIndex])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        if (isLast) onClose()
        else onStepChange(stepIndex + 1)
      } else if (event.key === 'ArrowLeft' && !isFirst) {
        event.preventDefault()
        onStepChange(stepIndex - 1)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isFirst, isLast, isOpen, onClose, onStepChange, stepIndex])

  if (!isOpen) return null

  const pad = 6
  const spotStyle: React.CSSProperties | null = targetRect
    ? {
        top: Math.max(4, targetRect.top - pad),
        left: Math.max(4, targetRect.left - pad),
        width: Math.min(viewport.width - 8, targetRect.width + pad * 2),
        height: Math.min(viewport.height - 8, targetRect.height + pad * 2),
      }
    : null

  const cardWidth = Math.min(390, viewport.width - 24)
  let cardStyle: React.CSSProperties

  if (!targetRect) {
    cardStyle = {
      width: cardWidth,
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
    }
  } else if (isMobile) {
    const targetCenterY = targetRect.top + targetRect.height / 2
    const placeTop = targetCenterY > viewport.height * 0.52
    cardStyle = {
      left: 12,
      right: 12,
      ...(placeTop ? { top: 12 } : { bottom: 12 }),
    }
  } else {
    const estimatedCardHeight = 250
    const spaceBelow = viewport.height - (targetRect.top + targetRect.height) - 20
    const spaceAbove = targetRect.top - 20
    const targetCenterX = targetRect.left + targetRect.width / 2
    const clampedLeft = Math.min(
      viewport.width - cardWidth - 16,
      Math.max(16, Math.round(targetCenterX - cardWidth / 2)),
    )

    if (spaceBelow >= estimatedCardHeight) {
      cardStyle = {
        width: cardWidth,
        top: Math.round(targetRect.top + targetRect.height + 14),
        left: clampedLeft,
      }
    } else if (spaceAbove >= estimatedCardHeight) {
      cardStyle = {
        width: cardWidth,
        bottom: Math.round(viewport.height - targetRect.top + 14),
        left: clampedLeft,
      }
    } else {
      cardStyle = {
        width: cardWidth,
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      }
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Website tutorial: ${step.title}`}
      className="fixed inset-0 z-[10000]"
    >
      {spotStyle ? (
        <div
          aria-hidden="true"
          style={{
            ...spotStyle,
            boxShadow: '0 0 0 9999px oklch(10% 0.014 255 / 0.66)',
          }}
          className="pointer-events-none fixed rounded-lg border-2 border-accent"
        />
      ) : (
        <div
          aria-hidden="true"
          style={{ backgroundColor: 'oklch(10% 0.014 255 / 0.66)' }}
          className="fixed inset-0"
        />
      )}

      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={(event) => event.stopPropagation()}
      />

      <div
        style={cardStyle}
        className="shadow-soft fixed z-10 flex max-h-[calc(100svh-24px)] flex-col gap-3 overflow-y-auto rounded-xl border border-hairline bg-surface p-4 text-primary sm:p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="rounded border border-accent bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.06em] text-accent">
              {step.badge}
            </span>
            <span className="font-mono text-xs text-muted">
              {stepIndex + 1} / {TOUR_STEPS.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-8 shrink-0 cursor-pointer rounded-md border border-hairline bg-canvas px-3 text-xs font-medium text-muted hover:bg-subtle hover:text-primary"
          >
            Skip
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-base font-semibold tracking-[-0.015em] text-primary sm:text-[17px]">
            {step.title}
          </h2>
          <p className="text-sm leading-relaxed text-muted">{step.body}</p>
          {step.tip && (
            <p className="mt-1 rounded-md border border-hairline bg-canvas px-3 py-2 text-xs leading-relaxed text-primary">
              <strong className="text-accent">Tip: </strong>
              {step.tip}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-hairline pt-3">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onStepChange(stepIndex - 1)}
            className="h-9 cursor-pointer rounded-md border border-hairline bg-canvas px-3.5 text-xs font-medium text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
          >
            Back
          </button>

          <div className="hidden items-center gap-1 sm:flex" aria-hidden="true">
            {TOUR_STEPS.map((item, idx) => (
              <span
                key={item.id}
                className={`h-1.5 rounded-full transition-all duration-150 ${
                  idx === stepIndex ? 'w-4 bg-accent' : idx < stepIndex ? 'w-1.5 bg-accent/50' : 'w-1.5 bg-hairline'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (isLast) onClose()
              else onStepChange(stepIndex + 1)
            }}
            className="h-9 cursor-pointer rounded-md bg-accent px-4 text-xs font-semibold text-on-accent hover:opacity-90"
          >
            {isLast ? 'Finish' : isFirst ? 'Start Tour' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}

