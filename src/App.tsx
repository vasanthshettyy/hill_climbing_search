import { useEffect, useMemo, useState } from 'react'
import { GuideView } from './components/GuideView'
import { LearnView } from './components/LearnView'
import { SandboxView } from './components/SandboxView'
import { TopBar, type AppView } from './components/TopBar'
import { decodeGraphState } from './engine/graphShare'
import { useTheme } from './hooks/useTheme'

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

  const handleSelectView = (view: AppView) => {
    const nextHash = `#${view}`
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash
    }
    setActiveView(view)
  }

  return (
    <div className="flex h-[100svh] min-h-[100svh] flex-col overflow-hidden bg-canvas text-primary">
      <TopBar
        activeView={activeView}
        onSelectView={handleSelectView}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      {activeView === 'learn' ? (
        <LearnView />
      ) : activeView === 'guide' ? (
        <GuideView />
      ) : (
        <SandboxView initialSharedState={sharedState} />
      )}
    </div>
  )
}
