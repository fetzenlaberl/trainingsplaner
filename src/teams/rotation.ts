// Substitution plan of a match ("Wechselplan"): who is on the pitch in which part of the match,
// so everyone gets about the same playing time. Stored at the match report.

export interface RotationPeriod {
  /** Start minute (inclusive) */
  start: number
  /** End minute (exclusive) */
  end: number
  /** Player ids on the pitch in this period */
  ids: string[]
}

export interface Rotation {
  /** Players on the pitch at the same time (keeper included) */
  onField: number
  /** Minutes between changes; 0 = only at half-time */
  everyMin: number
  /** Keeper who plays the whole match; null = the keeper rotates like everyone */
  keeperId: string | null
  periods: RotationPeriod[]
  /** Start minutes of changes already done or skipped in the live match (missing = none) */
  handled?: number[]
}

export const ON_FIELD_CHOICES = [4, 5, 6, 7, 8, 9, 10, 11]
export const EVERY_CHOICES: { value: number; label: string }[] = [
  { value: 0, label: 'nur zur Halbzeit' },
  { value: 5, label: 'alle 5 Minuten' },
  { value: 10, label: 'alle 10 Minuten' },
  { value: 15, label: 'alle 15 Minuten' },
  { value: 20, label: 'alle 20 Minuten' },
]

/** Period boundaries: every `everyMin` from the kick-off of each half (half-time always is one). */
export function periodBounds(length: number, everyMin: number): [number, number][] {
  const half = Math.round(length / 2)
  const halves: [number, number][] = [
    [0, half],
    [half, length],
  ]
  const result: [number, number][] = []
  for (const [from, to] of halves) {
    if (everyMin <= 0) {
      result.push([from, to])
      continue
    }
    for (let start = from; start < to; start += everyMin) {
      const end = Math.min(to, start + everyMin)
      // A short rest (under half an interval) is added to the period before.
      if (to - end > 0 && to - end < everyMin / 2) {
        result.push([start, to])
        break
      }
      result.push([start, end])
    }
  }
  return result
}

export interface PlanPlayer {
  id: string
  /** Starting eleven in the report: preferred for the first period */
  starter: boolean
}

/**
 * Fair plan: in each period the players with the fewest minutes so far play (ties: who is already
 * on stays on, then starters, then squad order). A fixed keeper plays throughout.
 */
export function suggestRotation(
  players: PlanPlayer[],
  settings: { onField: number; everyMin: number; keeperId: string | null },
  length: number,
): Rotation {
  const keeper = settings.keeperId && players.some((p) => p.id === settings.keeperId) ? settings.keeperId : null
  const field = players.filter((p) => p.id !== keeper)
  const slots = Math.max(0, Math.min(field.length, settings.onField - (keeper ? 1 : 0)))
  const minutes = new Map(field.map((p) => [p.id, 0]))
  const order = new Map(field.map((p, i) => [p.id, i]))
  let previous = new Set<string>()
  const periods: RotationPeriod[] = periodBounds(length, settings.everyMin).map(([start, end], index) => {
    const chosen = [...field]
      .sort(
        (a, b) =>
          minutes.get(a.id)! - minutes.get(b.id)! ||
          Number(previous.has(b.id)) - Number(previous.has(a.id)) ||
          (index === 0 ? Number(b.starter) - Number(a.starter) : 0) ||
          order.get(a.id)! - order.get(b.id)!,
      )
      .slice(0, slots)
      .map((p) => p.id)
    for (const id of chosen) minutes.set(id, minutes.get(id)! + (end - start))
    previous = new Set(chosen)
    const ids = [...(keeper ? [keeper] : []), ...field.filter((p) => chosen.includes(p.id)).map((p) => p.id)]
    return { start, end, ids }
  })
  return { onField: settings.onField, everyMin: settings.everyMin, keeperId: keeper, periods }
}

