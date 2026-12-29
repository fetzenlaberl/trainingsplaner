// Taking over the home programme records (who did what) from one squad to another, e.g. when
// "SC Mautern HP27" is replaced by the bigger squad "SC Mautern 2027". Players are matched by
// name and number (the squads have different ids), nothing is deleted from the source and nothing
// of the target is overwritten unless the coach says so.

import { matchPlayers } from './homeProgramFile'
import { programPeriods, type HomeProgram, type HomeStatus } from './homeProgram'
import type { Team } from './team'

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLocaleLowerCase('de')

/** Squad name without year and "HP" suffixes: "SC Mautern HP27" and "SC Mautern 2027" give "sc mautern". */
export function teamStem(name: string): string {
  const words = norm(name.replace(/\(kopie\)/gi, ' '))
    .split(' ')
    .filter((w) => w && !/^(hp)?\d{2,4}([/-]\d{2,4})?$/.test(w) && !/^hp$/.test(w))
  return words.join(' ')
}

/** Other squads, those with the same name stem first. */
export function transferSources(teams: Team[], target: Team): { team: Team; sameStem: boolean }[] {
  const stem = teamStem(target.name)
  return teams
    .filter((t) => t.id !== target.id)
    .map((team) => ({ team, sameStem: !!stem && teamStem(team.name) === stem }))
    .sort((a, b) => Number(b.sameStem) - Number(a.sameStem) || a.team.name.localeCompare(b.team.name, 'de'))
}

/** Source player id → target player id (removed source players are matched too, their records stay valid). */
export function playerMap(source: Team, target: Team): { map: Map<string, string>; unmatched: string[] } {
  const all = [...source.players, ...(source.trash ?? [])]
  const { matched } = matchPlayers(
    all.map((p) => ({ number: p.number, name: p.name, statuses: {} })),
    target,
  )
  const map = new Map<string, string>()
  matched.forEach((targetId, i) => map.set(all[i].id, targetId))
  return { map, unmatched: source.players.filter((p) => !map.has(p.id)).map((p) => p.name.trim() || `Nr. ${p.number}`) }
}

export interface TransferItem {
  source: HomeProgram
  /** Same title and period already in the target: records are merged into it */
  twin?: HomeProgram
  /** Records that go over (new or equal to what the target has) */
  added: number
  /** Records of players without a counterpart in the target */
  dropped: number
  /** Same period and player but a different status or mark */
  conflicts: number
  /** Records in periods the twin does not have */
  noPeriod: number
}

const sameProgram = (a: HomeProgram, b: HomeProgram) => norm(a.title) === norm(b.title) && a.from === b.from && a.to === b.to

/** What taking over each programme of the source would do. */
export function planTransfer(sources: HomeProgram[], targets: HomeProgram[], map: Map<string, string>): TransferItem[] {
  return sources.map((source) => {
    const twin = targets.find((t) => sameProgram(source, t))
    const valid = new Set(programPeriods(twin ?? source))
    const item: TransferItem = { source, ...(twin ? { twin } : {}), added: 0, dropped: 0, conflicts: 0, noPeriod: 0 }
    const visit = <T,>(from: Record<string, Record<string, T>> | undefined, own: Record<string, Record<string, T>> | undefined) => {
      for (const [period, byPlayer] of Object.entries(from ?? {})) {
        for (const [playerId, value] of Object.entries(byPlayer)) {
          const to = map.get(playerId)
          if (!to) item.dropped++
          else if (!valid.has(period)) item.noPeriod++
          else if (own?.[period]?.[to] === undefined) item.added++
          else if (own[period][to] !== value) item.conflicts++
        }
      }
    }
    visit<HomeStatus>(source.results, twin?.results)
    return item
  })
}

/**
 * The programmes to store in the target squad. A programme without twin becomes a copy with a new id;
 * with a twin the records are merged into it. With `overwrite` the source wins on conflicts.
 * Marks follow their status entry.
 */
export function applyTransfer(items: TransferItem[], map: Map<string, string>, targetId: string, overwrite: boolean, now: number, newId: () => string): HomeProgram[] {
  return items.map(({ source, twin }) => {
    const base: HomeProgram = twin ?? { ...structuredClone(source), id: newId(), teamId: targetId, results: {}, scores: undefined, scoreScale: undefined, rpe: undefined, createdAt: now }
    const valid = new Set(programPeriods(base))
    const results: HomeProgram['results'] = structuredClone(base.results)
    const scores: Record<string, Record<string, number>> = structuredClone(base.scores ?? {})
    const rpe: Record<string, Record<string, number>> = structuredClone(base.rpe ?? {})
    for (const [period, byPlayer] of Object.entries(source.results)) {
      if (!valid.has(period)) continue
      for (const [playerId, status] of Object.entries(byPlayer)) {
        const to = map.get(playerId)
        if (!to) continue
        const have = results[period]?.[to]
        if (have !== undefined && have !== status && !overwrite) continue
        ;(results[period] ??= {})[to] = status
        const mark = source.scores?.[period]?.[playerId]
        if (mark !== undefined) (scores[period] ??= {})[to] = mark
        else if (have !== status && scores[period]) delete scores[period][to]
        const effort = source.rpe?.[period]?.[playerId]
        if (effort !== undefined) (rpe[period] ??= {})[to] = effort
      }
    }
    // marks without a status entry
    for (const [period, byPlayer] of Object.entries(source.scores ?? {})) {
      if (!valid.has(period)) continue
      for (const [playerId, mark] of Object.entries(byPlayer)) {
        const to = map.get(playerId)
        if (!to || source.results[period]?.[playerId] !== undefined) continue
        if (scores[period]?.[to] !== undefined && scores[period][to] !== mark && !overwrite) continue
        ;(scores[period] ??= {})[to] = mark
      }
    }
    const next: HomeProgram = { ...base, results, updatedAt: now }
    delete next.scores
    delete next.scoreScale
    delete next.rpe
    const rpeKept = Object.fromEntries(Object.entries(rpe).filter(([, r]) => Object.keys(r).length))
    if (Object.keys(rpeKept).length) next.rpe = rpeKept
    if (Object.values(scores).some((s) => Object.keys(s).length)) {
      next.scores = Object.fromEntries(Object.entries(scores).filter(([, s]) => Object.keys(s).length))
      next.scoreScale = 5
    }
    return next
  })
}
