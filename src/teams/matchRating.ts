// Calculated match rating ("Touchline-Note") per own player, after the idea of the big rating apps:
// everyone starts at 6.5, each key moment adds or takes points, scaled by a factor for the role,
// limited to 3.0–10.0 and shown with one decimal. Only moments that one coach can tag reliably at
// the touchline count: goals, assists and cards from the events, big chances, ball wins, rescues,
// saves, errors and ball losses from the tags, goals against / clean sheet / win from the score.
// Nothing is stored: the rating is worked out from the match report whenever it is shown.
// Meant for the coaching staff only (not in messages or player sheets).

import { matchScore, minuteValue, sortedEvents, type Match } from './match'
import { liveMinute, livePhase } from './liveMatch'
import { matchLength } from './matchStats'
import type { MatchTag } from './matchTagData'
import { basePosition, type Position } from './team'

export const START_RATING = 6.5
export const MIN_RATING = 3
export const MAX_RATING = 10
/** Players with fewer minutes get no rating */
export const MIN_RATING_MINUTES = 10
/** Keepers and defenders need this many minutes for the clean-sheet bonus */
export const CLEAN_SHEET_MINUTES = 60

export type RatingRole = 'keeper' | 'defence' | 'midfield' | 'attack'

export const ROLE_LABELS: Record<RatingRole, string> = { keeper: 'TW', defence: 'ABW', midfield: 'MF', attack: 'ANG' }

export type RatingKey =
  | 'goal'
  | 'assist'
  | 'chanceCreated'
  | 'shotOnTarget'
  | 'recovery'
  | 'rescue'
  | 'save'
  | 'bigSave'
  | 'chanceMissed'
  | 'loss'
  | 'errorGoal'
  | 'penaltyConceded'
  | 'ownGoal'
  | 'yellow'
  | 'sentOff'
  | 'goalAgainst'
  | 'cleanSheet'
  | 'win'

/** The rating key: points per moment before the role factor. Changing a value here changes every rating. */
export const RATING_KEY: { key: RatingKey; label: string; points: number }[] = [
  { key: 'goal', label: 'Tor', points: 1.0 },
  { key: 'assist', label: 'Vorlage', points: 0.6 },
  { key: 'chanceCreated', label: 'Großchance herausgespielt', points: 0.3 },
  { key: 'shotOnTarget', label: 'Schuss aufs Tor', points: 0.1 },
  { key: 'recovery', label: 'Ballgewinn', points: 0.15 },
  { key: 'rescue', label: 'Rettungstat', points: 0.4 },
  { key: 'save', label: 'Parade', points: 0.25 },
  { key: 'bigSave', label: 'Elfer/Großchance gehalten', points: 0.6 },
  { key: 'chanceMissed', label: 'Großchance vergeben', points: -0.3 },
  { key: 'loss', label: 'Ballverlust', points: -0.2 },
  { key: 'errorGoal', label: 'Fehler vor Gegentor', points: -0.8 },
  { key: 'penaltyConceded', label: 'Elfmeter verursacht', points: -0.6 },
  { key: 'ownGoal', label: 'Eigentor', points: -0.8 },
  { key: 'yellow', label: 'Gelbe Karte', points: -0.2 },
  { key: 'sentOff', label: 'Rot / Gelb-Rot', points: -1.0 },
  { key: 'goalAgainst', label: 'Gegentor (TW/Abwehr)', points: -0.15 },
  { key: 'cleanSheet', label: 'Zu null (TW/Abwehr)', points: 0.3 },
  { key: 'win', label: 'Sieg', points: 0.2 },
]

/** Factors per role (missing = 1): what belongs to the role's job counts more. */
export const ROLE_FACTORS: Record<RatingRole, Partial<Record<RatingKey, number>>> = {
  keeper: { save: 1.25, bigSave: 1.25, rescue: 1.25, loss: 1.5 },
  defence: { recovery: 1.25, rescue: 1.25, goal: 1.25, chanceMissed: 0.8 },
  midfield: { assist: 1.25, chanceCreated: 1.25, recovery: 1.25 },
  attack: { chanceCreated: 1.25, recovery: 1.25, goal: 0.8 },
}

export interface RatingBand {
  min: number
  name: string
  color: string
}

/** Bands from the top; the first whose min is reached applies. */
export const RATING_BANDS: RatingBand[] = [
  { min: 9, name: 'herausragend', color: '#2563eb' },
  { min: 8, name: 'sehr gut', color: '#0891b2' },
  { min: 7, name: 'gut', color: '#16a34a' },
  { min: 6.5, name: 'Durchschnitt', color: '#ca8a04' },
  { min: 6, name: 'unter Durchschnitt', color: '#ea580c' },
  { min: MIN_RATING, name: 'schwach', color: '#dc2626' },
]

