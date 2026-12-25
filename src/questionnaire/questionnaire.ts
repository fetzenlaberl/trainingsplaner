import { clubFromData, emptyClub, type ClubPart } from './club'
import { manifestFromData, type Manifest } from './manifest'
import { snapshotsFromData, type SeasonSnapshot } from './seasons'

// TPEX questionnaire ("Teamentwicklung"): every player answers the same questions about motivation,
// goals, values, roles, squad structure, position and self-image. Works for any club (name, league,
// season, crest and the standings table are part of the form). The answers can name other children
// (captain, room mates), so they stay on this device only: no Drive sync, no backup, no server.

export type RoleKey = 'leader' | 'wizard' | 'worker'

export const ROLES: { key: RoleKey; name: string; hint: string }[] = [
  { key: 'leader', name: 'Anführer', hint: 'Verantwortung übernehmen, Zuversicht verbreiten, mit gutem Beispiel vorangehen' },
  { key: 'wizard', name: 'Zauberer (Künstler)', hint: 'Kreativität einbringen, Spiele entscheiden, Spielfreude ausstrahlen' },
  { key: 'worker', name: 'Arbeiter', hint: 'Immer Vollgas, jeden Zweikampf annehmen, positive Einstellung' },
]

/** The 15 attributes of the original sheet; the trainer can change them in the template. */
export const DEFAULT_VALUES: string[] = [
  'Teamgeist',
  'Hierarchie',
  'Kommunikation',
  'Unterstützung',
  'Spielfreude',
  '(Selbst-)Disziplin',
  'Motivation/Bereitschaft',
  'Kampfgeist',
  'Organisation',
  'Vereinsbindung',
  'Mut',
  'Respekt',
  'Vertrauen',
  'Mentalität',
  'Takt. Flexibilität',
]

export interface FormHeader {
  club: string
  team: string
  /** League, e.g. "2. Landesliga West" (used in the introduction) */
  league: string
  season: string
  title: string
  /** Last match of the season, as it reads in the text ("gegen MELK am 7. Juni 2024") */
  lastMatch: string
  /** Crest as a small picture (data URL); empty = none */
  crest: string
}

/** One line of a league table. */
export interface TableRow {
  rank: number
  name: string
  played: number | null
  won: number | null
  draw: number | null
  lost: number | null
  /** "31:19" */
  goals: string
  diff: number | null
  points: number
}

export interface FormSettings {
  /** How many values a player ticks */
  pickCount: number
  /** Names offered for the room, commanders and captain questions (one per player) */
  squad: string[]
  values: string[]
  /** League table at the time of the survey (question 2.2 and "Welcher Platz? wie viele Punkte?") */
  table: TableRow[]
  /** Name of the own team in the table (to mark it) */
  ownTeam: string
  /** Which parts the sheet shows */
  sections: { goals: boolean; values: boolean; structure: boolean; personal: boolean; position: boolean; selfview: boolean }
}

/** A player's mark on one of the two pitches (0–1 of width and length; the own goal is at the bottom). */
export interface PitchMark {
  x: number
  y: number
  /** Formation key (src/teams/formations.ts) or '' when placed freely */
  formation: string
  /** Index of the highlighted slot in the formation, -1 = none */
  slot: number
  /** Fixed: the mark cannot be moved any more */
  fixed: boolean
}

export interface Answer {
  id: string
  player: string
  /** Initials for the marks on the pitch */
  initials: string
  /** Date as typed or picked (yyyy-mm-dd) */
  date: string
  reasons: [string, string, string]
  dream: string
  minimum: string
  /** Names of the teams that surely stay behind us (from the table, or typed) */
  behind: string[]
  values: string[]
  valueNotes: Record<string, string>
  role: RoleKey | ''
  roommates: [string, string, string]
  commanders: [string, string]
  /** 4.3 Kapitän, Nr1 and Nr2 */
  captain: string
  captain2: string
  /** 5.1 to 5.3 */
  aims: string
  help: string
  develop: string
  /** "Welcher Platz? wie viele Punkte?" */
  guessPlace: string
  guessPoints: string
  /** Position on the pitch with own and with opponent's possession, and why */
  pitchOwn: PitchMark | null
  pitchOpp: PitchMark | null
  positionReason: string
  /** 5a.1 to 5a.4 */
  selfView: string
  fitness: string
  improve: string
  idea: string
  /** Club part: how well the player knows each principle (1–5, by code), the up to 3 he wants to work on, his main virtue, what he needs from the coach */
  principleRatings: Record<string, number>
  principleFocus: string[]
  virtuePick: string
  needFromCoach: string
  updatedAt: number
}

