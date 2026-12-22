// "Spieler im Fokus": interesting players of other clubs for possible transfers. Kept only on this
// device (like the squad: data about third persons), in the backup, never synced.
//
// The assessment follows the usual four pillars (technique, tactics, athletics, personality) with
// marks 1–5 like the squad's own assessments; level and potential 1–5 as a quick overall verdict.

import { POSITIONS, type Position } from '../teams/team'
import { videosFrom, type ScoutVideo } from './scoutVideo'
import { dealFrom, pipelineFrom, type ScoutDeal, type ScoutPipeline } from './scoutDeal'
import { fitFrom, gradesFrom, type FitRating, type TransferKey } from './scoutTransfer'
import { statsFrom, type ScoutStatLine } from './scoutStats'
import { referencesFrom, type ScoutReference } from './scoutRefs'
import { trialsFrom, type ScoutTrial } from './scoutTrial'
import { historyFrom, type ScoutChange } from './scoutHistory'
import { docsFrom, type ScoutDoc } from './scoutDocs'
import { MAX_ROLES, ROLE_KEYS, rolesText } from './scoutRoles'

export type ScoutStatus = 'watch' | 'interesting' | 'contact' | 'talks' | 'signed' | 'dropped'
export type ScoutPriority = 'A' | 'B' | 'C'
export type Foot = 'right' | 'left' | 'both'
export type Build = 'slight' | 'slim' | 'athletic' | 'strong'

export const STATUSES: { key: ScoutStatus; name: string; icon: string }[] = [
  { key: 'watch', name: 'Beobachten', icon: '👀' },
  { key: 'interesting', name: 'Interessant', icon: '⭐' },
  { key: 'contact', name: 'Kontakt', icon: '📞' },
  { key: 'talks', name: 'Gespräch', icon: '🤝' },
  { key: 'signed', name: 'Zugesagt', icon: '✅' },
  { key: 'dropped', name: 'Abgehakt', icon: '✖' },
]

export const PRIORITIES: { key: ScoutPriority; name: string }[] = [
  { key: 'A', name: 'A – unbedingt' },
  { key: 'B', name: 'B – interessant' },
  { key: 'C', name: 'C – Ergänzung' },
]

export const FEET: { key: Foot; name: string }[] = [
  { key: 'right', name: 'Rechts' },
  { key: 'left', name: 'Links' },
  { key: 'both', name: 'Beidfüßig' },
]

export const BUILDS: { key: Build; name: string }[] = [
  { key: 'slight', name: 'Zierlich' },
  { key: 'slim', name: 'Schlank' },
  { key: 'athletic', name: 'Athletisch' },
  { key: 'strong', name: 'Kräftig' },
]

/** Positions offered for scouting (the basic ones; the squad knows finer roles). */
export const SCOUT_POSITIONS: Position[] = ['TW', 'IV', 'LV', 'RV', 'ZDM', 'ZM', 'ZOM', 'LM', 'RM', 'LA', 'RA', 'ST']

export type AreaKey = 'technique' | 'tactics' | 'athletics' | 'defence' | 'personality'

export interface Criterion {
  key: string
  name: string
}

