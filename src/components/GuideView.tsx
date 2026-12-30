import { ALGORITHM_GUIDE } from '../data/algorithmGuide'

export function GuideView() {
  return (
    <main className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-8 sm:px-6 lg:py-12">
      <div data-tour="guide-content" className="mx-auto flex w-full max-w-3xl flex-col gap-12 pb-12">
        <header className="flex flex-col gap-3 border-b border-hairline pb-8">
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-primary sm:text-4xl">
            How Hill Climbing Works
          </h1>
          <p className="text-base leading-relaxed text-muted sm:text-[17px]">
            Hill Climbing is a greedy local search. It tracks only the current state, checks adjacent neighbors, and moves to a better one until no neighbor improves the score.
          </p>
        </header>

        <section className="flex flex-col gap-6">
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-primary">
            The 4-Step Loop
          </h2>
          <ol className="flex flex-col divide-y divide-hairline border-y border-hairline">
            {ALGORITHM_GUIDE.coreSteps.map((step) => (
              <li key={step.number} className="flex items-start gap-4 py-4">
                <span className="font-mono text-sm font-semibold text-accent">
                  0{step.number}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className="text-base font-semibold text-primary">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted sm:text-[15px]">
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-primary">
            Worked Example
          </h2>
          <p className="text-sm leading-relaxed text-muted sm:text-[15px]">
            Starting at A (3) with Steepest-Ascent and Maximize:
          </p>
          <ol className="flex flex-col gap-3">
            {ALGORITHM_GUIDE.workedExample.map((item) => (
              <li
                key={item.step}
                className="flex flex-col gap-2 rounded-lg border border-hairline bg-surface p-4"
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-muted sm:text-sm">
                  <span className="font-semibold text-accent">Step {item.step}</span>
                  <span>Current: {item.current}</span>
                  <span>Neighbors: {item.neighbors}</span>
                </div>
                <p className="text-sm leading-relaxed text-primary sm:text-[15px]">
                  {item.decision}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-primary">
            Variants Comparison
          </h2>
          <div className="max-w-full overflow-x-auto rounded-lg border border-hairline bg-surface">
            <table className="w-full min-w-[520px] border-collapse text-left">
              <thead>
                <tr className="border-b border-hairline bg-subtle/50">
                  <th className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                    Variant
                  </th>
                  <th className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                    How It Chooses
                  </th>
                  <th className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                    Trade-off
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {ALGORITHM_GUIDE.variants.map((variant) => (
                  <tr key={variant.name}>
                    <td className="px-4 py-3 align-top text-sm font-semibold text-primary">
                      {variant.name}
                    </td>
                    <td className="px-4 py-3 align-top text-sm leading-relaxed text-primary">
                      {variant.howItChooses}
                    </td>
                    <td className="px-4 py-3 align-top text-sm leading-relaxed text-muted">
                      {variant.tradeOff}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex flex-col gap-8">
          <div className="flex flex-col gap-4 border-t border-hairline pt-8">
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-positive">
              Advantages
            </h2>
            <ul className="flex flex-col gap-3">
              {ALGORITHM_GUIDE.advantages.map((item) => (
                <li key={item.title} className="flex items-start gap-3 text-sm leading-relaxed sm:text-[15px]">
                  <span
                    aria-hidden="true"
                    className="font-mono text-base font-bold text-positive"
                  >
                    +
                  </span>
                  <div className="min-w-0">
                    <span className="font-semibold text-primary">{item.title}: </span>
                    <span className="text-muted">{item.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-4 border-t border-hairline pt-8">
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-danger">
              Disadvantages
            </h2>
            <ul className="flex flex-col gap-3">
              {ALGORITHM_GUIDE.disadvantages.map((item) => (
                <li key={item.title} className="flex items-start gap-3 text-sm leading-relaxed sm:text-[15px]">
                  <span
                    aria-hidden="true"
                    className="font-mono text-base font-bold text-danger"
                  >
                    −
                  </span>
                  <div className="min-w-0">
                    <span className="font-semibold text-primary">{item.title}: </span>
                    <span className="text-muted">{item.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-8">
          <p className="text-sm text-muted sm:text-[15px]">
            Build a custom graph and inspect each comparison step by step.
          </p>
          <button
            type="button"
            onClick={() => {
              window.location.hash = '#sandbox'
            }}
            className="min-h-[44px] cursor-pointer rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent hover:opacity-90"
          >
            Try in Sandbox
          </button>
        </footer>
      </div>
    </main>
  )
}