export interface FormData {
  header: FormHeader
  settings: FormSettings
  /** The part special to the club (mountain, virtues, principles, planning, coach) */
  club: ClubPart
  /** The edited manifest (null = not drafted yet) */
  manifest: Manifest | null
  /** Closed seasons (answers of earlier years, for the comparison) */
  archive: SeasonSnapshot[]
  answers: Answer[]
}

export const emptyHeader = (): FormHeader => ({ club: '', team: '', league: '', season: defaultSeason(new Date()), title: 'TEAMENTWICKLUNG', lastMatch: '', crest: '' })

export function emptyData(): FormData {
  return {
    header: emptyHeader(),
    settings: {
      pickCount: 5,
      squad: [],
      values: [...DEFAULT_VALUES],
      table: [],
      ownTeam: '',
      sections: { goals: true, values: true, structure: true, personal: true, position: true, selfview: true },
    },
    club: emptyClub(),
    manifest: null,
    archive: [],
    answers: [],
  }
}

/** "2026/27" for a date from July on, otherwise "2025/26". */
export function defaultSeason(now: Date): string {
  const y = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1
  return `${y}/${String((y + 1) % 100).padStart(2, '0')}`
}

const isoDay = (now: number) => new Date(now).toISOString().slice(0, 10)

/** Initials of a name ("Max Mustermann" → "MM"). */
export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((p) => p[0].toUpperCase())
    .join('')
}

export function emptyAnswer(id: string, now: number, player = ''): Answer {
  return {
    id,
    player,
    initials: initialsOf(player),
    date: isoDay(now),
    reasons: ['', '', ''],
    dream: '',
    minimum: '',
    behind: [],
    values: [],
    valueNotes: {},
    role: '',
    roommates: ['', '', ''],
    commanders: ['', ''],
    captain: '',
    captain2: '',
    aims: '',
    help: '',
    develop: '',
    guessPlace: '',
    guessPoints: '',
    pitchOwn: null,
    pitchOpp: null,
    positionReason: '',
    selfView: '',
    fitness: '',
    improve: '',
    idea: '',
    principleRatings: {},
    principleFocus: [],
    virtuePick: '',
    needFromCoach: '',
    updatedAt: now,
  }
}

const str = (v: unknown, max = 2000): string => (typeof v === 'string' ? v.slice(0, max) : '')
const strList = (v: unknown, n: number): string[] => Array.from({ length: n }, (_, i) => str(Array.isArray(v) ? v[i] : '', 120))
const num01 = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null)
const intOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)

/** Ticks or unticks a value; a further value beyond the limit is refused (returns the same list). */
export function toggleValue(values: string[], value: string, limit: number): string[] {
  if (values.includes(value)) return values.filter((v) => v !== value)
  return values.length >= limit ? values : [...values, value]
}

function markFromData(v: unknown): PitchMark | null {
  if (!v || typeof v !== 'object') return null
  const m = v as Partial<PitchMark>
  const x = num01(m.x)
  const y = num01(m.y)
  if (x === null || y === null) return null
  return { x, y, formation: str(m.formation, 20), slot: typeof m.slot === 'number' && Number.isInteger(m.slot) && m.slot >= -1 && m.slot < 11 ? m.slot : -1, fixed: m.fixed === true }
}

