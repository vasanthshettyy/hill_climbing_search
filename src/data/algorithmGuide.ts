export interface GuideCoreStep {
  number: string
  title: string
  detail: string
}

export interface GuideVariant {
  name: string
  howItChooses: string
  tradeOff: string
}

export interface GuidePoint {
  title: string
  detail: string
}

export interface AlgorithmGuide {
  coreSteps: GuideCoreStep[]
  variants: GuideVariant[]
  advantages: GuidePoint[]
  disadvantages: GuidePoint[]
  realWorldUses: GuidePoint[]
}

export const ALGORITHM_GUIDE: AlgorithmGuide = {
  coreSteps: [
    {
      number: '1',
      title: 'Pick Start',
      detail: 'Begin at one initial state and compute its score. No map or search tree is stored.',
    },
    {
      number: '2',
      title: 'Inspect Neighbors',
      detail: 'Evaluate adjacent states connected to the current state using the same scoring rule.',
    },
    {
      number: '3',
      title: 'Greedy Move',
      detail: 'Replace the current state with a better neighbor. Past states are discarded immediately.',
    },
    {
      number: '4',
      title: 'Terminate',
      detail: 'Stop when no neighbor improves the score (or when the sideways step cap runs out).',
    },
  ],
  variants: [
    {
      name: 'Simple Hill Climbing',
      howItChooses: 'Checks neighbors in order and moves to the first one that improves the score.',
      tradeOff: 'Fast per step, but may take weaker paths or get trapped earlier.',
    },
    {
      name: 'Steepest-Ascent',
      howItChooses: 'Evaluates every neighbor first and moves to the one with the largest improvement.',
      tradeOff: 'More work per step, but makes the strongest local progress each move.',
    },
    {
      name: 'Sideways Moves',
      howItChooses: 'Allows moving to an equal-value unvisited neighbor up to a fixed step limit.',
      tradeOff: 'Can cross flat plateaus, but adds extra evaluations and requires a loop guard.',
    },
    {
      name: 'Random Restart',
      howItChooses: 'Repeats the greedy climb from several random starting states and keeps the best peak.',
      tradeOff: 'Escapes local traps and improves peak quality at the cost of multiple runs.',
    },
  ],
  advantages: [
    {
      title: 'O(1) memory',
      detail: 'Stores only the current state, never a frontier or full visited history.',
    },
    {
      title: 'Fast on huge spaces',
      detail: 'Skips exploring distant branches, so each iteration stays cheap.',
    },
    {
      title: 'Anytime behavior',
      detail: 'Always holds a valid current candidate that improves with every step.',
    },
    {
      title: 'Simple to implement',
      detail: 'Needs only a neighbor generator and a scoring function.',
    },
  ],
  disadvantages: [
    {
      title: 'Local maxima traps',
      detail: 'Stops at the first peak it hits because it refuses to take a temporary worse step.',
    },
    {
      title: 'Plateaus and flat regions',
      detail: 'When all nearby scores tie, strict ascent cannot tell which direction leads upward.',
    },
    {
      title: 'Ridges',
      detail: 'Narrow diagonal slopes can stall single-axis moves even when higher ground exists.',
    },
    {
      title: 'Sensitive to start state',
      detail: 'Final quality depends heavily on where you start, with no guarantee of a global optimum.',
    },
  ],
  realWorldUses: [
    {
      title: 'Scheduling and timetabling',
      detail: 'Swaps adjacent shift or room assignments to lower conflict counts.',
    },
    {
      title: 'Local route optimization',
      detail: 'Tweaks nearby stops in delivery paths to trim total travel distance.',
    },
    {
      title: 'Parameter tuning',
      detail: 'Adjusts numeric model or system knobs locally to push a metric higher.',
    },
  ],
}
