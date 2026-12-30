import { useEffect, useState } from 'react'
import { LearnView } from './components/LearnView'
import { SandboxView } from './components/SandboxView'
import { TopBar, type AppView } from './components/TopBar'
import { useTheme } from './hooks/useTheme'

function parseHashView(): AppView {
  return window.location.hash === '#learn' ? 'learn' : 'sandbox'
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(parseHashView)
  const { theme, toggleTheme } = useTheme()

  useEffect(() => {
    if (window.location.hash !== '#learn' && window.location.hash !== '#sandbox') {
      window.location.replace('#sandbox')
    }

    const handleHashChange = () => {
      setActiveView(parseHashView())
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const handleSelectView = (view: AppView) => {
    const nextHash = `#${view}`
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash
    }
    setActiveView(view)
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-canvas text-primary">
      <TopBar
        activeView={activeView}
        onSelectView={handleSelectView}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      {activeView === 'learn' ? <LearnView /> : <SandboxView />}
    </div>
  )
}