/** Checks one stored answer; broken ones are dropped. */
export function answerFromData(v: unknown): Answer | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const a = v as Partial<Answer> & { personal?: { goals?: unknown; appearances?: unknown; assists?: unknown } }
  if (typeof a.id !== 'string' || !a.id) return null
  const notes: Record<string, string> = {}
  if (a.valueNotes && typeof a.valueNotes === 'object') for (const [k, t] of Object.entries(a.valueNotes)) if (typeof t === 'string') notes[k.slice(0, 80)] = t.slice(0, 600)
  // Version 1 stored the teams behind us as text (one per line) and the goals in three small fields.
  const behind = Array.isArray(a.behind) ? a.behind.filter((x): x is string => typeof x === 'string') : str(a.behind, 600).split('\n').map((x) => x.trim()).filter(Boolean)
  const p = a.personal
  const oldAims = p ? [`Tore: ${str(p.goals, 20)}`, `Einsätze: ${str(p.appearances, 20)}`, `Vorlagen: ${str(p.assists, 20)}`].filter((x) => !x.endsWith(': ')).join(', ') : ''
  const player = str(a.player, 80)
  return {
    id: a.id,
    player,
    initials: str(a.initials, 4) || initialsOf(player),
    date: str(a.date, 10),
    reasons: strList(a.reasons, 3) as Answer['reasons'],
    dream: str(a.dream, 40),
    minimum: str(a.minimum, 40),
    behind: behind.map((x) => x.slice(0, 80)).slice(0, 40),
    values: Array.isArray(a.values) ? a.values.filter((x): x is string => typeof x === 'string').slice(0, 15) : [],
    valueNotes: notes,
    role: a.role === 'leader' || a.role === 'wizard' || a.role === 'worker' ? a.role : '',
    roommates: strList(a.roommates, 3) as Answer['roommates'],
    commanders: strList(a.commanders, 2) as Answer['commanders'],
    captain: str(a.captain, 120),
    captain2: str(a.captain2, 120),
    aims: str(a.aims, 1000) || oldAims,
    help: str(a.help, 1000),
    develop: str(a.develop, 1000),
    guessPlace: str(a.guessPlace, 10),
    guessPoints: str(a.guessPoints, 10),
    pitchOwn: markFromData(a.pitchOwn),
    pitchOpp: markFromData(a.pitchOpp),
    positionReason: str(a.positionReason, 1000),
    selfView: str(a.selfView, 1500),
    fitness: str(a.fitness, 2),
    improve: str(a.improve, 1000),
    idea: str(a.idea, 1000),
    principleRatings: ratingsFromData(a.principleRatings),
    principleFocus: Array.isArray(a.principleFocus) ? a.principleFocus.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 6)).slice(0, 3) : [],
    virtuePick: str(a.virtuePick, 40),
    needFromCoach: str(a.needFromCoach, 1000),
    updatedAt: typeof a.updatedAt === 'number' && Number.isFinite(a.updatedAt) ? a.updatedAt : 0,
  }
}

function ratingsFromData(v: unknown): Record<string, number> {
  const r: Record<string, number> = {}
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, n] of Object.entries(v)) if (typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5) r[k.slice(0, 6)] = n
  return r
}

export function tableFromData(v: unknown): TableRow[] {
  if (!Array.isArray(v)) return []
  const rows: TableRow[] = []
  for (const r of v.slice(0, 40)) {
    if (!r || typeof r !== 'object') continue
    const x = r as Partial<TableRow>
    const name = str(x.name, 80).trim()
    if (!name || typeof x.points !== 'number' || !Number.isFinite(x.points)) continue
    rows.push({ rank: rows.length + 1, name, played: intOrNull(x.played), won: intOrNull(x.won), draw: intOrNull(x.draw), lost: intOrNull(x.lost), goals: str(x.goals, 10), diff: intOrNull(x.diff), points: Math.round(x.points) })
  }
  return rows
}

