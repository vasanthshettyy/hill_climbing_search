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
    <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-12 pb-12">
        <header className="flex flex-col gap-4 border-b border-hairline pb-8">
          <p className="font-mono text-xs font-semibold tracking-[0.08em] text-accent uppercase sm:text-sm">
            Beginner&apos;s Guide
          </p>
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-primary sm:text-4xl">
            How Hill Climbing Search Works
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted sm:text-[17px]">
            Imagine climbing a mountain in thick fog. You cannot see the whole range, so you look at the ground right next to your feet, step uphill, and stop when every step around you goes down.
          </p>
        </header>

        <section className="flex flex-col gap-5 rounded-xl border border-hairline bg-surface p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-accent" />
            <h2 className="text-lg font-semibold tracking-[-0.015em] text-primary sm:text-xl">
              Visual Walkthrough: One Greedy Step
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-muted sm:text-base">
            Suppose you start at node <strong className="text-primary">A (score 3)</strong>. It connects to <strong className="text-primary">B (score 8)</strong> and <strong className="text-primary">C (score 5)</strong>. Here is what the algorithm does:
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="topo-grid flex flex-col items-center gap-2 rounded-lg border border-hairline p-4 text-center">
              <span className="font-mono text-xs font-semibold text-accent">1. LOOK AROUND</span>
              <svg viewBox="0 0 220 140" className="h-32 w-full select-none" aria-hidden="true">
                <line x1="50" y1="85" x2="165" y2="40" stroke="var(--border-hairline)" strokeWidth="2" />
                <line x1="50" y1="85" x2="165" y2="115" stroke="var(--border-hairline)" strokeWidth="2" />
                <circle cx="50" cy="85" r="22" fill="var(--bg-subtle)" stroke="var(--accent)" strokeWidth="2.5" />
                <text x="50" y="81" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '10px', fontWeight: 600 }}>A</text>
                <text x="50" y="95" textAnchor="middle" fill="var(--text-primary)" style={{ fontSize: '13px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>3</text>
                <circle cx="165" cy="40" r="20" fill="var(--bg-surface)" stroke="var(--positive)" strokeWidth="2" strokeDasharray="4 3" />
                <text x="165" y="36" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '10px', fontWeight: 600 }}>B</text>
                <text x="165" y="50" textAnchor="middle" fill="var(--text-primary)" style={{ fontSize: '13px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>8</text>
                <circle cx="165" cy="115" r="20" fill="var(--bg-surface)" stroke="var(--positive)" strokeWidth="2" strokeDasharray="4 3" />
                <text x="165" y="111" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '10px', fontWeight: 600 }}>C</text>
                <text x="165" y="125" textAnchor="middle" fill="var(--text-primary)" style={{ fontSize: '13px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>5</text>
              </svg>
              <p className="text-xs leading-relaxed text-muted sm:text-[13px]">
                Both B (+5) and C (+2) are higher than A (3).
              </p>
            </div>

            <div className="topo-grid flex flex-col items-center gap-2 rounded-lg border border-hairline p-4 text-center">
              <span className="font-mono text-xs font-semibold text-positive">2. PICK BEST</span>
              <svg viewBox="0 0 220 140" className="h-32 w-full select-none" aria-hidden="true">
                <line x1="50" y1="85" x2="165" y2="40" stroke="var(--accent)" strokeWidth="3.5" />
                <line x1="50" y1="85" x2="165" y2="115" stroke="var(--border-hairline)" strokeWidth="1.5" strokeOpacity="0.4" />
                <circle cx="50" cy="85" r="20" fill="var(--bg-surface)" stroke="var(--accent)" strokeWidth="2" />
                <text x="50" y="81" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '10px', fontWeight: 600 }}>A</text>
                <text x="50" y="95" textAnchor="middle" fill="var(--text-primary)" style={{ fontSize: '13px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>3</text>
                <circle cx="165" cy="40" r="22" fill="var(--bg-subtle)" stroke="var(--positive)" strokeWidth="2.5" />
                <text x="165" y="36" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '10px', fontWeight: 600 }}>B</text>
                <text x="165" y="50" textAnchor="middle" fill="var(--text-primary)" style={{ fontSize: '13px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>8</text>
                <circle cx="165" cy="115" r="18" fill="var(--bg-surface)" stroke="var(--border-hairline)" strokeOpacity="0.5" />
                <text x="165" y="112" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '10px' }}>C</text>
                <text x="165" y="124" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '12px', fontFamily: 'var(--font-mono)' }}>5</text>
              </svg>
              <p className="text-xs leading-relaxed text-muted sm:text-[13px]">
                Steepest-Ascent picks B (8) and forgets A and C.
              </p>
            </div>

            <div className="topo-grid flex flex-col items-center gap-2 rounded-lg border border-hairline p-4 text-center">
              <span className="font-mono text-xs font-semibold text-primary">3. REPEAT OR STOP</span>
              <svg viewBox="0 0 220 140" className="h-32 w-full select-none" aria-hidden="true">
                <line x1="50" y1="75" x2="165" y2="75" stroke="var(--border-hairline)" strokeWidth="2" />
                <circle cx="50" cy="75" r="22" fill="var(--bg-subtle)" stroke="var(--positive)" strokeWidth="2.5" />
                <text x="50" y="71" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '10px', fontWeight: 600 }}>B</text>
                <text x="50" y="85" textAnchor="middle" fill="var(--text-primary)" style={{ fontSize: '13px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>8</text>
                <circle cx="165" cy="75" r="20" fill="var(--bg-surface)" stroke="var(--danger)" strokeWidth="2" strokeDasharray="4 3" />
                <text x="165" y="71" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '10px', fontWeight: 600 }}>D</text>
                <text x="165" y="85" textAnchor="middle" fill="var(--text-primary)" style={{ fontSize: '13px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>6</text>
              </svg>
              <p className="text-xs leading-relaxed text-muted sm:text-[13px]">
                If B&apos;s neighbor D (6) is lower, it stops and returns 8.
              </p>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-5 rounded-xl border border-hairline bg-surface p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-danger" />
            <h2 className="text-lg font-semibold tracking-[-0.015em] text-primary sm:text-xl">
              The Blindfold Rule: Why It Can Get Trapped
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-muted sm:text-base">
            Because Hill Climbing never looks past immediate neighbors and never steps downhill, it treats whatever peak it stops on as the final answer. It has no way to know whether a taller peak sits across a valley.
          </p>

          <div className="topo-grid overflow-hidden rounded-lg border border-hairline p-4">
            <svg
              viewBox="0 0 800 220"
              preserveAspectRatio="xMidYMid meet"
              className="h-auto w-full select-none"
              aria-label="Diagram comparing a local maximum, flat plateau, and global maximum"
            >
              <line x1="36" y1="190" x2="764" y2="190" stroke="var(--border-hairline)" strokeWidth="1" />
              <path
                d="M 40 175 C 90 165, 130 92, 185 92 C 235 92, 265 158, 320 158 C 365 158, 385 128, 420 128 L 520 128 C 565 128, 610 38, 665 38 C 710 38, 735 120, 760 155"
                fill="none"
                stroke="var(--text-primary)"
                strokeOpacity="0.75"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              <circle cx="185" cy="92" r="7" fill="var(--danger)" stroke="var(--bg-surface)" strokeWidth="2" />
              <line x1="185" y1="92" x2="185" y2="190" stroke="var(--danger)" strokeWidth="1" strokeDasharray="3 4" strokeOpacity="0.6" />
              <text x="185" y="70" textAnchor="middle" fill="var(--danger)" style={{ fontSize: '12px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                LOCAL MAX
              </text>
              <text x="185" y="210" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '11px', fontFamily: 'var(--font-mono)' }}>
                traps greedy ascent
              </text>

              <line x1="420" y1="128" x2="520" y2="128" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" />
              <circle cx="420" cy="128" r="5" fill="var(--accent)" />
              <circle cx="520" cy="128" r="5" fill="var(--accent)" />
              <text x="470" y="108" textAnchor="middle" fill="var(--accent)" style={{ fontSize: '12px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                PLATEAU
              </text>
              <text x="470" y="210" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '11px', fontFamily: 'var(--font-mono)' }}>
                equal neighbors stall
              </text>

              <circle cx="665" cy="38" r="7" fill="var(--positive)" stroke="var(--bg-surface)" strokeWidth="2" />
              <line x1="665" y1="38" x2="665" y2="190" stroke="var(--positive)" strokeWidth="1" strokeDasharray="3 4" strokeOpacity="0.6" />
              <text x="665" y="20" textAnchor="middle" fill="var(--positive)" style={{ fontSize: '12px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                GLOBAL MAX
              </text>
              <text x="665" y="210" textAnchor="middle" fill="var(--text-muted)" style={{ fontSize: '11px', fontFamily: 'var(--font-mono)' }}>
                true best overall
              </text>
            </svg>
          </div>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className="text-lg font-semibold tracking-[-0.015em] text-primary sm:text-xl">
            How It Works (4-Step Loop)
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ALGORITHM_GUIDE.coreSteps.map((step) => (
              <article
                key={step.number}
                className="flex flex-col gap-2.5 rounded-xl border border-hairline bg-surface p-5"
              >
                <span className="font-mono text-sm font-semibold text-accent">
                  0{step.number}
                </span>
                <h3 className="text-base font-semibold text-primary">{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted">{step.detail}</p>
              </article>
            ))}
          </div>

          <pre className="overflow-x-auto rounded-xl border border-hairline bg-surface p-5 font-mono text-xs leading-relaxed text-primary sm:text-sm">
            <code>{PSEUDOCODE}</code>
          </pre>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className="text-lg font-semibold tracking-[-0.015em] text-primary sm:text-xl">
            Variants &amp; Escape Strategies
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {ALGORITHM_GUIDE.variants.map((variant) => (
              <article
                key={variant.name}
                className="flex flex-col gap-2.5 rounded-xl border border-hairline bg-surface p-5"
              >
                <h3 className="text-base font-semibold text-primary">{variant.name}</h3>
                <p className="text-sm leading-relaxed text-primary/90">{variant.howItChooses}</p>
                <p className="border-t border-hairline pt-2.5 text-sm leading-relaxed text-muted">
                  <span className="font-mono text-xs font-semibold text-accent">Trade-off: </span>
                  {variant.tradeOff}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-4 rounded-xl border border-hairline bg-surface p-6">
            <h2 className="text-sm font-semibold tracking-[0.06em] text-positive uppercase">
              Advantages
            </h2>
            <ul className="flex flex-col gap-3.5">
              {ALGORITHM_GUIDE.advantages.map((item) => (
                <li key={item.title} className="flex gap-3 text-sm leading-relaxed">
                  <span className="mt-2 inline-block h-2 w-2 shrink-0 rounded-full bg-positive" />
                  <div>
                    <span className="font-semibold text-primary">{item.title}: </span>
                    <span className="text-muted">{item.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-4 rounded-xl border border-hairline bg-surface p-6">
            <h2 className="text-sm font-semibold tracking-[0.06em] text-danger uppercase">
              Disadvantages &amp; Where It Fails
            </h2>
            <ul className="flex flex-col gap-3.5">
              {ALGORITHM_GUIDE.disadvantages.map((item) => (
                <li key={item.title} className="flex gap-3 text-sm leading-relaxed">
                  <span className="mt-2 inline-block h-2 w-2 shrink-0 rounded-full bg-danger" />
                  <div>
                    <span className="font-semibold text-primary">{item.title}: </span>
                    <span className="text-muted">{item.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className="text-lg font-semibold tracking-[-0.015em] text-primary sm:text-xl">
            Real-World Applications
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {ALGORITHM_GUIDE.realWorldUses.map((useCase) => (
              <article
                key={useCase.title}
                className="flex flex-col gap-2 rounded-xl border border-hairline bg-surface p-5"
              >
                <h3 className="text-base font-semibold text-primary">{useCase.title}</h3>
                <p className="text-sm leading-relaxed text-muted">{useCase.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-hairline bg-surface p-6">
          <div>
            <p className="text-base font-semibold text-primary">Ready to try it yourself?</p>
            <p className="mt-1 text-sm text-muted">
              Practice in the blindfold lab or build your own graph in the sandbox.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                window.location.hash = '#learn'
              }}
              className="cursor-pointer rounded-md border border-hairline bg-canvas px-4 py-2.5 text-sm font-medium text-primary hover:bg-subtle"
            >
              Open Learn Lab
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.hash = '#sandbox'
              }}
              className="cursor-pointer rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent hover:opacity-90"
            >
              Open Sandbox
            </button>
          </div>
        </footer>
      </div>
    </main>
  )
}