export const AREAS: { key: AreaKey; name: string; criteria: Criterion[] }[] = [
  {
    key: 'technique',
    name: 'Technik',
    criteria: [
      { key: 'firstTouch', name: 'Ballan- und -mitnahme' },
      { key: 'passing', name: 'Passspiel' },
      { key: 'dribbling', name: 'Dribbling / 1 gegen 1' },
      { key: 'finishing', name: 'Abschluss' },
      { key: 'heading', name: 'Kopfball' },
      { key: 'weakFoot', name: 'Schwächerer Fuß / Beidfüßigkeit' },
      { key: 'shielding', name: 'Ballbehauptung' },
      { key: 'setPieces', name: 'Standards' },
    ],
  },
  {
    key: 'tactics',
    name: 'Taktik',
    criteria: [
      { key: 'gameReading', name: 'Spielverständnis' },
      { key: 'positioning', name: 'Stellungsspiel' },
      { key: 'defending', name: 'Verhalten gegen den Ball' },
      { key: 'transition', name: 'Umschalten' },
      { key: 'decisions', name: 'Entscheidungen unter Druck' },
      { key: 'movement', name: 'Freilaufverhalten' },
      { key: 'runsBehind', name: 'Tiefenläufe' },
      { key: 'oneTwo', name: 'Steil-Klatsch-Spiel' },
      { key: 'tacticalDiscipline', name: 'Positionsdisziplin' },
    ],
  },
  {
    key: 'athletics',
    name: 'Athletik',
    criteria: [
      { key: 'speed', name: 'Schnelligkeit / Antritt' },
      { key: 'endurance', name: 'Ausdauer / Laufarbeit' },
      { key: 'strength', name: 'Kraft / Zweikampf' },
      { key: 'agility', name: 'Beweglichkeit' },
      { key: 'jumping', name: 'Sprungkraft' },
      { key: 'robustness', name: 'Robustheit' },
      { key: 'repeatSprint', name: 'Wiederholungssprints' },
    ],
  },
  {
    key: 'defence',
    name: 'Defensivverhalten',
    criteria: [
      { key: 'pressing', name: 'Pressing' },
      { key: 'counterPressing', name: 'Gegenpressing' },
      { key: 'tracking', name: 'Rückwärtsbewegung' },
      { key: 'duels', name: 'Zweikampfverhalten' },
      { key: 'passLanes', name: 'Passwege schließen' },
      { key: 'defWork', name: 'Defensive Laufbereitschaft' },
    ],
  },
  {
    key: 'personality',
    name: 'Persönlichkeit',
    criteria: [
      { key: 'drive', name: 'Einstellung / Ehrgeiz' },
      { key: 'leadership', name: 'Führung / Coaching' },
      { key: 'teamwork', name: 'Teamfähigkeit' },
      { key: 'discipline', name: 'Disziplin / Zuverlässigkeit' },
      { key: 'resilience', name: 'Umgang mit Fehlern und Druck' },
      { key: 'winner', name: 'Siegeswille' },
      { key: 'learning', name: 'Lernbereitschaft' },
    ],
  },
]

const CRITERION_KEYS = new Set(AREAS.flatMap((a) => a.criteria.map((c) => c.key)))

/** Character traits to tick (neutral words; details go into the free text). */
export const TRAITS = [
  'Führungsspieler',
  'Ehrgeizig',
  'Teamplayer',
  'Ruhig',
  'Emotional',
  'Coacht laut',
  'Trainingsfleißig',
  'Lernwillig',
  'Zuverlässig',
  'Mentalitätsstark',
  'Schnell frustriert',
  'Diskutiert viel',
]

export const MAX_MARK = 5
export const MAX_LIST = 20
const MAX_TEXT = 4000
const MAX_LINE = 200

export interface ScoutPlayer {
  id: string
  name: string
  /** Birth date JJJJ-MM-TT or only the year JJJJ ('' = unknown) */
  born: string
  club: string
  /** Team of the club, e.g. "KM", "U17" */
  squad: string
  league: string
  /** Nationality, place of origin (home town), highest league played, member of the club since (JJJJ or JJJJ-MM); all optional */
  nationality?: string
  origin?: string
  highestLeague?: string
  clubSince?: string
  /** Role profiles (keys of `scoutRoles`), e.g. 'st-deep' */
  roles?: string[]
  /** Profile links (ÖFB, Transfermarkt, video/highlights); only http(s) */
  oefbLink?: string
  tmLink?: string
  videoLink?: string
  /** Height in cm (null = unknown) */
  height: number | null
  foot: Foot | null
  build: Build | null
  /** Positions, the first is the main one */
  positions: Position[]
  /** Current level and potential 1–5 (0 = not judged) */
  level: number
  potential: number
  /** Mark 1–5 per criterion key (missing = not judged) */
  ratings: Record<string, number>
  traits: string[]
  character: string
  strengths: string[]
  weaknesses: string[]
  status: ScoutStatus
  priority: ScoutPriority
  /** Contract, willingness to move, costs … */
  availability: string
  /** Contact person (only what is needed) */
  contact: string
  links: string[]
  notes: string
  /** Observations, newest first not guaranteed (see `sortedReports`) */
  reports?: ScoutReport[]
  /** Transfer conditions, costs and the pipeline with follow-up (see `scoutDeal`) */
  deal?: ScoutDeal
  pipeline?: ScoutPipeline
  /** Trainer-Fit: rating per principle of play (missing = open) and school grades 1–5 of the transfer criteria (see `scoutTransfer`) */
  fit?: Record<string, FitRating>
  transferGrades?: Partial<Record<TransferKey, number>>
  /** Performance statistics: career, seasons, last games (see `scoutStats`) */
  stats?: ScoutStatLine[]
  /** Personal references and other pieces of information (see `scoutRefs`) */
  references?: ScoutReference[]
  /** Change history, newest first (see `scoutHistory`); stays on this device */
  history?: ScoutChange[]
  /** Trial training protocols (see `scoutTrial`) */
  trials?: ScoutTrial[]
  /** Filing list of documents (see `scoutDocs`) */
  docs?: ScoutDoc[]
  /** Planned observations (Sichtung geplant) */
  visits?: ScoutVisit[]
  /** Small photo as JPEG data URL (stays on the device) */
  photo?: string
  createdAt: number
  updatedAt: number
}

