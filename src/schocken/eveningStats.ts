// Online Schocken phase O4: statistics of the evening (what the players lost plus what they threw
// in the app) and the invitation for the group chat.

import type { DiceRound } from './dice'
import type { Evening } from './evening'
import { rollKey, throwValue } from './rules'

/** What one player threw in the app this evening (counted when a dice round is booked). */
export interface DiceStat {
  /** rounds thrown */
  turns: number
  /** single throws */
  throws: number
  /** best final throw, dice sorted ("111"), '' without */
  best: string
  shockOut: number
  jules: number
  /** Schock 2–6 */
  schocks: number
  /** three of a kind */
  generals: number
}

const emptyStat = (): DiceStat => ({ turns: 0, throws: 0, best: '', shockOut: 0, jules: 0, schocks: 0, generals: 0 })

const better = (a: string, b: string) => (!b ? a : !a ? b : throwValue(a).rank >= throwValue(b).rank ? a : b)

/** Adds the final throws of a finished round. */
export function addDiceStats(stats: Record<string, DiceStat> | undefined, r: DiceRound): Record<string, DiceStat> {
  const out: Record<string, DiceStat> = { ...(stats ?? {}) }
  for (const t of r.turns) {
    if (t.throws <= 0 || t.dice.some((d) => d < 1 || d > 6)) continue
    const v = throwValue(t.dice.join(''))
    const s = { ...(out[t.playerId] ?? emptyStat()) }
    s.turns++
    s.throws += t.throws
    s.best = better(v.key, s.best)
    if (v.kind === 'schockAus') s.shockOut++
    else if (v.kind === 'jule') s.jules++
    else if (v.kind === 'schock') s.schocks++
    else if (v.kind === 'general') s.generals++
    out[t.playerId] = s
  }
  return out
}

const count = (v: unknown, max = 1_000_000) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : 0)

/** Loads the statistics (only players of the evening, broken values become 0). */
export function diceStatsFrom(v: unknown, ids: Set<string>): Record<string, DiceStat> | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined
  const out: Record<string, DiceStat> = {}
  for (const [id, x] of Object.entries(v as Record<string, unknown>)) {
    if (!ids.has(id) || !x || typeof x !== 'object') continue
    const o = x as Record<string, unknown>
    const best = typeof o.best === 'string' ? (rollKey(o.best) ?? '') : ''
    out[id] = { turns: count(o.turns), throws: count(o.throws), best, shockOut: count(o.shockOut), jules: count(o.jules), schocks: count(o.schocks), generals: count(o.generals) }
  }
  return Object.keys(out).length ? out : undefined
}

// ---------------------------------------------------------------- what the table sees

export interface PublicStat {
  id: string
  /** lost rounds, halves, games; Schock aus booked */
  rounds: number
  halves: number
  games: number
  shocks: number
  dice?: DiceStat
}

export function publicStats(e: Evening): PublicStat[] {
  return e.players.map((p) => ({ id: p.id, rounds: p.rounds, halves: p.halves, games: p.games, shocks: p.shocks, ...(e.diceStats?.[p.id] ? { dice: e.diceStats[p.id] } : {}) }))
}

export function publicStatsFrom(v: unknown): PublicStat[] | undefined {
  if (!Array.isArray(v)) return undefined
  const ids = new Set<string>()
  const out: PublicStat[] = []
  for (const x of v) {
    if (!x || typeof x !== 'object' || typeof (x as { id?: unknown }).id !== 'string') continue
    const o = x as Record<string, unknown>
    const id = o.id as string
    ids.add(id)
    const dice = diceStatsFrom({ [id]: o.dice }, ids)?.[id]
    out.push({ id, rounds: count(o.rounds), halves: count(o.halves), games: count(o.games), shocks: count(o.shocks), ...(dice ? { dice } : {}) })
  }
  return out
}

/** Best throw of the evening: who and which (earliest wins on equal throws is unknown → first in seat order). */
export function throwOfEvening(stats: PublicStat[]): { id: string; key: string } | null {
  let top: { id: string; key: string } | null = null
  for (const s of stats) if (s.dice?.best && (!top || throwValue(s.dice.best).rank > throwValue(top.key).rank)) top = { id: s.id, key: s.dice.best }
  return top
}

// ---------------------------------------------------------------- invitation

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`)

/** Invitation for the group chat: link, code, the names exactly as entered. */
export function inviteMessage(e: Pick<Evening, 'players'>, link: string, code: string, when = ''): string {
  return [
    `🎲 Schocken${when.trim() ? ` – ${when.trim()}` : ''}`,
    '',
    'Würfeln am eigenen Handy: Link öffnen, Namen genau so eingeben wie unten, eigene PIN (4 Ziffern) ausdenken.',
    link,
    `Code: ${code}`,
    '',
    `Namen genau so: ${list(e.players.map((p) => p.name))}`,
  ].join('\n')
}

/** Short reminder for the ones not at the table yet. */
export function reminderMessage(names: string[], link: string, code: string): string {
  return `🎲 ${list(names)}: ${names.length === 1 ? 'Du fehlst' : 'Ihr fehlt'} noch am Online-Tisch! Link öffnen, Namen eingeben, PIN ausdenken – Code ${code}\n${link}`
}
