import { ALGORITHM_GUIDE } from '../data/algorithmGuide'

const PSEUDOCODE = `function hillClimb(start, neighbors, score):
  current = start
  loop:
    candidates = neighbors(current)
    best = argmax(candidates, score)
    if score(best) <= score(current):
      return current
    current = best`

export function GuideView() {
  return (
    <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-10 pb-10">
        <header className="flex flex-col gap-3 border-b border-hairline pb-8">
          <p className="font-mono text-xs font-medium tracking-[0.08em] text-accent uppercase">
            Reference Guide
          </p>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-primary sm:text-3xl">
            How Hill Climbing Search Works
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted sm:text-[15px]">
            Hill Climbing is a greedy local search algorithm. It keeps only a single current state, compares immediate neighbors, and moves to a better one until no neighbor improves the score.
          </p>
        </header>

        <section className="flex flex-col gap-4 rounded-lg border border-hairline bg-surface p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-accent" />
            <h2 className="text-sm font-semibold tracking-[-0.01em] text-primary">
              The Blindfold Rule: Why It Cannot Know If a Peak Is Global
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-muted">
            When you look at a full chart, your eyes immediately spot the tallest mountain. The algorithm does not get that map. It only evaluates adjacent nodes, so when all neighbors are lower it stops and reports a peak—never knowing whether a taller peak exists elsewhere unless you inspect the whole space or restart from somewhere else.
          </p>

          <div className="topo-grid overflow-hidden rounded-md border border-hairline p-3 sm:p-4">
            <svg
              viewBox="0 0 800 220"
              preserveAspectRatio="xMidYMid meet"
              className="h-auto w-full select-none"
              aria-label="Diagram comparing a local maximum, flat plateau, and global maximum"
            >
              <line
                x1="36"
                y1="190"
                x2="764"
                y2="190"
                stroke="var(--border-hairline)"
                strokeWidth="1"
              />
              <path
                d="M 40 175 C 90 165, 130 92, 185 92 C 235 92, 265 158, 320 158 C 365 158, 385 128, 420 128 L 520 128 C 565 128, 610 38, 665 38 C 710 38, 735 120, 760 155"
                fill="none"
                stroke="var(--text-primary)"
                strokeOpacity="0.7"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              <circle cx="185" cy="92" r="7" fill="var(--danger)" stroke="var(--bg-surface)" strokeWidth="2" />
              <line x1="185" y1="92" x2="185" y2="190" stroke="var(--danger)" strokeWidth="1" strokeDasharray="3 4" strokeOpacity="0.6" />
              <text x="185" y="72" textAnchor="middle" fill="var(--danger)" style={{ fontSize: '11px', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                LOCAL MAX
              </text>
              <text x="185" y="208" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '10px', fontFamily: 'var(--font-mono)' }}>
                traps greedy ascent
              </text>

              <line x1="420" y1="128" x2="520" y2="128" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" />
              <circle cx="420" cy="128" r="5" fill="var(--accent)" />
              <circle cx="520" cy="128" r="5" fill="var(--accent)" />
              <text x="470" y="110" textAnchor="middle" fill="var(--accent)" style={{ fontSize: '11px', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                PLATEAU
              </text>
              <text x="470" y="208" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '10px', fontFamily: 'var(--font-mono)' }}>
                equal neighbors stall
              </text>

              <circle cx="665" cy="38" r="7" fill="var(--positive)" stroke="var(--bg-surface)" strokeWidth="2" />
              <line x1="665" y1="38" x2="665" y2="190" stroke="var(--positive)" strokeWidth="1" strokeDasharray="3 4" strokeOpacity="0.6" />
              <text x="665" y="20" textAnchor="middle" fill="var(--positive)" style={{ fontSize: '11px', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                GLOBAL MAX
              </text>
              <text x="665" y="208" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '10px', fontFamily: 'var(--font-mono)' }}>
                true best overall
              </text>
            </svg>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
            How It Works (4-Step Loop)
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ALGORITHM_GUIDE.coreSteps.map((step) => (
              <article
                key={step.number}
                className="flex flex-col gap-2 rounded-lg border border-hairline bg-surface p-4"
              >
                <span className="font-mono text-xs font-semibold text-accent">
                  0{step.number}
                </span>
                <h3 className="text-sm font-semibold text-primary">{step.title}</h3>
                <p className="text-xs leading-relaxed text-muted">{step.detail}</p>
              </article>
            ))}
          </div>

          <pre className="overflow-x-auto rounded-lg border border-hairline bg-surface p-4 font-mono text-xs leading-relaxed text-primary">
            <code>{PSEUDOCODE}</code>
          </pre>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
            Variants & Escape Strategies
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ALGORITHM_GUIDE.variants.map((variant) => (
              <article
                key={variant.name}
                className="flex flex-col gap-2 rounded-lg border border-hairline bg-surface p-4"
              >
                <h3 className="text-sm font-semibold text-primary">{variant.name}</h3>
                <p className="text-xs leading-relaxed text-primary/90">{variant.howItChooses}</p>
                <p className="border-t border-hairline pt-2 text-xs leading-relaxed text-muted">
                  <span className="font-mono text-[11px] font-medium text-accent">Trade-off: </span>
                  {variant.tradeOff}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-lg border border-hairline bg-surface p-5">
            <h2 className="text-xs font-semibold tracking-[0.08em] text-positive uppercase">
              Advantages
            </h2>
            <ul className="flex flex-col gap-3">
              {ALGORITHM_GUIDE.advantages.map((item) => (
                <li key={item.title} className="flex gap-2.5 text-xs leading-relaxed">
                  <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-positive" />
                  <div>
                    <span className="font-semibold text-primary">{item.title}: </span>
                    <span className="text-muted">{item.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-3 rounded-lg border border-hairline bg-surface p-5">
            <h2 className="text-xs font-semibold tracking-[0.08em] text-danger uppercase">
              Disadvantages & Where It Fails
            </h2>
            <ul className="flex flex-col gap-3">
              {ALGORITHM_GUIDE.disadvantages.map((item) => (
                <li key={item.title} className="flex gap-2.5 text-xs leading-relaxed">
                  <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
                  <div>
                    <span className="font-semibold text-primary">{item.title}: </span>
                    <span className="text-muted">{item.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
            Real-World Applications
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {ALGORITHM_GUIDE.realWorldUses.map((useCase) => (
              <article
                key={useCase.title}
                className="flex flex-col gap-1.5 rounded-lg border border-hairline bg-surface p-4"
              >
                <h3 className="text-sm font-semibold text-primary">{useCase.title}</h3>
                <p className="text-xs leading-relaxed text-muted">{useCase.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hairline bg-surface p-5">
          <div>
            <p className="text-sm font-semibold text-primary">Ready to test it?</p>
            <p className="text-xs text-muted">
              Try the guided blindfold labs or build your own graph in the sandbox.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                window.location.hash = '#learn'
              }}
              className="cursor-pointer rounded-md border border-hairline bg-canvas px-3.5 py-2 text-xs font-medium text-primary hover:bg-subtle"
            >
              Open Learn Lab
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.hash = '#sandbox'
              }}
              className="cursor-pointer rounded-md bg-accent px-3.5 py-2 text-xs font-semibold text-on-accent hover:opacity-90"
            >
              Open Sandbox
            </button>
          </div>
        </footer>
      </div>
    </main>
  )
}