/** One observation of the player (Sichtungsbericht). */
export interface ScoutReport {
  id: string
  /** JJJJ-MM-TT */
  date: string
  /** Match or occasion, e.g. "SV Nordtal U19 – FC Süd 2:1" or "Training" */
  match: string
  /** Minutes seen (null = unknown) */
  minutes: number | null
  position: Position | null
  /** Overall mark of this observation 1–5 (0 = none) */
  mark: number
  /** Optional marks per area for this observation */
  areas: Partial<Record<AreaKey, number>>
  notes: string
  /** Who watched (e.g. "Co-Trainer"); empty = me */
  observer: string
  /** Video links with a moment (phase 6) */
  videos?: ScoutVideo[]
}

export const MAX_REPORTS = 100

/** A planned observation: where and when the player can be seen. */
export interface ScoutVisit {
  id: string
  /** JJJJ-MM-TT */
  date: string
  /** HH:MM or '' */
  time: string
  /** Match or occasion */
  match: string
  place: string
  notes: string
}

export const MAX_VISITS = 50
/** Longest photo data URL that is kept (about 150 KB of JPEG) */
export const MAX_PHOTO = 200_000

/** Checked planned observations (for loading and files). */
export function visitsFromData(value: unknown): ScoutVisit[] {
  const out: ScoutVisit[] = []
  for (const v of Array.isArray(value) ? value : []) {
    if (!isRecord(v) || typeof v.id !== 'string' || typeof v.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.date) || out.length >= MAX_VISITS || out.some((x) => x.id === v.id)) continue
    out.push({ id: v.id, date: v.date, time: typeof v.time === 'string' && /^\d{2}:\d{2}$/.test(v.time) ? v.time : '', match: text(v.match, 120), place: text(v.place, 120), notes: text(v.notes, 1000) })
  }
  return out
}

/** Month or year the player joined the club: JJJJ or JJJJ-MM. */
export const clubSinceOk = (v: unknown): v is string => typeof v === 'string' && /^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/.test(v)
export const linkOk = (v: unknown): v is string => typeof v === 'string' && v.length <= MAX_LINE * 2 && /^https?:\/\/\S+$/i.test(v)

/** "03.2021" or "2021" */
export const clubSinceText = (v: string) => (v.length === 7 ? `${v.slice(5)}.${v.slice(0, 4)}` : v)

/** "03.2021", "3/2021", "2021" → stored form ('' if not readable). */
export function parseClubSince(input: string): string {
  const t = input.trim()
  const m = /^(?:(\d{1,2})[./-])?((?:19|20)\d{2})$/.exec(t)
  if (!m) return ''
  if (!m[1]) return m[2]
  const mo = Number(m[1])
  return mo >= 1 && mo <= 12 ? `${m[2]}-${String(mo).padStart(2, '0')}` : ''
}

/** A photo is kept only as a JPEG/PNG/WebP data URL of a sensible size. */
export const photoOk = (v: unknown): v is string => typeof v === 'string' && v.length <= MAX_PHOTO && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)

export function createReport(id: string, today: string, position: Position | null): ScoutReport {
  return { id, date: today, match: '', minutes: null, position, mark: 0, areas: {}, notes: '', observer: '' }
}

/** Newest first. */
export const sortedReports = (p: ScoutPlayer): ScoutReport[] => [...(p.reports ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))

export interface ReportSummary {
  count: number
  /** Average of the report marks (null = none) */
  average: number | null
  /** Average per area over the reports */
  areas: Partial<Record<AreaKey, number>>
  last: string | null
  minutes: number
  /** Marks in time order (oldest first) for the trend */
  marks: { date: string; mark: number }[]
}

