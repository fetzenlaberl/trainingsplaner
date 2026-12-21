import { tipGameFromData, type TipDay, type TipGame, type TipMatch } from './tipGame'

// Two devices changed the same tip game since they last agreed (e.g. an old match day was still
// open on one of them). Instead of letting one version overwrite the other, both are merged: nothing
// that exists on either device is lost. Where both have the same thing, the newer game wins; a match
// result is never replaced by "no result". Things deleted on only one device come back (that is the
// price of never losing entered data).

const byId = <T extends { id: string }>(newer: T[], older: T[], combine?: (n: T, o: T) => T): T[] => {
  const olderById = new Map(older.map((x) => [x.id, x]))
  const seen = new Set(newer.map((x) => x.id))
  return [...newer.map((n) => (combine && olderById.has(n.id) ? combine(n, olderById.get(n.id)!) : n)), ...older.filter((o) => !seen.has(o.id))]
}

const mergeMatch = (n: TipMatch, o: TipMatch): TipMatch => (n.result || !o.result ? n : { ...n, result: o.result })
const mergeDay = (n: TipDay, o: TipDay): TipDay => ({ ...n, matches: byId(n.matches, o.matches, mergeMatch) })

function mergeNested<T>(newer: Record<string, Record<string, T>> | undefined, older: Record<string, Record<string, T>> | undefined): Record<string, Record<string, T>> {
  const out: Record<string, Record<string, T>> = {}
  for (const key of new Set([...Object.keys(older ?? {}), ...Object.keys(newer ?? {})])) out[key] = { ...older?.[key], ...newer?.[key] }
  return out
}

/** Merges two versions of one tip game; the result counts as changed at `now`. */
export function mergeTipGames(a: TipGame, b: TipGame, now: number): TipGame {
  const [n, o] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a]
  const jokers = mergeNested(n.jokers, o.jokers)
  const expert = n.expert ?? o.expert
  return {
    ...n,
    teams: byId(n.teams, o.teams),
    days: byId(n.days, o.days, mergeDay),
    players: byId(n.players, o.players),
    tips: mergeNested(n.tips, o.tips),
    ...(Object.keys(jokers).length ? { jokers } : {}),
    ...(n.honors || o.honors ? { honors: byId(n.honors ?? [], o.honors ?? []) } : {}),
    ...(expert ? { expert: n.expert && o.expert ? { ...n.expert, tips: { ...o.expert.tips, ...n.expert.tips } } : expert } : {}),
    ...(n.online ?? o.online ? { online: n.online ?? o.online } : {}),
    createdAt: Math.min(n.createdAt, o.createdAt),
    updatedAt: now,
  }
}

/** The same for records as they travel (unchecked data from Drive); null if one of them is broken. */
export function mergeTipGameData(mine: unknown, theirs: unknown, now: number): unknown | null {
  const a = tipGameFromData(mine)
  const b = tipGameFromData(theirs)
  return a && b ? mergeTipGames(a, b, now) : null
}
