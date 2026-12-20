// References for "Im Fokus": any number of single pieces of information about a player (a chat with a
// section head, a statement of a coach …) with source, informant, period, original wording, the
// abilities concerned (with an optional mark) and how reliable it is. One note field is not enough:
// statements can contradict each other, and the kind of information (STAT, LIVE, VID …) matters.

export type InfoKind = 'STAT' | 'LIVE' | 'VID' | 'REF' | 'MED' | 'ANA' | 'OFFEN'

export const INFO_KINDS: { key: InfoKind; name: string }[] = [
  { key: 'STAT', name: 'Offizielle Verbandsstatistik' },
  { key: 'LIVE', name: 'Eigene Spielbeobachtung' },
  { key: 'VID', name: 'Videoanalyse' },
  { key: 'REF', name: 'Persönliche Referenz' },
  { key: 'MED', name: 'Medienbericht' },
  { key: 'ANA', name: 'Taktische Ableitung' },
  { key: 'OFFEN', name: 'Unbestätigte Information' },
]

export const infoKindName = (key: InfoKind) => INFO_KINDS.find((k) => k.key === key)?.name ?? key

export interface ScoutReference {
  id: string
  /** Date of the statement JJJJ-MM-TT ('' = unknown) */
  date: string
  /** Who or what is the source, e.g. "Sektionsleiter Eggenburg" */
  source: string
  /** Function of the informant, e.g. "Sektionsleiter" */
  role: string
  /** Time the statement refers to, e.g. "Saison 2021/22" */
  period: string
  kind: InfoKind
  /** Original wording */
  quote: string
  /** Abilities concerned: criterion key → mark 1–5 (0 = concerned, no mark) */
  criteria: Record<string, number>
  /** How reliable 1–5 (0 = not judged) */
  reliability: number
}

export const MAX_REFERENCES = 50

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const mark = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 5 ? v : 0)

export function createReference(id: string, today: string): ScoutReference {
  return { id, date: today, source: '', role: '', period: '', kind: 'REF', quote: '', criteria: {}, reliability: 0 }
}

/** Checked references (for loading and files); `validKeys` are the known criterion keys. */
export function referencesFrom(value: unknown, validKeys: ReadonlySet<string>): ScoutReference[] {
  const out: ScoutReference[] = []
  for (const r of Array.isArray(value) ? value : []) {
    if (!isRecord(r) || typeof r.id !== 'string' || !r.id || out.length >= MAX_REFERENCES || out.some((x) => x.id === r.id)) continue
    const criteria: Record<string, number> = {}
    if (isRecord(r.criteria)) for (const [k, v] of Object.entries(r.criteria)) if (validKeys.has(k)) criteria[k] = mark(v)
    out.push({
      id: r.id,
      date: typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : '',
      source: text(r.source, 120),
      role: text(r.role, 80),
      period: text(r.period, 80),
      kind: INFO_KINDS.some((k) => k.key === r.kind) ? (r.kind as InfoKind) : 'REF',
      quote: text(r.quote, 2000),
      criteria,
      reliability: mark(r.reliability),
    })
  }
  return out
}

/** Newest first; without date last. */
export const sortedReferences = (list: ScoutReference[]): ScoutReference[] => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))

export interface RefConflict {
  criterion: string
  low: number
  high: number
}

/** Abilities that references judge differently (marks at least 2 apart). */
export function referenceConflicts(list: ScoutReference[]): RefConflict[] {
  const marks = new Map<string, number[]>()
  for (const r of list) for (const [k, m] of Object.entries(r.criteria)) if (m) marks.set(k, [...(marks.get(k) ?? []), m])
  return [...marks.entries()]
    .map(([criterion, m]) => ({ criterion, low: Math.min(...m), high: Math.max(...m) }))
    .filter((c) => c.high - c.low >= 2)
}

/** The average mark of an ability over all references (null = none), for a hint beside the own mark. */
export function referenceMark(list: ScoutReference[], criterion: string): number | null {
  const m = list.flatMap((r) => (r.criteria[criterion] ? [r.criteria[criterion]] : []))
  return m.length ? Math.round((m.reduce((s, v) => s + v, 0) / m.length) * 10) / 10 : null
}