const avg = (list: number[]) => (list.length ? Math.round((list.reduce((s, v) => s + v, 0) / list.length) * 10) / 10 : null)

export function reportSummary(p: ScoutPlayer): ReportSummary {
  const reports = sortedReports(p)
  const areas: Partial<Record<AreaKey, number>> = {}
  for (const a of AREAS) {
    const v = avg(reports.flatMap((r) => (r.areas[a.key] ? [r.areas[a.key]!] : [])))
    if (v !== null) areas[a.key] = v
  }
  return {
    count: reports.length,
    average: avg(reports.flatMap((r) => (r.mark ? [r.mark] : []))),
    areas,
    last: reports[0]?.date ?? null,
    minutes: reports.reduce((n, r) => n + (r.minutes ?? 0), 0),
    marks: reports
      .filter((r) => r.mark)
      .reverse()
      .map((r) => ({ date: r.date, mark: r.mark })),
  }
}

/** Days between two dates JJJJ-MM-TT. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000)

export const dateText = (d: string) => (d.length === 10 ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : d)

export function createScout(id: string, now: number): ScoutPlayer {
  return {
    id,
    name: '',
    born: '',
    club: '',
    squad: '',
    league: '',
    height: null,
    foot: null,
    build: null,
    positions: [],
    level: 0,
    potential: 0,
    ratings: {},
    traits: [],
    character: '',
    strengths: [],
    weaknesses: [],
    status: 'watch',
    priority: 'B',
    availability: '',
    contact: '',
    links: [],
    notes: '',
    createdAt: now,
    updatedAt: now,
  }
}

/** Age in full years at `today` (JJJJ-MM-TT); with only a birth year the age reached this year. */
export function ageOf(born: string, today: string): number | null {
  const m = /^(\d{4})(?:-(\d{2})-(\d{2}))?$/.exec(born)
  if (!m) return null
  const [ty, tm, td] = today.split('-').map(Number)
  let age = ty - Number(m[1])
  if (m[2] && (tm < Number(m[2]) || (tm === Number(m[2]) && td < Number(m[3])))) age--
  return age >= 0 && age < 100 ? age : null
}

/** "17 J. (2009)" or "ca. 17 J. (Jg. 2009)" */
export function ageText(born: string, today: string): string {
  const age = ageOf(born, today)
  if (age === null) return ''
  return born.length === 4 ? `${age} J. (Jg. ${born})` : `${age} J. (${born.slice(8, 10)}.${born.slice(5, 7)}.${born.slice(0, 4)})`
}

/** Average of the marks of one area (null = nothing judged). */
export function areaAverage(player: ScoutPlayer, area: AreaKey): number | null {
  const marks = AREAS.find((a) => a.key === area)!.criteria.flatMap((c) => (player.ratings[c.key] ? [player.ratings[c.key]] : []))
  return marks.length ? Math.round((marks.reduce((s, m) => s + m, 0) / marks.length) * 10) / 10 : null
}

/** Average over all four areas (each area counts the same). */
export function overallAverage(player: ScoutPlayer): number | null {
  const areas = AREAS.flatMap((a) => {
    const v = areaAverage(player, a.key)
    return v === null ? [] : [v]
  })
  return areas.length ? Math.round((areas.reduce((s, v) => s + v, 0) / areas.length) * 10) / 10 : null
}

/** "2008", "14.03.2008", "2008-03-14" → stored form ('' if not readable). */
export function parseBorn(input: string): string {
  const t = input.trim()
  let m = /^(\d{4})$/.exec(t)
  if (m) return Number(m[1]) >= 1900 ? m[1] : ''
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t) ?? null
  const [y, mo, d] = m ? [m[3], m[2], m[1]] : (/^(\d{4})-(\d{2})-(\d{2})$/.exec(t)?.slice(1) ?? [])
  if (!y) return ''
  const date = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)))
  if (Number(y) < 1900 || date.getUTCMonth() !== Number(mo) - 1 || date.getUTCDate() !== Number(d)) return ''
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** Stored form → what the input shows ("14.03.2008" or "2008"). */
export const bornInput = (born: string) => (born.length === 10 ? `${born.slice(8)}.${born.slice(5, 7)}.${born.slice(0, 4)}` : born)

export const MARK_NAMES = ['', 'schwach', 'unter Durchschnitt', 'Durchschnitt', 'gut', 'sehr gut']

/** One entry per line, empty lines dropped. */
export const linesOf = (text: string): string[] =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim().slice(0, MAX_LINE))
    .filter(Boolean)
    .slice(0, MAX_LIST)

