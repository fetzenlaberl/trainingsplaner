import { schockDataFrom, type SchockData } from './bank'
import type { CashEntry, Evening } from './evening'

// Two devices changed the Schocken record since they last agreed (e.g. cash booked on the phone while
// the old state was still open on the tablet). The newer state wins for single values; cash entries,
// movements and past evenings are joined by id, so nothing booked on either device is lost. A payment
// or a cancellation is never taken back. Things deleted on only one device come back (the price of
// never losing entered money).

const byId = <T extends { id: string }>(newer: T[], older: T[], combine?: (n: T, o: T) => T): T[] => {
  const olderById = new Map(older.map((x) => [x.id, x]))
  const seen = new Set(newer.map((x) => x.id))
  return [...newer.map((n) => (combine && olderById.has(n.id) ? combine(n, olderById.get(n.id)!) : n)), ...older.filter((o) => !seen.has(o.id))]
}

const mergeEntry = (n: CashEntry, o: CashEntry): CashEntry => ({
  ...n,
  paid: n.paid || o.paid,
  ...(n.paidDate ?? o.paidDate ? { paidDate: n.paidDate ?? o.paidDate } : {}),
  ...(n.consumed || o.consumed ? { consumed: true } : {}),
})

/** Merges two versions of the Schocken record; the result counts as changed at `now`. */
export function mergeSchockRecords(a: SchockData, b: SchockData, now: number): SchockData {
  const [n, o] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a]
  let entries = byId(n.entries, o.entries, mergeEntry)
  let evening: Evening | null = n.evening
  const ended = new Set(n.past.map((p) => p.id))
  if (n.evening && o.evening && n.evening.id === o.evening.id) {
    evening = { ...n.evening, ledger: byId(n.evening.ledger, o.evening.ledger, mergeEntry) }
  } else if (!n.evening && o.evening && !ended.has(o.evening.id) && !n.entries.some((e) => o.evening!.ledger.some((l) => l.id === e.id))) {
    evening = o.evening
  } else if (n.evening && o.evening) {
    // a different evening on the other device: its cash must not vanish
    entries = byId(entries, o.evening.ledger.filter((l) => !n.evening!.ledger.some((x) => x.id === l.id)), mergeEntry)
  }
  const movements = byId(n.movements, o.movements, (x, y) => (x.reversed || y.reversed ? { ...x, reversed: true } : x))
  return {
    ...n,
    evening,
    entries,
    movements,
    past: byId(n.past, o.past).slice(0, 200),
    ...((n.cashArchive?.length ?? 0) + (o.cashArchive?.length ?? 0) > 0 ? { cashArchive: byId(n.cashArchive ?? [], o.cashArchive ?? []).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 200) } : {}),
    ...(n.diceRules ?? o.diceRules ? { diceRules: n.diceRules ?? o.diceRules } : {}),
    updatedAt: now,
  }
}

/** The same for records as they travel (unchecked data from Drive). */
export function mergeSchockData(mine: unknown, theirs: unknown, now: number): unknown | null {
  const a = schockDataFrom(mine)
  const b = schockDataFrom(theirs)
  return mergeSchockRecords(a, b, now)
}