/** Puts a player on or takes him off the pitch in one period. */
export function togglePlayer(rotation: Rotation, periodIndex: number, playerId: string): Rotation {
  return {
    ...rotation,
    periods: rotation.periods.map((p, i) =>
      i !== periodIndex ? p : { ...p, ids: p.ids.includes(playerId) ? p.ids.filter((id) => id !== playerId) : [...p.ids, playerId] },
    ),
  }
}

/** Planned minutes per player id. */
export function plannedMinutes(rotation: Rotation): Map<string, number> {
  const result = new Map<string, number>()
  for (const p of rotation.periods) for (const id of p.ids) result.set(id, (result.get(id) ?? 0) + p.end - p.start)
  return result
}

export interface RotationChange {
  minute: number
  /** Coming on */
  on: string[]
  /** Going off */
  off: string[]
}

/** The changes at the start of each period after the first (periods without a change are left out). */
export function rotationChanges(rotation: Rotation): RotationChange[] {
  const changes: RotationChange[] = []
  for (let i = 1; i < rotation.periods.length; i++) {
    const before = new Set(rotation.periods[i - 1].ids)
    const now = new Set(rotation.periods[i].ids)
    const on = rotation.periods[i].ids.filter((id) => !before.has(id))
    const off = rotation.periods[i - 1].ids.filter((id) => !now.has(id))
    if (on.length || off.length) changes.push({ minute: rotation.periods[i].start, on, off })
  }
  return changes
}

/** Valid plan from stored data; null when broken. Unknown players are dropped from the periods. */
export function rotationFromData(value: unknown, playerIds: Set<string>): Rotation | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  const int = (x: unknown, min: number, max: number) => typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max
  if (!int(v.onField, 1, 11) || !int(v.everyMin, 0, 60) || !Array.isArray(v.periods) || v.periods.length === 0 || v.periods.length > 40) return null
  const periods: RotationPeriod[] = []
  for (const p of v.periods) {
    if (typeof p !== 'object' || p === null) return null
    const r = p as Record<string, unknown>
    if (!int(r.start, 0, 200) || !int(r.end, 1, 200) || (r.end as number) <= (r.start as number) || !Array.isArray(r.ids)) return null
    const ids = [...new Set(r.ids.filter((id): id is string => typeof id === 'string' && playerIds.has(id)))]
    periods.push({ start: r.start as number, end: r.end as number, ids })
  }
  const keeperId = typeof v.keeperId === 'string' && playerIds.has(v.keeperId) ? v.keeperId : null
  const handled = Array.isArray(v.handled) ? [...new Set(v.handled.filter((m): m is number => int(m, 0, 200)))] : []
  return { onField: v.onField as number, everyMin: v.everyMin as number, keeperId, periods, ...(handled.length ? { handled } : {}) }
}

/** "10': rein 7 Ben, 9 Cem – raus 4 Dora, 5 Emil" */
export function changeText(change: RotationChange, label: (id: string) => string): string {
  const parts = [
    change.on.length ? `rein ${change.on.map(label).join(', ')}` : '',
    change.off.length ? `raus ${change.off.map(label).join(', ')}` : '',
  ].filter(Boolean)
  return `${change.minute}': ${parts.join(' – ')}`
}

/** "0–10'" */
export function periodText(period: Pick<RotationPeriod, 'start' | 'end'>): string {
  return `${period.start}–${period.end}'`
}

/** Periods whose number of players differs from the planned number on the pitch. */
export function wrongCounts(rotation: Rotation): number[] {
  return rotation.periods.flatMap((p, i) => (p.ids.length !== rotation.onField ? [i] : []))
}

/**
 * Line-up that fits the plan: who plays in the first period starts, the other planned players sit
 * on the bench; `dropIds` (e.g. players who are out) leave the line-up.
 */
export function lineupForPlan<P extends { playerId: string; role: 'starter' | 'bench' }>(players: P[], rotation: Rotation, dropIds: Set<string> = new Set()): P[] {
  const first = new Set(rotation.periods[0]?.ids ?? [])
  return players.filter((p) => !dropIds.has(p.playerId)).map((p) => ({ ...p, role: first.has(p.playerId) ? 'starter' : 'bench' }))
}
