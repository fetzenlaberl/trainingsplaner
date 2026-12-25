import { principleAverages, type Principle } from './club'
import { manifestFromData, type Manifest } from './manifest'
import { answerFromData, averageFitness, medianOf, roleCounts, tableFromData, valueCounts, type Answer, type FormData, type TableRow } from './questionnaire'

// Season archive: "Saison abschließen" keeps the answers of the year so that the next year can be compared with it.
// Stays on the device like the answers themselves.

export interface SeasonSnapshot {
  id: string
  season: string
  club: string
  team: string
  savedAt: number
  answers: Answer[]
  /** The values and principles that were offered then (so old votes still make sense) */
  values: string[]
  principles: Principle[]
  table: TableRow[]
  manifest: Manifest | null
}

/** "2026/27" → "2027/28"; anything else stays as it is. */
export function nextSeason(season: string): string {
  const m = season.trim().match(/^(\d{4})\s*\/\s*(\d{2}|\d{4})$/)
  if (!m) return season
  const y = Number(m[1]) + 1
  return `${y}/${String((y + 1) % 100).padStart(2, '0')}`
}

/** Moves the current answers into the archive and prepares the form for the next season (template and club part stay). */
export function archiveSeason(form: FormData, id: string, now: number): FormData {
  const snap: SeasonSnapshot = {
    id,
    season: form.header.season,
    club: form.header.club,
    team: form.header.team,
    savedAt: now,
    answers: form.answers,
    values: form.settings.values,
    principles: form.club.principles,
    table: form.settings.table,
    manifest: form.manifest,
  }
  return {
    ...form,
    header: { ...form.header, season: nextSeason(form.header.season) },
    settings: { ...form.settings, table: [] },
    manifest: null,
    archive: [snap, ...form.archive],
    answers: [],
  }
}

export function snapshotsFromData(v: unknown): SeasonSnapshot[] {
  if (!Array.isArray(v)) return []
  const out: SeasonSnapshot[] = []
  for (const x of v.slice(0, 30)) {
    if (!x || typeof x !== 'object') continue
    const r = x as Record<string, unknown>
    if (typeof r.id !== 'string' || !r.id) continue
    const t = (a: unknown, max: number) => (typeof a === 'string' ? a.slice(0, max) : '')
    out.push({
      id: r.id,
      season: t(r.season, 20),
      club: t(r.club, 80),
      team: t(r.team, 80),
      savedAt: typeof r.savedAt === 'number' && Number.isFinite(r.savedAt) ? r.savedAt : 0,
      answers: Array.isArray(r.answers) ? r.answers.map(answerFromData).filter((a): a is Answer => a !== null) : [],
      values: Array.isArray(r.values) ? r.values.filter((s): s is string => typeof s === 'string').slice(0, 30) : [],
      principles: Array.isArray(r.principles)
        ? r.principles.flatMap((p) => (p && typeof p === 'object' && typeof (p as Principle).text === 'string' && typeof (p as Principle).code === 'string' ? [{ code: t((p as Principle).code, 6), text: t((p as Principle).text, 160) }] : [])).slice(0, 30)
        : [],
      table: tableFromData(r.table),
      manifest: manifestFromData(r.manifest),
    })
  }
  return out
}

/** The current form as a season that can be compared. */
export function currentSeason(form: FormData): SeasonSnapshot {
  return { id: 'current', season: form.header.season, club: form.header.club, team: form.header.team, savedAt: 0, answers: form.answers, values: form.settings.values, principles: form.club.principles, table: form.settings.table, manifest: form.manifest }
}

export interface SeasonFigures {
  season: string
  players: number
  dream: number | null
  minimum: number | null
  guess: number | null
  fitness: number | null
  roles: { name: string; count: number }[]
  values: { name: string; count: number }[]
  principles: { code: string; text: string; average: number | null }[]
}

export function figuresOf(s: SeasonSnapshot): SeasonFigures {
  const a = s.answers
  return {
    season: s.season,
    players: a.length,
    dream: medianOf(a.map((x) => x.dream)),
    minimum: medianOf(a.map((x) => x.minimum)),
    guess: medianOf(a.map((x) => x.guessPlace)),
    fitness: averageFitness(a),
    roles: roleCounts(a).map((r) => ({ name: r.name, count: r.count })),
    values: valueCounts(a, s.values),
    principles: principleAverages(a, s.principles).map((p) => ({ code: p.code, text: p.text, average: p.average })),
  }
}

export interface Change {
  name: string
  before: number
  after: number
  delta: number
}

export interface Comparison {
  before: SeasonFigures
  after: SeasonFigures
  /** Values by change in votes, biggest rise first (only those with a change) */
  values: Change[]
  roles: Change[]
  /** Principles in both seasons, by change of the average (biggest rise first) */
  principles: { code: string; text: string; before: number; after: number; delta: number }[]
  /** Players who handed in a sheet in both seasons, with the change of their own fitness mark */
  fitness: { player: string; before: number; after: number; delta: number }[]
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

const changes = (a: { name: string; count: number }[], b: { name: string; count: number }[]): Change[] => {
  const before = new Map(a.map((x) => [norm(x.name), x]))
  const names = new Map<string, string>()
  for (const x of [...a, ...b]) names.set(norm(x.name), x.name)
  return [...names]
    .map(([k, name]) => {
      const x = before.get(k)?.count ?? 0
      const y = b.find((z) => norm(z.name) === k)?.count ?? 0
      return { name, before: x, after: y, delta: y - x }
    })
    .filter((c) => c.delta !== 0)
    .sort((p, q) => q.delta - p.delta || p.name.localeCompare(q.name, 'de'))
}

export function compareSeasons(older: SeasonSnapshot, newer: SeasonSnapshot): Comparison {
  const before = figuresOf(older)
  const after = figuresOf(newer)
  const principles = after.principles.flatMap((p) => {
    const o = before.principles.find((x) => x.code === p.code && norm(x.text) === norm(p.text))
    return o && o.average !== null && p.average !== null ? [{ code: p.code, text: p.text, before: o.average, after: p.average, delta: Math.round((p.average - o.average) * 10) / 10 }] : []
  })
  const fitness = newer.answers.flatMap((a) => {
    const o = older.answers.find((x) => norm(x.player) === norm(a.player))
    const f1 = Number.parseInt(o?.fitness ?? '', 10)
    const f2 = Number.parseInt(a.fitness, 10)
    return f1 >= 1 && f1 <= 10 && f2 >= 1 && f2 <= 10 ? [{ player: a.player, before: f1, after: f2, delta: f2 - f1 }] : []
  })
  return {
    before,
    after,
    values: changes(before.values, after.values),
    roles: changes(before.roles, after.roles),
    principles: principles.sort((a, b) => b.delta - a.delta),
    fitness: fitness.sort((a, b) => b.delta - a.delta || a.player.localeCompare(b.player, 'de')),
  }
}
