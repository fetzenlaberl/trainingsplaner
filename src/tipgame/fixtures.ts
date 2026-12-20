// "🌍 Spiele der Woche": fixtures of the big competitions into a match day of the tip game, and their
// results later. The fixtures come from spiele/woche.json next to the app (written every few hours by
// the GitHub Action) or, when that file is missing or does not cover the week, straight from the
// sources (see fixtureSources.ts).

import { APP_TZ, COMPETITIONS, competitionByKey, feedFromData, loadFixtures, placeOf, zonedParts, zonedToUtc, type Fixture, type FixtureFeed, type StandingGroup, type TablePlace } from './fixtureSources'
import { findTeam, shortName, TEAM_COLORS, type Score, type TipGame, type TipMatch, type TipTeam } from './tipGame'

export const FIXTURE_FEED_PATH = 'spiele/woche.json'
/** A tip round wants at least this many */
export const MIN_PICK = 3

export interface FixtureLoad {
  fixtures: Fixture[]
  /** Source per competition key */
  sources: Record<string, string>
  /** When the feed was fetched (ISO), empty = fetched just now from the sources */
  fetchedAt: string
  /** Current tables per competition key (from the feed; empty without it) */
  tables: Record<string, StandingGroup[]>
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

const FETCH_STAMP_KEY = 'trainingsplaner.tipResultsFetchedAt'

/** "20.12.2026, 21:03 Uhr" in Vienna time; empty for a missing or broken time. */
export function fetchStampText(iso: string): string {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ''
  const p = zonedParts(t, APP_TZ)
  const [y, m, d] = p.date.split('-')
  return `${d}.${m}.${y}, ${p.time} Uhr`
}

/** Time of the last successful fetch of results (ISO), kept on the device; empty = never. */
export function loadFetchStamp(): string {
  try {
    return localStorage.getItem(FETCH_STAMP_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveFetchStamp(iso: string): void {
  try {
    localStorage.setItem(FETCH_STAMP_KEY, iso)
  } catch {
    // private mode: the stamp then only lives until the page is closed
  }
}

/** A match is taken as over this long after kick-off (90 min, half-time, stoppage time) */
export const MATCH_DONE_MS = 2.25 * 3600000

/**
 * Fixtures kicking off between `from` and `to` (ms): from the feed if it covers the range, else directly.
 * `fetchedAfter`: the feed must have been written after this time (ms) – for results of matches that
 * ended after the last feed. If the sources cannot be reached then, the older feed is still used.
 */
export async function fetchFixtures(from: number, to: number, base = import.meta.env.BASE_URL, fetchedAfter = 0): Promise<FixtureLoad> {
  const inRange = (f: Fixture) => {
    const k = Date.parse(f.kickoff)
    return k >= from && k < to
  }
  let fallback: FixtureLoad | null = null
  let tables: Record<string, StandingGroup[]> = {}
  try {
    const feed = await loadFeed(base, true)
    tables = feed?.tables ?? {}
    if (feed && Date.parse(feed.from) <= from && Date.parse(feed.to) >= to) {
      const fetched = Date.parse(feed.fetchedAt)
      const load = { fixtures: feed.fixtures.filter(inRange), sources: feed.sources, fetchedAt: feed.fetchedAt, tables }
      // a feed older than a day may miss results and postponed matches
      if (Date.now() - fetched < 24 * 3600000 && fetched >= fetchedAfter) return load
      fallback = load
    }
  } catch {
    // no feed (e.g. "npm run dev") – ask the sources
  }
  try {
    const { fixtures, sources } = await loadFixtures(from, to, fetchJson)
    if (!fallback) return { fixtures, sources, fetchedAt: '', tables }
    // a competition the sources did not answer for keeps the feed's fixtures
    const comps = new Set(fixtures.map((f) => f.comp))
    const kept = fallback.fixtures.filter((f) => !comps.has(f.comp))
    return { fixtures: [...fixtures, ...kept], sources: { ...fallback.sources, ...sources }, fetchedAt: kept.length ? fallback.fetchedAt : '', tables }
  } catch (err) {
    if (fallback) return fallback
    throw err
  }
}

let feedCache: { base: string; at: number; promise: Promise<FixtureFeed | null> } | null = null

/** The feed file, kept for 10 minutes (`reload` fetches it again). Null when missing or broken. */
export function loadFeed(base = import.meta.env.BASE_URL, reload = false): Promise<FixtureFeed | null> {
  if (!reload && feedCache && feedCache.base === base && Date.now() - feedCache.at < 600000) return feedCache.promise
  const promise = fetchJson(`${base}${FIXTURE_FEED_PATH}`).then(feedFromData)
  feedCache = { base, at: Date.now(), promise: promise.catch(() => null) }
  return promise
}

/** Current tables from the feed file (empty when there is none, e.g. offline). */
export async function loadTablesFromFeed(base = import.meta.env.BASE_URL): Promise<Record<string, StandingGroup[]>> {
  try {
    return (await loadFeed(base))?.tables ?? {}
  } catch {
    return {}
  }
}

/** Competition key for a competition name as stored at the match or team ("Premier League" → "PL"). */
export const competitionKeyOf = (name: string | undefined) => (name ? COMPETITIONS.find((c) => c.name === name)?.key : undefined)

/** Place of a team in the current tables: in the match's competition, else in the team's own league. */
export function teamPlace(tables: Record<string, StandingGroup[]>, team: { name: string; league?: string } | undefined, competition?: string): TablePlace | null {
  if (!team) return null
  const keys = [competitionKeyOf(competition), competitionKeyOf(team.league)].filter((k): k is string => !!k)
  return keys.length ? placeOf(tables, team.name, [...new Set(keys)]) : null
}

/** "3. Premier League · 35 Pkt. · 15 Sp." */
export function placeTitle(p: TablePlace): string {
  return `${p.row.rank}. Platz ${competitionName(p.comp)}${p.group ? ` (${p.group})` : ''} · ${p.row.points} Pkt. aus ${p.row.played} Sp. · Tore ${p.row.goalsFor}:${p.row.goalsAgainst}`
}

/** When the last of these matches that should be over by `now` ended (ms), 0 = none yet. */
export function resultsDueAt(matches: TipMatch[], now: number): number {
  let due = 0
  for (const m of matches) {
    if (!m.date) continue
    const end = zonedToUtc(m.date, m.time || '00:00', APP_TZ) + MATCH_DONE_MS
    if (end <= now && end > due) due = end
  }
  return due
}

/** Kick-off on the clock in Vienna as the match's date and time. */
export function localKickoff(f: Pick<Fixture, 'kickoff' | 'noTime'>): { date: string; time: string } {
  const p = zonedParts(Date.parse(f.kickoff), APP_TZ)
  return { date: p.date, time: f.noTime ? '' : p.time }
}

export const competitionName = (key: string) => competitionByKey(key)?.name ?? key

/** Fixtures grouped by competition in the order of the competition list, each by kick-off. */
export function groupFixtures(fixtures: Fixture[]): { key: string; name: string; fixtures: Fixture[] }[] {
  const keys = [...new Set(fixtures.map((f) => f.comp))]
  const order = (k: string) => {
    const i = ['CL', 'EL', 'ECL', 'NL', 'EMQ', 'AUT', 'BL1', 'PL', 'PD', 'SA', 'FL1'].indexOf(k)
    if (i >= 0) return i
    // more leagues in the order of the list, unknown ones last
    const j = COMPETITIONS.findIndex((c) => c.key === k)
    return j < 0 ? 999 : 100 + j
  }
  return keys
    .sort((a, b) => order(a) - order(b))
    .map((key) => ({ key, name: competitionName(key), fixtures: fixtures.filter((f) => f.comp === key).sort((a, b) => a.kickoff.localeCompare(b.kickoff)) }))
}

/** Match days of these fixtures (Vienna date), in order, with their number of matches: "Sa 19.12." */
export function fixtureDays(fixtures: Fixture[]): { date: string; label: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const f of fixtures) {
    const { date } = localKickoff(f)
    counts.set(date, (counts.get(date) ?? 0) + 1)
  }
  return [...counts.keys()].sort().map((date) => {
    const [y, m, d] = date.split('-').map(Number)
    const weekday = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
    return { date, label: `${weekday} ${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.`, count: counts.get(date)! }
  })
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '')

/** The match of the game that is this fixture: same source id, else same day and the same teams by name. */
export function matchOfFixture(game: TipGame, f: Fixture): TipMatch | undefined {
  const all = game.days.flatMap((d) => d.matches)
  const byId = all.find((m) => m.ext === f.id)
  if (byId) return byId
  const { date } = localKickoff(f)
  const name = (id: string) => fold(game.teams.find((t) => t.id === id)?.name ?? '')
  return all.find((m) => m.date === date && name(m.home) === fold(f.home) && name(m.away) === fold(f.away))
}

export interface FixtureAdd {
  game: TipGame
  added: number
  newTeams: string[]
}

/**
 * Chosen fixtures into a match day (`dayId`, or a new day called `newDayName`). New teams are created
 * with the source's short name and colour; national leagues give the team its league and country.
 * Fixtures already in the game are skipped; a finished one comes with its result.
 */
export function addFixtures(game: TipGame, target: { dayId: string } | { newDayName: string }, fixtures: Fixture[], now: number, newId: (prefix: string) => string): FixtureAdd {
  const teams: TipTeam[] = [...game.teams]
  const newTeams: string[] = []
  const teamId = (name: string, short: string | undefined, color: string | undefined, comp: string) => {
    const found = findTeam({ teams }, name)
    if (found) return found.id
    const c = competitionByKey(comp)
    const id = newId('tt')
    teams.push({
      id,
      name: name.slice(0, 80),
      short: (short || shortName(name)).slice(0, 4),
      color: color ?? TEAM_COLORS[teams.length % TEAM_COLORS.length],
      ...(c?.country ? { league: c.name, country: c.country } : {}),
    })
    newTeams.push(name)
    return id
  }
  let days = game.days
  let dayId: string
  if ('dayId' in target) dayId = target.dayId
  else {
    dayId = newId('td')
    days = [...days, { id: dayId, name: target.newDayName.slice(0, 80) || `${days.length + 1}. Spieltag`, matches: [] }]
  }
  const fresh = fixtures.filter((f) => !matchOfFixture(game, f))
  const matches: TipMatch[] = fresh.map((f) => {
    const { date, time } = localKickoff(f)
    const competition = competitionName(f.comp)
    return {
      id: newId('tm'),
      home: teamId(f.home, f.homeShort, f.homeColor, f.comp),
      away: teamId(f.away, f.awayShort, f.awayColor, f.comp),
      date,
      time,
      result: f.status === 'finished' ? f.result : null,
      ...(competition !== game.league ? { competition } : {}),
      ext: f.id,
    }
  })
  days = days.map((d) => (d.id === dayId ? { ...d, matches: [...d.matches, ...matches].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)) } : d))
  return { game: { ...game, teams, days, updatedAt: now }, added: matches.length, newTeams }
}

/** Matches of the game that came from an import, have kicked off and still wait for their result. */
export function waitingForResult(game: TipGame, now: number, dayId?: string): TipMatch[] {
  const pad = (n: number) => String(n).padStart(2, '0')
  const d = new Date(now)
  const nowText = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  return game.days
    .filter((day) => !dayId || day.id === dayId)
    .flatMap((day) => day.matches)
    .filter((m) => m.ext && !m.result && m.date && `${m.date}T${m.time || '00:00'}` <= nowText)
}

/** Results of finished fixtures into matches without a result (results typed in by hand stay). */
export function applyFixtureResults(game: TipGame, fixtures: Fixture[], now: number): { game: TipGame; count: number } {
  const results = new Map<string, Score>()
  for (const f of fixtures) {
    if (f.status !== 'finished' || !f.result) continue
    const m = matchOfFixture(game, f)
    if (!m || m.result) continue
    results.set(m.id, f.result)
  }
  if (!results.size) return { game, count: 0 }
  const days = game.days.map((d) => (d.matches.some((m) => results.has(m.id)) ? { ...d, matches: d.matches.map((m) => (results.has(m.id) ? { ...m, result: results.get(m.id)! } : m)) } : d))
  return { game: { ...game, days, updatedAt: now }, count: results.size }
}

/** Range (ms) to fetch the results of these matches: from their first day to the day after the last. */
export function resultRange(matches: TipMatch[]): { from: number; to: number } | null {
  const dates = matches.map((m) => m.date).filter(Boolean).sort()
  if (!dates.length) return null
  const from = Date.parse(`${dates[0]}T00:00:00Z`) - 86400000
  const to = Date.parse(`${dates.at(-1)}T00:00:00Z`) + 2 * 86400000
  return { from, to }
}