export type ScoutSort = 'priority' | 'name' | 'age' | 'level' | 'seen' | 'changed'
export const SORTS: { key: ScoutSort; name: string }[] = [
  { key: 'priority', name: 'Priorität' },
  { key: 'level', name: 'Einschätzung' },
  { key: 'seen', name: 'Zuletzt gesehen' },
  { key: 'age', name: 'Alter' },
  { key: 'name', name: 'Name' },
  { key: 'changed', name: 'Zuletzt geändert' },
]

const STATUS_ORDER = STATUSES.map((s) => s.key)

export function sortScouts(list: ScoutPlayer[], sort: ScoutSort): ScoutPlayer[] {
  const byName = (a: ScoutPlayer, b: ScoutPlayer) => a.name.localeCompare(b.name, 'de')
  const score = (p: ScoutPlayer) => p.level * 10 + p.potential + (overallAverage(p) ?? 0) / 10
  const bornKey = (p: ScoutPlayer) => (p.born.length === 4 ? `${p.born}-07-01` : p.born || '0000')
  const cmp: Record<ScoutSort, (a: ScoutPlayer, b: ScoutPlayer) => number> = {
    // finished ones (signed, dropped) at the end
    priority: (a, b) =>
      Number(a.status === 'signed' || a.status === 'dropped') - Number(b.status === 'signed' || b.status === 'dropped') ||
      a.priority.localeCompare(b.priority) ||
      STATUS_ORDER.indexOf(b.status) - STATUS_ORDER.indexOf(a.status) ||
      byName(a, b),
    name: byName,
    // youngest first
    age: (a, b) => bornKey(b).localeCompare(bornKey(a)) || byName(a, b),
    level: (a, b) => score(b) - score(a) || byName(a, b),
    seen: (a, b) => (reportSummary(b).last ?? '').localeCompare(reportSummary(a).last ?? '') || byName(a, b),
    changed: (a, b) => b.updatedAt - a.updatedAt,
  }
  return [...list].sort(cmp[sort])
}

export interface ScoutFilter {
  text: string
  status: ScoutStatus | 'open' | 'all'
  position: Position | ''
}

export function filterScouts(list: ScoutPlayer[], f: ScoutFilter): ScoutPlayer[] {
  const words = f.text.toLowerCase().split(/\s+/).filter(Boolean)
  return list.filter((p) => {
    if (f.status === 'open' && (p.status === 'signed' || p.status === 'dropped')) return false
    if (f.status !== 'open' && f.status !== 'all' && p.status !== f.status) return false
    if (f.position && !p.positions.includes(f.position)) return false
    const hay = [p.name, p.club, p.squad, p.league, p.nationality ?? '', p.origin ?? '', p.highestLeague ?? '', rolesText(p.roles ?? []), ...p.strengths, ...p.weaknesses, ...p.traits, p.notes, p.character, ...(p.reports ?? []).flatMap((r) => [r.match, r.notes]), ...(p.references ?? []).flatMap((r) => [r.source, r.role, r.quote])].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

// --- loading -------------------------------------------------------------

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, MAX_LINE)).filter(Boolean).slice(0, MAX_LIST) : [])
const mark = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_MARK ? v : 0)
const oneOf = <T extends string>(v: unknown, keys: readonly T[]): T | null => (keys.includes(v as T) ? (v as T) : null)

