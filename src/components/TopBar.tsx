import type { ThemeMode } from '../hooks/useTheme'

export type AppView = 'learn' | 'guide' | 'sandbox'

interface TopBarProps {
  activeView: AppView
  onSelectView: (view: AppView) => void
  theme: ThemeMode
  onToggleTheme: () => void
}

export function TopBar({ activeView, onSelectView, theme, onToggleTheme }: TopBarProps) {
  return (
    <header className="grid h-13 shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-hairline bg-surface px-3 sm:px-4 lg:h-14 lg:px-5">
      <a
        href="#sandbox"
        onClick={(event) => {
          event.preventDefault()
          onSelectView('sandbox')
        }}
        className="justify-self-start flex items-center gap-2 rounded-sm text-primary hover:opacity-85"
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
        <span className="text-[14px] font-semibold tracking-[-0.025em] text-primary sm:text-[15px]">
          Contour
        </span>
      </a>

      <nav
        aria-label="Primary view"
        role="tablist"
        className="justify-self-center inline-flex items-center rounded-md border border-hairline bg-canvas p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'learn'}
          onClick={() => onSelectView('learn')}
          className={`cursor-pointer rounded-[5px] px-2.5 py-1.5 text-[12px] font-medium sm:px-3.5 sm:text-[13px] ${
            activeView === 'learn'
              ? 'border border-hairline bg-surface text-accent'
              : 'border border-transparent text-muted hover:text-primary'
          }`}
        >
          Learn
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'guide'}
          onClick={() => onSelectView('guide')}
          className={`cursor-pointer rounded-[5px] px-2.5 py-1.5 text-[12px] font-medium sm:px-3.5 sm:text-[13px] ${
            activeView === 'guide'
              ? 'border border-hairline bg-surface text-accent'
              : 'border border-transparent text-muted hover:text-primary'
          }`}
        >
          Guide
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'sandbox'}
          onClick={() => onSelectView('sandbox')}
          className={`cursor-pointer rounded-[5px] px-2.5 py-1.5 text-[12px] font-medium sm:px-3.5 sm:text-[13px] ${
            activeView === 'sandbox'
              ? 'border border-hairline bg-surface text-accent'
              : 'border border-transparent text-muted hover:text-primary'
          }`}
        >
          Sandbox
        </button>
      </nav>

      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
        className="justify-self-end flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-hairline bg-canvas text-muted hover:bg-subtle hover:text-primary"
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
    </header>
  )
}