export function ratingBand(rating: number): RatingBand {
  return RATING_BANDS.find((b) => rating >= b.min) ?? RATING_BANDS[RATING_BANDS.length - 1]
}

/** "7,2" */
export function ratingText(rating: number): string {
  return rating.toLocaleString('de-AT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

/** Role group of a position; null = unknown (all factors 1, no goal-against / clean-sheet points). */
export function ratingRole(position: Position | null | undefined): RatingRole | null {
  const base = basePosition(position ?? null)
  switch (base) {
    case null:
      return null
    case 'TW':
      return 'keeper'
    case 'IV':
    case 'LV':
    case 'RV':
      return 'defence'
    case 'LA':
    case 'RA':
    case 'ST':
      return 'attack'
    default:
      return 'midfield'
  }
}

/** Rating key of one tag (own side), or null when the tag does not count. */
export function tagRatingKey(tag: Pick<MatchTag, 'action' | 'result'>): RatingKey | null {
  switch (tag.action) {
    case 'shot':
      return tag.result === 'onTarget' || tag.result === 'goal' ? 'shotOnTarget' : null
    case 'recovery':
      return 'recovery'
    case 'loss':
      return 'loss'
    case 'chance':
      return tag.result === 'created' ? 'chanceCreated' : tag.result === 'missed' ? 'chanceMissed' : null
    case 'rescue':
      return 'rescue'
    case 'keeper':
      return tag.result === 'bigSave' ? 'bigSave' : tag.result === 'save' ? 'save' : null
    case 'error':
      return tag.result === 'toGoal' ? 'errorGoal' : tag.result === 'penalty' ? 'penaltyConceded' : null
    default:
      return null
  }
}

export interface RatingItem {
  key: RatingKey
  label: string
  count: number
  /** Points of all these moments together, role factor included */
  points: number
}

export interface PlayerMatchRating {
  playerId: string
  name: string
  number: string
  role: RatingRole | null
  /** Minutes on the pitch so far; null when a minute needed for it is missing */
  minutes: number | null
  /** null = too few minutes (or did not play) */
  rating: number | null
  /** Moments that changed the rating, biggest effect first */
  items: RatingItem[]
}

interface Span {
  from: number | null
  to: number | null
}

/** Times on the pitch per player, up to `end` (open spans end there). */
function pitchSpans(match: Pick<Match, 'players' | 'events'>, end: number): Map<string, Span[]> {
  const spans = new Map<string, Span[]>()
  const open = new Map<string, number | null>()
  for (const p of match.players) {
    spans.set(p.playerId, [])
    if (p.role === 'starter') open.set(p.playerId, 0)
  }
  const close = (id: string | null, minute: number | null) => {
    if (!id || !open.has(id)) return
    spans.get(id)?.push({ from: open.get(id)!, to: minute })
    open.delete(id)
  }
  for (const e of sortedEvents(match.events)) {
    const raw = minuteValue(e.minute)
    const minute = Number.isFinite(raw) ? Math.min(Math.floor(raw), end) : null
    if (e.kind === 'sub') {
      close(e.playerId, minute)
      if (e.otherId && spans.has(e.otherId) && !open.has(e.otherId)) open.set(e.otherId, minute)
    } else if (e.kind === 'red' || e.kind === 'yellowRed') {
      close(e.playerId, minute)
    }
  }
  for (const id of [...open.keys()]) close(id, end)
  return spans
}

function spanMinutes(list: Span[]): number | null {
  let total = 0
  for (const s of list) {
    if (s.from === null || s.to === null) return null
    total += Math.max(0, s.to - s.from)
  }
  return total
}

/** On the pitch at this minute; an unknown minute counts for players who started and never left. */
function onPitchAt(list: Span[], minute: number | null, started: boolean): boolean {
  if (minute === null) return started && list.length === 1 && list[0].from === 0
  return list.some((s) => s.from !== null && s.to !== null && minute >= s.from && minute <= s.to)
}

export interface RatingOptions {
  /** Positions per squad player id (from the team; missing = unknown role) */
  positions?: Record<string, Position | null>
  /** Live: minutes played so far (default: the whole match) */
  upToMinute?: number
  /** The match is over: clean sheet and win count (default true when upToMinute is not given) */
  final?: boolean
}

/** Ratings of all own players of the report who played (bench players without minutes left out), best first. */
export function matchRatings(
  match: Pick<Match, 'players' | 'events' | 'tags' | 'durationMin' | 'goalsFor' | 'goalsAgainst'>,
  options: RatingOptions = {},
): PlayerMatchRating[] {
  const length = matchLength(match)
  const end = Math.max(0, Math.min(options.upToMinute ?? length, length))
  const final = options.final ?? options.upToMinute === undefined
  const spans = pitchSpans(match, end)
  const counts = new Map<string, Map<RatingKey, number>>()
  const add = (id: string | null, key: RatingKey, n = 1) => {
    if (!id || !spans.has(id)) return
    const m = counts.get(id) ?? new Map<RatingKey, number>()
    m.set(key, (m.get(key) ?? 0) + n)
    counts.set(id, m)
  }
  const roleOf = (id: string) => ratingRole(options.positions?.[id])
  const isBack = (id: string) => {
    const r = roleOf(id)
    return r === 'keeper' || r === 'defence'
  }
  const started = new Set(match.players.filter((p) => p.role === 'starter').map((p) => p.playerId))

  for (const e of match.events) {
    switch (e.kind) {
      case 'goal':
        add(e.playerId, 'goal')
        add(e.otherId, 'assist')
        break
      case 'ownGoal':
        add(e.playerId, 'ownGoal')
        break
      case 'yellow':
        add(e.playerId, 'yellow')
        break
      case 'yellowRed':
      case 'red':
        add(e.playerId, 'sentOff')
        break
    }
    if (e.kind === 'opponentGoal' || e.kind === 'ownGoal') {
      const raw = minuteValue(e.minute)
      const minute = Number.isFinite(raw) ? Math.min(Math.floor(raw), length) : null
      for (const [id, list] of spans) if (isBack(id) && onPitchAt(list, minute, started.has(id))) add(id, 'goalAgainst')
    }
  }
  for (const tag of match.tags ?? []) {
    if (tag.side !== 'own' || !tag.playerId) continue
    const key = tagRatingKey(tag)
    if (key) add(tag.playerId, key)
  }

  const score = final ? matchScore(match) : null
  const result: PlayerMatchRating[] = []
  for (const p of match.players) {
    const list = spans.get(p.playerId) ?? []
    if (list.length === 0) continue
    const minutes = spanMinutes(list)
    if (score && score.for > score.against) add(p.playerId, 'win')
    if (score && score.against === 0 && isBack(p.playerId) && (minutes ?? 0) >= CLEAN_SHEET_MINUTES) add(p.playerId, 'cleanSheet')
    const role = roleOf(p.playerId)
    const factors = role ? ROLE_FACTORS[role] : {}
    const items: RatingItem[] = []
    for (const def of RATING_KEY) {
      const count = counts.get(p.playerId)?.get(def.key) ?? 0
      if (count === 0) continue
      items.push({ key: def.key, label: def.label, count, points: Math.round(count * def.points * (factors[def.key] ?? 1) * 100) / 100 })
    }
    items.sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
    const enough = minutes === null ? true : minutes >= MIN_RATING_MINUTES
    const sum = items.reduce((s, i) => s + i.points, 0)
    const rating = enough ? Math.round(Math.min(MAX_RATING, Math.max(MIN_RATING, START_RATING + sum)) * 10) / 10 : null
    result.push({ playerId: p.playerId, name: p.name, number: p.number, role, minutes, rating, items })
  }
  return result.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || (Number.parseInt(a.number, 10) || 999) - (Number.parseInt(b.number, 10) || 999))
}

/** "+1,0" / "−0,3" */
export function pointsText(points: number): string {
  const text = Math.abs(points).toLocaleString('de-AT', { minimumFractionDigits: 1, maximumFractionDigits: 2 })
  return `${points < 0 ? '−' : '+'}${text}`
}

/** Ratings at this moment: during a live match up to the current minute, afterwards for the whole match. */
export function ratingsNow(
  match: Pick<Match, 'players' | 'events' | 'tags' | 'durationMin' | 'goalsFor' | 'goalsAgainst' | 'live'>,
  positions: Record<string, Position | null>,
  now: number,
): PlayerMatchRating[] {
  const phase = livePhase(match)
  if (phase === 'ended' || phase === 'before') return matchRatings(match, { positions })
  const minute = Math.floor(minuteValue(liveMinute(match, now)))
  return matchRatings(match, { positions, upToMinute: Number.isFinite(minute) ? minute : 0, final: false })
}
