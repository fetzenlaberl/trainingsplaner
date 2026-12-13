// "↶ Rückgängig" / "↷ Wiederholen" in the tip game: every change, a new tip game and a deleted one is
// a step with the state before and after (null = the tip game did not exist). Quick changes of the
// same tip game (typing, several clicks within a moment) become one step. Only kept while the page
// is open.

import type { TipGame } from './tipGame'

export interface UndoStep {
  id: string
  before: TipGame | null
  after: TipGame | null
  at: number
}

export const MAX_UNDO = 50
/** Changes of the same tip game closer together than this are one step */
export const COALESCE_MS = 1500

/** The undo stack with this step on top (merged into the top one when it is a quick follow-up). */
/** `separate`: never merged (e.g. a deletion). */
export function pushStep(stack: UndoStep[], step: UndoStep, separate = false, coalesceMs = COALESCE_MS): UndoStep[] {
  const top = stack.at(-1)
  if (!separate && top && top.id === step.id && top.before && top.after && step.before && step.after && step.at - top.at < coalesceMs)
    return [...stack.slice(0, -1), { ...top, after: step.after, at: step.at }]
  return [...stack, step].slice(-MAX_UNDO)
}

/** The tip games with a state put back (null = the tip game is removed). */
export function restore(games: TipGame[], id: string, state: TipGame | null): TipGame[] {
  if (!state) return games.filter((g) => g.id !== id)
  return games.some((g) => g.id === id) ? games.map((g) => (g.id === id ? state : g)) : [state, ...games]
}
