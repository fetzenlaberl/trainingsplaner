// Performance ratings ("Bewertung") of the players for a match or a training session: one mark
// 1–10 per player (10 = very good), or – when switched on – points 1–10 per own criterion with a
// weight in percent (like a classic analysis sheet), giving a weighted total. Can be entered or
// changed at any time afterwards. Personal data: stays on the device (match / attendance).

export const MIN_MARK = 1
export const MAX_MARK = 10
export const MAX_CRITERIA = 10
const MAX_NOTE = 300

export interface RatingCriterion {
  id: string
  name: string
  /** Relative weight in percent (the totals are normalised, so they need not add up to 100) */
  weight: number
}

export interface PlayerRating {
  /** Overall mark 1–10 (simple mode) */
  score?: number
  /** Points 1–10 per criterion id (detailed mode) */
  parts?: Record<string, number>
  note?: string
}

export interface Ratings {
  /** Detailed mode with criteria (missing = one mark per player) */
  detailed?: true
  /** Criteria as they were when rating (so later changes at the team do not alter old totals) */
  criteria?: RatingCriterion[]
  players: Record<string, PlayerRating>
}

/** Starting set, after a classic analysis sheet; changeable per team. */
export const DEFAULT_CRITERIA: RatingCriterion[] = [
  { id: 'technique', name: 'Technische Fertigkeiten', weight: 16 },
  { id: 'offense', name: 'Offensive', weight: 23 },
  { id: 'pressing', name: 'Pressingverhalten', weight: 13 },
  { id: 'setpieces', name: 'Standards/Ausführung', weight: 10 },
  { id: 'tactics', name: 'Taktisches Verständnis', weight: 32 },
  { id: 'headers', name: 'Kopfball/Fangverhalten', weight: 6 },
]

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isMark = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= MIN_MARK && v <= MAX_MARK
const clampMark = (n: number) => Math.min(MAX_MARK, Math.max(MIN_MARK, Math.round(n)))

export function criteriaFromData(value: unknown): RatingCriterion[] | null {
  if (!Array.isArray(value)) return null
  const list: RatingCriterion[] = []
  for (const c of value) {
    if (!isRecord(c) || typeof c.id !== 'string' || typeof c.name !== 'string' || list.some((x) => x.id === c.id)) continue
    const weight = typeof c.weight === 'number' && Number.isFinite(c.weight) ? Math.min(100, Math.max(0, Math.round(c.weight))) : 0
    list.push({ id: c.id, name: c.name.slice(0, 40), weight })
    if (list.length >= MAX_CRITERIA) break
  }
  return list.length ? list : null
}

/** Ratings read from storage; null when there are none. */
export function ratingsFromData(value: unknown): Ratings | null {
  if (!isRecord(value) || !isRecord(value.players)) return null
  const players: Record<string, PlayerRating> = {}
  for (const [id, r] of Object.entries(value.players)) {
    if (!isRecord(r)) continue
    const rating: PlayerRating = {}
    if (isMark(r.score)) rating.score = r.score
    if (isRecord(r.parts)) {
      const parts = Object.fromEntries(Object.entries(r.parts).filter(([, n]) => isMark(n))) as Record<string, number>
      if (Object.keys(parts).length) rating.parts = parts
    }
    if (typeof r.note === 'string' && r.note.trim()) rating.note = r.note.slice(0, MAX_NOTE)
    if (Object.keys(rating).length) players[id] = rating
  }
  const criteria = criteriaFromData(value.criteria)
  const detailed = value.detailed === true
  if (!Object.keys(players).length && !detailed) return null
  return { ...(detailed ? { detailed: true as const } : {}), ...(criteria ? { criteria } : {}), players }
}

/** Ratings with the empty parts removed; null when nothing is left. */
function tidy(r: Ratings): Ratings | null {
  const players = Object.fromEntries(Object.entries(r.players).filter(([, p]) => Object.keys(p).length > 0))
  if (!Object.keys(players).length && !r.detailed) return null
  return { ...r, players }
}

function withPlayer(r: Ratings | undefined, playerId: string, change: (p: PlayerRating) => PlayerRating): Ratings | null {
  const base = r ?? { players: {} }
  return tidy({ ...base, players: { ...base.players, [playerId]: change({ ...(base.players[playerId] ?? {}) }) } })
}

