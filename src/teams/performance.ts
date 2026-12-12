// Performance ratings ("Bewertung") of the players for a match or a training session: one mark
// 0–5 per player (0 = did not play, 1 = total failure … 5 = very good), or – when switched on –
// points 1–5 per own criterion with a weight in percent (like a classic analysis sheet), giving a
// weighted total; plus one "Man of the Match". Can be entered or changed at any time afterwards.
// Personal data: stays on the device (match / attendance).
// Until scale 5 (stored as `scale: 5`) marks were 1–10; they are halved when read (rounded up).

export const MIN_MARK = 1
export const MAX_MARK = 5
/** Mark for "not played / not used" (shown grey, not counted in any average) */
export const NOT_PLAYED = 0
export const MARK_SCALE = 5

export const MARK_LEVELS: { mark: number; name: string; color: string }[] = [
  { mark: 5, name: 'sehr gut', color: '#2563eb' },
  { mark: 4, name: 'gut', color: '#16a34a' },
  { mark: 3, name: 'Durchschnitt', color: '#eab308' },
  { mark: 2, name: 'schwach', color: '#f97316' },
  { mark: 1, name: 'Totalversager', color: '#dc2626' },
  { mark: 0, name: 'nicht eingesetzt', color: '#94a3b8' },
]
export const MAX_CRITERIA = 10
const MAX_NOTE = 300

export interface RatingCriterion {
  id: string
  name: string
  /** Relative weight in percent (the totals are normalised, so they need not add up to 100) */
  weight: number
}

export interface PlayerRating {
  /** Overall mark 0–5 (simple mode; 0 = not played, also in the detailed mode) */
  score?: number
  /** Points 1–5 per criterion id (detailed mode) */
  parts?: Record<string, number>
  note?: string
}

export interface Ratings {
  /** Mark scale: always 5 when written (missing in old data = marks 1–10) */
  scale?: 5
  /** Player id of the "Man of the Match" (missing = none) */
  motm?: string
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
const isOldMark = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 10
const isMark = (v: unknown, min = MIN_MARK): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= MAX_MARK
const clampMark = (n: number, min = MIN_MARK) => Math.min(MAX_MARK, Math.max(min, Math.round(n)))
/** Old mark 1–10 → 1–5 (1–2 → 1, 3–4 → 2, … 9–10 → 5). */
export const fromOldMark = (n: number) => Math.min(MAX_MARK, Math.max(MIN_MARK, Math.ceil(n / 2)))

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
  const old = value.scale !== MARK_SCALE
  const players: Record<string, PlayerRating> = {}
  for (const [id, r] of Object.entries(value.players)) {
    if (!isRecord(r)) continue
    const rating: PlayerRating = {}
    if (old ? isOldMark(r.score) : isMark(r.score, NOT_PLAYED)) rating.score = old ? fromOldMark(r.score as number) : (r.score as number)
    if (isRecord(r.parts)) {
      const parts = Object.fromEntries(
        Object.entries(r.parts)
          .filter(([, n]) => (old ? isOldMark(n) : isMark(n)))
          .map(([k, n]) => [k, old ? fromOldMark(n as number) : n]),
      ) as Record<string, number>
      if (Object.keys(parts).length) rating.parts = parts
    }
    if (typeof r.note === 'string' && r.note.trim()) rating.note = r.note.slice(0, MAX_NOTE)
    if (Object.keys(rating).length) players[id] = rating
  }
  const criteria = criteriaFromData(value.criteria)
  const detailed = value.detailed === true
  const motm = typeof value.motm === 'string' && value.motm ? value.motm : null
  if (!Object.keys(players).length && !detailed && !motm) return null
  return { scale: MARK_SCALE, ...(motm ? { motm } : {}), ...(detailed ? { detailed: true as const } : {}), ...(criteria ? { criteria } : {}), players }
}

/** Ratings with the empty parts removed; null when nothing is left. */
function tidy(r: Ratings): Ratings | null {
  const players = Object.fromEntries(Object.entries(r.players).filter(([, p]) => Object.keys(p).length > 0))
  if (!Object.keys(players).length && !r.detailed && !r.motm) return null
  return { ...r, scale: MARK_SCALE, players }
}

const emptyRatings = (): Ratings => ({ scale: MARK_SCALE, players: {} })

function withPlayer(r: Ratings | undefined, playerId: string, change: (p: PlayerRating) => PlayerRating): Ratings | null {
  const base = r ?? emptyRatings()
  return tidy({ ...base, players: { ...base.players, [playerId]: change({ ...(base.players[playerId] ?? {}) }) } })
}

/** Sets (or with null clears) the overall mark; 0 = not played (then no Man of the Match). */
export function withScore(r: Ratings | undefined, playerId: string, score: number | null): Ratings | null {
  const next = withPlayer(r, playerId, (p) => {
    if (score === null) delete p.score
    else p.score = clampMark(score, NOT_PLAYED)
    return p
  })
  if (next && score === NOT_PLAYED && next.motm === playerId) return tidy(withoutMotm(next))
  return next
}

const withoutMotm = (r: Ratings): Ratings => {
  const { motm: _m, ...rest } = r
  return rest
}

/**
 * Pre-sets "not played" (0) for these players – only where nothing is entered yet (no mark, no
 * points), so a later hand-made mark is never overwritten. Unchanged ratings come back as they are.
 */
export function withSuggestedZeros(r: Ratings | undefined, playerIds: string[]): Ratings | undefined {
  const todo = playerIds.filter((id) => {
    const p = r?.players[id]
    return !p || (p.score === undefined && !p.parts)
  })
  if (todo.length === 0) return r
  let next: Ratings | null = r ?? emptyRatings()
  for (const id of todo) next = withScore(next ?? undefined, id, NOT_PLAYED)
  return next ?? undefined
}

/** Sets the Man of the Match, or clears it when this player is it already (toggle). */
export function withMotm(r: Ratings | undefined, playerId: string): Ratings | null {
  const base = r ?? emptyRatings()
  return tidy(base.motm === playerId ? withoutMotm(base) : { ...base, motm: playerId })
}

export const isMotm = (r: Ratings | undefined | null, playerId: string) => !!r && r.motm === playerId

/** Marked as "not played" (mark 0). */
export const notPlayed = (r: Ratings | undefined | null, playerId: string) => r?.players[playerId]?.score === NOT_PLAYED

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
  const base = r ?? emptyRatings()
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
 * (weights of missing criteria are left out), else the overall mark. Null when nothing is given
 * or the player did not play (mark 0) – so averages only count players who played.
 */
export function ratingTotal(r: Ratings | undefined, playerId: string): number | null {
  const p = r?.players[playerId]
  if (!p || p.score === NOT_PLAYED) return null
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

/** Level of a mark (averages rounded: 3,5 counts as 4). */
export function markLevel(n: number) {
  const m = n <= 0 ? 0 : Math.min(MAX_MARK, Math.max(MIN_MARK, Math.round(n)))
  return MARK_LEVELS.find((l) => l.mark === m)!
}

/** Colour of a mark: grey 0, red 1, orange 2, yellow 3, green 4, blue 5. */
export const markColor = (n: number): string => markLevel(n).color

/** "4 – gut" */
export const markLabel = (n: number) => `${n} – ${markLevel(n).name}`