/** Validates a stored or backed-up player; null if broken. */
export function scoutFromData(value: unknown): ScoutPlayer | null {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id) return null
  const ratings: Record<string, number> = {}
  if (isRecord(value.ratings))
    for (const [k, v] of Object.entries(value.ratings)) {
      const m = mark(v)
      if (CRITERION_KEYS.has(k) && m >= 1) ratings[k] = m
    }
  const reports: ScoutReport[] = []
  for (const r of Array.isArray(value.reports) ? value.reports : []) {
    if (!isRecord(r) || typeof r.id !== 'string' || typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || reports.length >= MAX_REPORTS) continue
    const areas: Partial<Record<AreaKey, number>> = {}
    if (isRecord(r.areas))
      for (const a of AREAS) {
        const m = mark(r.areas[a.key])
        if (m >= 1) areas[a.key] = m
      }
    reports.push({
      id: r.id,
      date: r.date,
      match: text(r.match, 120),
      minutes: typeof r.minutes === 'number' && Number.isInteger(r.minutes) && r.minutes >= 0 && r.minutes <= 150 ? r.minutes : null,
      position: SCOUT_POSITIONS.includes(r.position as Position) ? (r.position as Position) : null,
      mark: mark(r.mark),
      areas,
      notes: text(r.notes, MAX_TEXT),
      observer: text(r.observer, 60),
      ...withVideos(videosFrom(r.videos)),
    })
  }
  const visits = visitsFromData(value.visits)
  const docs = docsFrom(value.docs)
  const history = historyFrom(value.history)
  const trials = trialsFrom(value.trials)
  const stats = statsFrom(value.stats)
  const fit = fitFrom(value.fit)
  const deal = dealFrom(value.deal)
  const pipeline = pipelineFrom(value.pipeline)
  const transferGrades = gradesFrom(value.transferGrades)
  const references = referencesFrom(value.references, CRITERION_KEYS)
  const born = typeof value.born === 'string' && /^\d{4}(-\d{2}-\d{2})?$/.test(value.born) ? value.born : ''
  const height = typeof value.height === 'number' && Number.isInteger(value.height) && value.height >= 100 && value.height <= 230 ? value.height : null
  const positions = Array.isArray(value.positions) ? [...new Set(value.positions.filter((p): p is Position => SCOUT_POSITIONS.includes(p as Position)))] : []
  const roles = list(value.roles).filter((r) => ROLE_KEYS.has(r)).slice(0, MAX_ROLES)
  return {
    id: value.id,
    name: text(value.name, 80),
    born,
    club: text(value.club, 80),
    squad: text(value.squad, 40),
    league: text(value.league, 80),
    height,
    foot: oneOf(value.foot, FEET.map((f) => f.key)),
    build: oneOf(value.build, BUILDS.map((b) => b.key)),
    positions,
    level: mark(value.level),
    potential: mark(value.potential),
    ratings,
    traits: list(value.traits).filter((t) => TRAITS.includes(t)),
    character: text(value.character, MAX_TEXT),
    strengths: list(value.strengths),
    weaknesses: list(value.weaknesses),
    status: oneOf(value.status, STATUS_ORDER) ?? 'watch',
    priority: oneOf(value.priority, ['A', 'B', 'C'] as const) ?? 'B',
    availability: text(value.availability, 1000),
    contact: text(value.contact, 500),
    links: list(value.links).filter((l) => /^https?:\/\//i.test(l)),
    notes: text(value.notes, MAX_TEXT),
    ...optionalText('nationality', value.nationality, 60),
    ...optionalText('origin', value.origin, 80),
    ...optionalText('highestLeague', value.highestLeague, 80),
    ...(clubSinceOk(value.clubSince) ? { clubSince: value.clubSince } : {}),
    ...(roles.length ? { roles } : {}),
    ...(linkOk(value.oefbLink) ? { oefbLink: value.oefbLink } : {}),
    ...(linkOk(value.tmLink) ? { tmLink: value.tmLink } : {}),
    ...(linkOk(value.videoLink) ? { videoLink: value.videoLink } : {}),
    ...(reports.length ? { reports } : {}),
    ...(deal ? { deal } : {}),
    ...(pipeline ? { pipeline } : {}),
    ...(Object.keys(fit).length ? { fit } : {}),
    ...(Object.keys(transferGrades).length ? { transferGrades } : {}),
    ...(stats.length ? { stats } : {}),
    ...(references.length ? { references } : {}),
    ...(trials.length ? { trials } : {}),
    ...(docs.length ? { docs } : {}),
    ...(history.length ? { history } : {}),
    ...(visits.length ? { visits } : {}),
    ...(photoOk(value.photo) ? { photo: value.photo } : {}),
    createdAt: typeof value.createdAt === 'number' ? value.createdAt : 0,
    updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : 0,
  }
}

export const positionName = (code: Position) => POSITIONS.find((p) => p.code === code)?.name ?? code

/** "ZM (Zentrales Mittelfeld), ZOM" – the first is the main position. */
export const positionList = (list: Position[]) => list.map((c, i) => (i === 0 ? `${c} (${positionName(c)})` : c)).join(', ')

const optionalText = (key: string, v: unknown, max: number) => {
  const t = text(v, max).trim()
  return t ? { [key]: t } : {}
}

const withVideos = (v: ScoutVideo[]) => (v.length ? { videos: v } : {})
