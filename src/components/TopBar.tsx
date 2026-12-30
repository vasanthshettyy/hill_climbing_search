import type { ThemeMode, ThemeOrigin } from '../hooks/useTheme'

export type AppView = 'learn' | 'guide' | 'sandbox'

interface TopBarProps {
  activeView: AppView
  onSelectView: (view: AppView) => void
  theme: ThemeMode
  onToggleTheme: (origin?: ThemeOrigin) => void
  onStartTour: () => void
}

const TABS: { id: AppView; label: string }[] = [
  { id: 'learn', label: 'Learn' },
  { id: 'sandbox', label: 'Sandbox' },
  { id: 'guide', label: 'Guide' },
]

export function TopBar({
  activeView,
  onSelectView,
  theme,
  onToggleTheme,
  onStartTour,
}: TopBarProps) {
  const activeIndex = Math.max(0, TABS.findIndex((tab) => tab.id === activeView))

  return (
    <header className="grid h-12 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-hairline bg-surface px-3 sm:px-4 lg:h-13">
      <a
        href="#sandbox"
        onClick={(event) => {
          event.preventDefault()
          onSelectView('sandbox')
        }}
        className="flex min-w-0 items-center gap-2 justify-self-start rounded-sm px-1 py-1 text-primary hover:opacity-85"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M3 18.5L9.5 8.5L13.5 14L16.5 10L21 18.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="9.5" cy="8.5" r="2" fill="var(--accent)" />
          <path
            d="M4.5 21H19.5"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        </svg>
        <span className="hidden truncate text-[15px] font-semibold tracking-[-0.025em] text-primary sm:inline">
          Hill Climbing
        </span>
      </a>

      <nav
        data-tour="top-tabs"
        aria-label="Primary view"
        role="tablist"
        className="relative grid grid-cols-3 items-center justify-self-center rounded-lg border border-hairline bg-canvas p-0.5"
      >
        <span
          aria-hidden="true"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
          className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-[6px] border border-hairline bg-surface transition-transform duration-200 ease-out"
        />
        {TABS.map((tab) => {
          const isActive = activeView === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectView(tab.id)}
              className={`relative z-10 flex h-8 min-w-[64px] cursor-pointer items-center justify-center rounded-[6px] px-2.5 text-xs font-medium whitespace-nowrap sm:min-w-[76px] sm:px-3.5 sm:text-[13px] ${
                isActive ? 'text-accent' : 'text-muted hover:text-primary'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </nav>

      <div data-tour="header-actions" className="flex shrink-0 items-center gap-1.5 justify-self-end">
        <button
          type="button"
          onClick={onStartTour}
          aria-label="Open website tutorial"
          title="Tutorial"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-hairline bg-canvas font-mono text-xs font-semibold text-muted hover:bg-subtle hover:text-primary"
        >
          ?
        </button>

        <button
          type="button"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            onToggleTheme({
              x: rect.left + rect.width / 2,
              y: rect.top + rect.height / 2,
            })
          }}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-hairline bg-canvas text-muted hover:bg-subtle hover:text-primary"
        >
          {theme === 'dark' ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.75" />
              <path
                d="M12 2.5V5M12 19V21.5M4.5 12H2.5M21.5 12H19.5M5.3 5.3L7 7M17 17L18.7 18.7M18.7 5.3L17 7M7 17L5.3 18.7"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M20 14.5A8 8 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>
      </div>
    </header>
  )
}