/** Checks stored data; whatever is broken falls back to the defaults. */
export function formFromData(value: unknown): FormData {
  const d = emptyData()
  if (!value || typeof value !== 'object' || Array.isArray(value)) return d
  const raw = value as Partial<FormData>
  const h = (raw.header ?? {}) as Partial<FormHeader>
  const s = (raw.settings ?? {}) as Partial<FormSettings>
  const sec = (s.sections ?? {}) as Partial<FormSettings['sections']>
  const values = Array.isArray(s.values) ? s.values.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim().slice(0, 60)) : []
  return {
    header: {
      club: str(h.club, 80),
      team: str(h.team, 80),
      league: str(h.league, 80),
      season: str(h.season, 20) || d.header.season,
      title: str(h.title, 80) || d.header.title,
      lastMatch: str(h.lastMatch, 100),
      crest: typeof h.crest === 'string' && h.crest.startsWith('data:image/') && h.crest.length < 400_000 ? h.crest : '',
    },
    settings: {
      pickCount: typeof s.pickCount === 'number' && s.pickCount >= 1 && s.pickCount <= 15 ? Math.floor(s.pickCount) : 5,
      squad: Array.isArray(s.squad) ? s.squad.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim().slice(0, 80)) : [],
      values: values.length ? values : d.settings.values,
      table: tableFromData(s.table),
      ownTeam: str(s.ownTeam, 80),
      sections: {
        goals: sec.goals !== false,
        values: sec.values !== false,
        structure: sec.structure !== false,
        personal: sec.personal !== false,
        position: sec.position !== false,
        selfview: sec.selfview !== false,
      },
    },
    club: clubFromData(raw.club),
    manifest: manifestFromData(raw.manifest),
    archive: snapshotsFromData(raw.archive),
    answers: Array.isArray(raw.answers) ? raw.answers.map(answerFromData).filter((a): a is Answer => a !== null) : [],
  }
}

export interface Count {
  name: string
  count: number
}

function countNames(names: string[]): Count[] {
  const m = new Map<string, Count>()
  for (const raw of names) {
    const name = raw.trim()
    if (!name) continue
    const key = name.toLowerCase()
    const c = m.get(key) ?? { name, count: 0 }
    c.count++
    m.set(key, c)
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'de'))
}

/** How often each value was ticked (all offered values appear, also with 0). */
export function valueCounts(answers: Answer[], offered: string[]): Count[] {
  const c = countNames(answers.flatMap((a) => a.values))
  const have = new Set(c.map((x) => x.name.toLowerCase()))
  return [...c, ...offered.filter((v) => !have.has(v.toLowerCase())).map((name) => ({ name, count: 0 }))]
}

export function roleCounts(answers: Answer[]): { role: RoleKey; name: string; count: number }[] {
  return ROLES.map((r) => ({ role: r.key, name: r.name, count: answers.filter((a) => a.role === r.key).length }))
}

export const captainCounts = (answers: Answer[]): Count[] => countNames(answers.flatMap((a) => [a.captain, a.captain2]))
export const commanderCounts = (answers: Answer[]): Count[] => countNames(answers.flatMap((a) => a.commanders))
/** How often each team of the table was named as "surely behind us". */
export const behindCounts = (answers: Answer[]): Count[] => countNames(answers.flatMap((a) => a.behind))

/** Reasons for playing, all players together (anonymous: without names). */
export function reasonList(answers: Answer[]): string[] {
  return answers.flatMap((a) => a.reasons.map((r) => r.trim())).filter(Boolean)
}

/** Median of the typed numbers ("5" → 5; text without a number is skipped); null when none. */
export function medianOf(texts: string[]): number | null {
  const n = texts.map((t) => Number.parseInt(t.replace(/\D/g, ''), 10)).filter((x) => Number.isFinite(x)).sort((a, b) => a - b)
  if (!n.length) return null
  const mid = Math.floor(n.length / 2)
  return n.length % 2 ? n[mid] : Math.round((n[mid - 1] + n[mid]) / 2)
}

/** Average fitness (1–10 as the players see themselves), one decimal; null when none. */
export function averageFitness(answers: Answer[]): number | null {
  const n = answers.map((a) => Number.parseInt(a.fitness, 10)).filter((x) => x >= 1 && x <= 10)
  return n.length ? Math.round((n.reduce((a, b) => a + b, 0) / n.length) * 10) / 10 : null
}

/** Replaces the answer of the same id, or adds it (newest first). */
export function upsertAnswer(answers: Answer[], answer: Answer): Answer[] {
  return answers.some((a) => a.id === answer.id) ? answers.map((a) => (a.id === answer.id ? answer : a)) : [answer, ...answers]
}

/** Players of the squad who have not handed in an answer yet. */
export function missingPlayers(squad: string[], answers: Answer[]): string[] {
  const done = new Set(answers.map((a) => a.player.trim().toLowerCase()))
  return squad.filter((n) => !done.has(n.trim().toLowerCase()))
}
