import { useCallback, useEffect, useMemo, useState } from 'react'
import { GuideView } from './components/GuideView'
import { LearnView } from './components/LearnView'
import { SandboxView } from './components/SandboxView'
import { TopBar, type AppView } from './components/TopBar'
import { TourOverlay, type TourMobileTab } from './components/TourOverlay'
import { decodeGraphState } from './engine/graphShare'
import { useTheme } from './hooks/useTheme'

const TOUR_STORAGE_KEY = 'hill-climbing-tour-done'

function shouldAutoOpenTour(): boolean {
  try {
    return localStorage.getItem(TOUR_STORAGE_KEY) !== '1'
  } catch {
    return false
  }
}

function parseHashView(): AppView {
  if (window.location.hash === '#learn') return 'learn'
  if (window.location.hash === '#guide') return 'guide'
  return 'sandbox'
}

function readSharedFromUrl() {
  const param = new URLSearchParams(window.location.search).get('g')
  return param ? decodeGraphState(param) : null
}

export default function App() {
  const sharedState = useMemo(readSharedFromUrl, [])
  const [activeView, setActiveView] = useState<AppView>(() =>
    sharedState ? 'sandbox' : parseHashView(),
  )
  const [isTourOpen, setIsTourOpen] = useState<boolean>(() =>
    sharedState ? false : shouldAutoOpenTour(),
  )
  const [tourStepIndex, setTourStepIndex] = useState<number>(0)
  const [tourMobileTab, setTourMobileTab] = useState<{
    tab: TourMobileTab
    seq: number
  } | null>(null)
  const { theme, toggleTheme } = useTheme()

  useEffect(() => {
    if (sharedState) {
      if (window.location.hash !== '#sandbox') {
        window.location.replace(`${window.location.search}#sandbox`)
      }
    } else if (
      window.location.hash !== '#learn' &&
      window.location.hash !== '#guide' &&
      window.location.hash !== '#sandbox'
    ) {
      window.location.replace('#sandbox')
    }

    const handleHashChange = () => {
      setActiveView(parseHashView())
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [sharedState])

  const handleSelectView = useCallback((view: AppView) => {
    const nextHash = `#${view}`
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash
    }
    setActiveView(view)
  }, [])

  const handleTourNavigate = useCallback(
    (view: AppView, mobileTab?: TourMobileTab) => {
      handleSelectView(view)
      if (mobileTab) {
        setTourMobileTab((current) => ({ tab: mobileTab, seq: (current?.seq ?? 0) + 1 }))
      }
    },
    [handleSelectView],
  )

  const handleCloseTour = useCallback(() => {
    setIsTourOpen(false)
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, '1')
    } catch {
      return
    }
  }, [])

  const handleStartTour = useCallback(() => {
    setTourStepIndex(0)
    setIsTourOpen(true)
  }, [])

  return (
    <div className="flex h-[100svh] min-h-[100svh] flex-col overflow-hidden bg-canvas text-primary">
      <TopBar
        activeView={activeView}
        onSelectView={handleSelectView}
        theme={theme}
        onToggleTheme={toggleTheme}
        onStartTour={handleStartTour}
      />
      {activeView === 'learn' ? (
        <LearnView />
      ) : activeView === 'guide' ? (
        <GuideView />
      ) : (
        <SandboxView
          initialSharedState={sharedState}
          requestedMobileTab={tourMobileTab}
        />
      )}
      <TourOverlay
        isOpen={isTourOpen}
        stepIndex={tourStepIndex}
        onStepChange={setTourStepIndex}
        onClose={handleCloseTour}
        onNavigate={handleTourNavigate}
      />
    </div>
  )
}
