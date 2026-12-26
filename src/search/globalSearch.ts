// "Suche über alles": one search box for drills, sessions, journal entries, players, match
// reports and series. Every word must appear somewhere (case and accents ignored); hits in the
// title come first.

import { plainText } from '../journal/journalFormat'
import type { JournalEntry } from '../journal/journal'
import type { LibraryEntry } from '../library/library'
import { drillSearchText } from '../library/libraryFind'
import type { DrillSeries } from '../library/series'
import type { TrainingSession } from '../sessions/session'
import type { Match } from '../teams/match'
import { sortedObservations } from '../teams/playerProfile'
import type { Team } from '../teams/team'

export type HitKind = 'drill' | 'session' | 'journal' | 'player' | 'match' | 'series'

export interface SearchHit {
  kind: HitKind
  id: string
  title: string
  subtitle: string
  /** Team of a player or match report */
  teamId?: string
  /** Higher = better (title hits first, then newer) */
  score: number
}

export interface SearchData {
  entries: LibraryEntry[]
  sessions: TrainingSession[]
  journal: JournalEntry[]
  teams: Team[]
  matches: Match[]
  series: DrillSeries[]
}

export const HIT_GROUPS: { kind: HitKind; title: string; icon: string }[] = [
  { kind: 'drill', title: 'Übungen', icon: '▦' },
  { kind: 'session', title: 'Einheiten', icon: '☰' },
  { kind: 'player', title: 'Spieler', icon: '👤' },
  { kind: 'match', title: 'Spielberichte', icon: '⚽' },
  { kind: 'journal', title: 'Journal', icon: '✎' },
  { kind: 'series', title: 'Reihen', icon: '📚' },
]

/** Lower case without accents ("Übung" finds "ubung" and "übung"). */
export function fold(text: string): string {
  return text.toLocaleLowerCase('de').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss')
}

export const queryWords = (query: string) => fold(query).split(/\s+/).filter((w) => w.length > 0)

/** Score of a text for the words: null = not all words found; title hits count more. */
export function scoreText(words: string[], title: string, body: string): number | null {
  if (words.length === 0) return null
  const t = fold(title)
  const all = `${t} ${fold(body)}`
  let score = 0
  for (const w of words) {
    if (!all.includes(w)) return null
    score += t.includes(w) ? (t.startsWith(w) ? 4 : 3) : 1
  }
  return score
}

const germanDate = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('.') : '')
const short = (text: string, max = 80) => {
  const one = text.replace(/\s+/g, ' ').trim()
  return one.length > max ? `${one.slice(0, max - 1)}…` : one
}

/** All hits for the query, best first within each kind. */
export function searchAll(data: SearchData, query: string): SearchHit[] {
  const words = queryWords(query)
  if (words.length === 0) return []
  const hits: SearchHit[] = []
  const add = (hit: Omit<SearchHit, 'score'>, title: string, body: string, recency = 0) => {
    const s = scoreText(words, title, body)
    if (s !== null) hits.push({ ...hit, score: s + recency })
  }
  for (const e of data.entries) {
    const d = e.drill
    add({ kind: 'drill', id: e.id, title: d.title || 'Ohne Titel', subtitle: [d.category, ...(e.tags ?? [])].filter(Boolean).join(' · ') }, d.title, `${drillSearchText(d)} ${(e.tags ?? []).join(' ')} ${e.notes ?? ''}`, e.updatedAt / 1e13)
  }
  for (const s of data.sessions) {
    const blocks = s.blocks.map((b) => `${b.title} ${b.notes}`).join(' ')
    add(
      { kind: 'session', id: s.id, title: s.title || 'Einheit ohne Titel', subtitle: [s.template ? 'Vorlage' : germanDate(s.date), s.place].filter(Boolean).join(' · ') },
      s.title,
      `${s.notes} ${s.place ?? ''} ${blocks} ${germanDate(s.date)}`,
      s.updatedAt / 1e13,
    )
  }
  for (const j of data.journal) {
    if (j.url) continue // link list entries are not notes
    if (j.deletedAt) continue
    const text = plainText(j.text)
    const title = j.title.trim() || text.split('\n')[0] || 'Eintrag'
    add({ kind: 'journal', id: j.id, title: short(title, 60), subtitle: short(text) }, title, `${text} ${j.tags.join(' ')}`, j.updatedAt / 1e13)
  }
  for (const t of data.teams) {
    for (const p of t.players) {
      const notes = sortedObservations(p.profile?.observations).map((o) => o.text)
      // A word that is only in an observation: show that one.
      const known = fold(`${p.name} ${p.number} ${t.name}`)
      const found = notes.find((n) => words.some((w) => !known.includes(w) && fold(n).includes(w)))
      const subtitle = [t.name, p.position, found && `📝 ${short(found)}`].filter(Boolean).join(' · ')
      add({ kind: 'player', id: p.id, teamId: t.id, title: `${p.number ? `${p.number} ` : ''}${p.name || 'Ohne Namen'}`, subtitle }, `${p.name} ${p.number}`, `${t.name} ${notes.join(' ')}`)
    }
  }
  const teamName = new Map(data.teams.map((t) => [t.id, t.name]))
  for (const m of data.matches) {
    const title = `${teamName.get(m.teamId) ?? ''} – ${m.opponent || 'Gegner'}`.trim()
    add({ kind: 'match', id: m.id, teamId: m.teamId, title, subtitle: [germanDate(m.date), m.place].filter(Boolean).join(' · ') }, `${m.opponent}`, `${title} ${m.notes ?? ''} ${m.place ?? ''} ${germanDate(m.date)}`, m.updatedAt / 1e13)
  }
  for (const s of data.series) {
    add({ kind: 'series', id: s.id, title: s.title || 'Reihe', subtitle: `${s.steps.length} Schritte` }, s.title, `${s.description} ${s.steps.map((st) => st.note).join(' ')}`)
  }
  return hits.sort((a, b) => b.score - a.score)
}

/** Hits by kind, at most `per` each, in the order of HIT_GROUPS. */
export function groupHits(hits: SearchHit[], per = 6): { kind: HitKind; title: string; icon: string; hits: SearchHit[]; more: number }[] {
  return HIT_GROUPS.map((g) => {
    const all = hits.filter((h) => h.kind === g.kind)
    return { ...g, hits: all.slice(0, per), more: Math.max(0, all.length - per) }
  }).filter((g) => g.hits.length > 0)
}