/** Sets (or with null clears) the overall mark. */
export function withScore(r: Ratings | undefined, playerId: string, score: number | null): Ratings | null {
  return withPlayer(r, playerId, (p) => {
    if (score === null) delete p.score
    else p.score = clampMark(score)
    return p
  })
}

/** Sets (or with null clears) the points of one criterion. */
export function withPart(r: Ratings | undefined, playerId: string, criterionId: string, points: number | null): Ratings | null {
  return withPlayer(r, playerId, (p) => {
    const parts = { ...(p.parts ?? {}) }
    if (points === null) delete parts[criterionId]
    else parts[criterionId] = clampMark(points)
    if (Object.keys(parts).length) p.parts = parts
    else delete p.parts
    return p
  })
}

export function withNote(r: Ratings | undefined, playerId: string, note: string): Ratings | null {
  return withPlayer(r, playerId, (p) => {
    if (note.trim()) p.note = note.slice(0, MAX_NOTE)
    else delete p.note
    return p
  })
}

/** Switches the detailed mode; it takes a snapshot of the team's criteria. */
export function withDetailed(r: Ratings | undefined, detailed: boolean, criteria: RatingCriterion[]): Ratings | null {
  const base = r ?? { players: {} }
  if (!detailed) {
    const { detailed: _d, ...rest } = base
    return tidy({ ...rest, ...(base.criteria ? { criteria: base.criteria } : {}) })
  }
  return tidy({ ...base, detailed: true, criteria: base.criteria ?? criteria })
}

/** Takes the team's current criteria into these ratings (points of removed criteria are dropped). */
export function withCriteria(r: Ratings, criteria: RatingCriterion[]): Ratings {
  const ids = new Set(criteria.map((c) => c.id))
  const players = Object.fromEntries(
    Object.entries(r.players).map(([id, p]) => {
      const parts = Object.fromEntries(Object.entries(p.parts ?? {}).filter(([k]) => ids.has(k)))
      const next: PlayerRating = { ...p }
      if (Object.keys(parts).length) next.parts = parts
      else delete next.parts
      return [id, next]
    }),
  )
  return { ...r, criteria, players }
}

/**
 * The total of a player, one decimal: in the detailed mode the weighted mean of the given points
 * (weights of missing criteria are left out), else the overall mark. Null when nothing is given.
 */
export function ratingTotal(r: Ratings | undefined, playerId: string): number | null {
  const p = r?.players[playerId]
  if (!p) return null
  if (r?.detailed && p.parts && r.criteria?.length) {
    let sum = 0
    let weights = 0
    for (const c of r.criteria) {
      const points = p.parts[c.id]
      if (points === undefined) continue
      const w = c.weight > 0 ? c.weight : 0
      sum += points * w
      weights += w
    }
    if (weights > 0) return Math.round((sum / weights) * 10) / 10
    const given = r.criteria.map((c) => p.parts![c.id]).filter((n): n is number => n !== undefined)
    if (given.length) return Math.round((given.reduce((a, b) => a + b, 0) / given.length) * 10) / 10
  }
  return p.score ?? null
}

/** Sum of the weights (shown as "Gesamtwert = 100 %"). */
export const weightSum = (criteria: RatingCriterion[]) => criteria.reduce((s, c) => s + Math.max(0, c.weight), 0)

/** Mean of the given totals of the rated players (one decimal), null without any. */
export function teamAverage(r: Ratings | undefined, playerIds: string[]): number | null {
  const totals = playerIds.map((id) => ratingTotal(r, id)).filter((n): n is number => n !== null)
  return totals.length ? Math.round((totals.reduce((a, b) => a + b, 0) / totals.length) * 10) / 10 : null
}

/** "7,5" */
export const markText = (n: number | null) => (n === null ? '–' : String(n).replace('.', ','))

/** Colour of a mark from red (1) over amber to green (10). */
export function markColor(n: number): string {
  if (n >= 8) return '#16a34a'
  if (n >= 6) return '#65a30d'
  if (n >= 4) return '#ca8a04'
  return '#dc2626'
}
