// "Quicktipp": one button fills all open matches of a match day with random but realistic scores.
// Only from match day 4 on, only matches that have not kicked off, and tips already given stay.

import { started, withTip, type Score, type TipDay, type TipGame } from './tipGame'

/** First match day (counted as in the app: position in the list of days) with a Quicktipp. */
export const QUICK_FROM_DAY = 4

/** Number of the match day as the app counts it (1-based position in `game.days`), 0 = unknown. */
export function dayNumber(game: Pick<TipGame, 'days'>, dayId: string): number {
  return game.days.findIndex((d) => d.id === dayId) + 1
}

export const quickAvailable = (game: Pick<TipGame, 'days'>, dayId: string): boolean => dayNumber(game, dayId) >= QUICK_FROM_DAY

// Weights for goals 0..5 – roughly like real results (home side slightly stronger).
const HOME_WEIGHTS = [26, 33, 24, 11, 5, 1]
const AWAY_WEIGHTS = [34, 36, 20, 7, 2, 1]

function pick(weights: number[], rnd: () => number): number {
  const total = weights.reduce((a, b) => a + b, 0)
  let r = rnd() * total
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]
    if (r < 0) return i
  }
  return 0
}

/** One random score; `rnd` returns [0,1) (replaceable for tests). */
export function randomScore(rnd: () => number = Math.random): Score {
  return { home: pick(HOME_WEIGHTS, rnd), away: pick(AWAY_WEIGHTS, rnd) }
}

/** Matches of the day a Quicktipp would fill for the player: no tip yet, not started. */
export function quickOpenMatches(game: TipGame, day: TipDay, playerId: string, now: string) {
  return day.matches.filter((m) => !game.tips[m.id]?.[playerId] && !started(m, now) && !m.result)
}

/** Random tips for all open matches; `tips` per match id. Empty when the day is too early. */
export function quickTips(game: TipGame, day: TipDay, playerId: string, now: string, rnd: () => number = Math.random): Record<string, Score> {
  if (!quickAvailable(game, day.id)) return {}
  const out: Record<string, Score> = {}
  for (const m of quickOpenMatches(game, day, playerId, now)) out[m.id] = randomScore(rnd)
  return out
}

/** Game master: puts the Quicktipp into the game (one undo step if the caller passes it as separate). */
export function withQuickTips(game: TipGame, day: TipDay, playerId: string, now: string, clock: number, rnd: () => number = Math.random): { game: TipGame; count: number } {
  const tips = quickTips(game, day, playerId, now, rnd)
  let g = game
  for (const [matchId, s] of Object.entries(tips)) g = withTip(g, matchId, playerId, s, clock)
  return { game: g, count: Object.keys(tips).length }
}
