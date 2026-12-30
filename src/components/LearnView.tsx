import { useState } from 'react'

interface ScenarioItem {
  id: string
  index: string
  title: string
  summary: string
}

const SCENARIOS: ScenarioItem[] = [
  {
    id: 'foggy-peak',
    index: '01',
    title: 'Foggy Peak',
    summary: 'Climb using only local elevation clues until reaching the summit.',
  },
  {
    id: 'false-summit',
    index: '02',
    title: 'False Summit',
    summary: 'Spot how greedy steps get trapped on a lower local peak.',
  },
  {
    id: 'flat-ridge',
    index: '03',
    title: 'Flat Ridge',
    summary: 'Cross equal-value ground with sideways moves to reach higher terrain.',
  },
]

export function LearnView() {
  const [selectedId, setSelectedId] = useState(SCENARIOS[0].id)
  const activeScenario = SCENARIOS.find((scenario) => scenario.id === selectedId) ?? SCENARIOS[0]

  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-4 lg:px-6 lg:py-6">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-3 lg:gap-4">
        <div
          role="tablist"
          aria-label="Learning scenarios"
          className="no-scrollbar flex shrink-0 items-center gap-2 overflow-x-auto pb-0.5"
        >
          {SCENARIOS.map((scenario) => {
            const isActive = scenario.id === activeScenario.id
            return (
              <button
                key={scenario.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedId(scenario.id)}
                className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-md border px-3.5 py-2 text-left text-[13px] font-medium whitespace-nowrap ${
                  isActive
                    ? 'border-accent bg-surface text-primary'
                    : 'border-hairline bg-surface/70 text-muted hover:bg-subtle hover:text-primary'
                }`}
              >
                <span className={`font-mono text-xs ${isActive ? 'text-accent' : 'text-muted'}`}>
                  {scenario.index}
                </span>
                <span>{scenario.title}</span>
              </button>
            )
          })}
        </div>

        <section
          aria-label={`${activeScenario.title} interactive stage`}
          className="topo-grid flex min-h-0 flex-1 flex-col items-center justify-center rounded-lg border border-hairline p-6 text-center"
        >
          <p className="font-mono text-xs text-accent">
            {activeScenario.index} · {activeScenario.title}
          </p>
          <p className="mt-2 max-w-md text-sm text-muted">
            {activeScenario.summary}
          </p>
        </section>

        <div
          aria-live="polite"
          className="flex h-11 shrink-0 items-center gap-2.5 rounded-md border border-hairline bg-surface px-3.5"
        >
          <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
          <p className="truncate font-mono text-xs text-primary">
            Decision bar · Select a scenario step to inspect the next move.
          </p>
        </div>
      </div>
    </main>
  )
}
