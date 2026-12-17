// Fixtures of the big competitions from free online sources, for the tip game ("🌍 Spiele der Woche").
// Used in the app and by the GitHub Action (scripts/fetch-fixtures.ts) that writes spiele/woche.json
// next to the app every few hours – so this file must not import anything.
//
// Sources, best first per competition:
// - football-data.org (only with a free key, kept as a repository secret for the Action): top leagues
//   and the Champions League, with results.
// - ESPN's public scoreboard (no key, unofficial): every competition incl. Europa League, Conference
//   League, Nations League and the EURO qualifiers.
// - openfootball/football.json on GitHub (no key, public domain): top leagues only, updated once a day.

export type FixtureStatus = 'scheduled' | 'live' | 'finished' | 'postponed'

export interface Fixture {
  /** Source and source id, e.g. "espn:401915511" */
  id: string
  /** Competition key, e.g. "CL" */
  comp: string
  /** ISO time in UTC, e.g. "2026-12-15T20:00:00.000Z" */
  kickoff: string
  home: string
  away: string
  homeShort?: string
  awayShort?: string
  /** #rrggbb */
  homeColor?: string
  awayColor?: string
  /** Final score after 90 minutes (as far as the source tells), null while open */
  result: { home: number; away: number } | null
  status: FixtureStatus
  /** The source knows only the day (kick-off then set to noon) */
  noTime?: true
}

export interface Competition {
  key: string
  /** Name shown in the app and stored as the match's competition */
  name: string
  /** Country for the teams of a national league (international competitions: none) */
  country?: string
  espn?: string
  footballData?: string
  /** openfootball/football.json file name without season, e.g. "en.1" */
  openfootball?: string
  /** Time zone of the kick-off times in openfootball */
  tz?: string
  /** More leagues from around the world: off until chosen under "🌎 Weitere Ligen" */
  extra?: true
}

export const COMPETITIONS: Competition[] = [
  { key: 'PL', name: 'Premier League', country: 'England', espn: 'eng.1', footballData: 'PL', openfootball: 'en.1', tz: 'Europe/London' },
  { key: 'BL1', name: 'Bundesliga', country: 'Deutschland', espn: 'ger.1', footballData: 'BL1', openfootball: 'de.1', tz: 'Europe/Berlin' },
  { key: 'PD', name: 'La Liga', country: 'Spanien', espn: 'esp.1', footballData: 'PD', openfootball: 'es.1', tz: 'Europe/Madrid' },
  { key: 'SA', name: 'Serie A', country: 'Italien', espn: 'ita.1', footballData: 'SA', openfootball: 'it.1', tz: 'Europe/Rome' },
  { key: 'FL1', name: 'Ligue 1', country: 'Frankreich', espn: 'fra.1', footballData: 'FL1', openfootball: 'fr.1', tz: 'Europe/Paris' },
  { key: 'AUT', name: 'Österr. Bundesliga', country: 'Österreich', espn: 'aut.1', openfootball: 'at.1', tz: 'Europe/Vienna' },
  { key: 'CL', name: 'Champions League', espn: 'uefa.champions', footballData: 'CL' },
  { key: 'EL', name: 'Europa League', espn: 'uefa.europa' },
  { key: 'ECL', name: 'Conference League', espn: 'uefa.europa.conf' },
  { key: 'NL', name: 'Nations League', espn: 'uefa.nations' },
  { key: 'EMQ', name: 'EM-Qualifikation', espn: 'uefa.euroq' },
  // more leagues and cups, shown under "🌎 Weitere Ligen" (ESPN only)
  { key: 'BL2', name: '2. Bundesliga', country: 'Deutschland', espn: 'ger.2', extra: true },
  { key: 'ELC', name: 'Championship', country: 'England', espn: 'eng.2', extra: true },
  { key: 'TUR', name: 'Süper Lig', country: 'Türkei', espn: 'tur.1', extra: true },
  { key: 'NED', name: 'Eredivisie', country: 'Niederlande', espn: 'ned.1', extra: true },
  { key: 'POR', name: 'Liga Portugal', country: 'Portugal', espn: 'por.1', extra: true },
  { key: 'BEL', name: 'Pro League (Belgien)', country: 'Belgien', espn: 'bel.1', extra: true },
  { key: 'SUI', name: 'Super League (Schweiz)', country: 'Schweiz', espn: 'sui.1', extra: true },
  { key: 'SCO', name: 'Scottish Premiership', country: 'Schottland', espn: 'sco.1', extra: true },
  { key: 'GRE', name: 'Super League (Griechenland)', country: 'Griechenland', espn: 'gre.1', extra: true },
  { key: 'KSA', name: 'Saudi Pro League', country: 'Saudi-Arabien', espn: 'ksa.1', extra: true },
  { key: 'ARG', name: 'Liga Profesional (Argentinien)', country: 'Argentinien', espn: 'arg.1', extra: true },
  { key: 'BRA', name: 'Brasileirão', country: 'Brasilien', espn: 'bra.1', extra: true },
  { key: 'MEX', name: 'Liga MX', country: 'Mexiko', espn: 'mex.1', extra: true },
  { key: 'MLS', name: 'MLS (USA)', country: 'USA', espn: 'usa.1', extra: true },
  { key: 'LIB', name: 'Copa Libertadores', espn: 'conmebol.libertadores', extra: true },
  { key: 'SUD', name: 'Copa Sudamericana', espn: 'conmebol.sudamericana', extra: true },
  { key: 'FRI', name: 'Testspiele (Klubs)', espn: 'club.friendly', extra: true },
  { key: 'INT', name: 'Länderspiele (Test)', espn: 'fifa.friendly', extra: true },
]

export const competitionByKey = (key: string) => COMPETITIONS.find((c) => c.key === key)

// ---------------------------------------------------------------- time zones

const pad = (n: number) => String(n).padStart(2, '0')

/** Date and time on the clock of a time zone at an instant: ["2026-12-15", "21:00", weekday 0 = Sunday]. */
export function zonedParts(ms: number, tz: string): { date: string; time: string; weekday: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' })
      .formatToParts(new Date(ms))
      .map((p) => [p.type, p.value]),
  )
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday)
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}`, weekday }
}

/** The instant (ms) when the clock in this time zone shows this date and time. */
export function zonedToUtc(date: string, time: string, tz: string): number {
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi] = (time || '00:00').split(':').map(Number)
  const wanted = Date.UTC(y, mo - 1, d, h, mi)
  let guess = wanted
  // two rounds settle daylight saving time changes
  for (let i = 0; i < 2; i++) {
    const p = zonedParts(guess, tz)
    const [py, pmo, pd] = p.date.split('-').map(Number)
    const [ph, pmi] = p.time.split(':').map(Number)
    guess += wanted - Date.UTC(py, pmo - 1, pd, ph, pmi)
  }
  return guess
}

export const APP_TZ = 'Europe/Vienna'

/** Tip week: Tuesday 04:00 (Vienna) up to the next Tuesday 04:00. `offset` = weeks from the current one. */
export function tipWeek(now: number, offset = 0): { from: number; to: number } {
  const p = zonedParts(now, APP_TZ)
  const [y, mo, d] = p.date.split('-').map(Number)
  let back = (p.weekday - 2 + 7) % 7
  const tuesday = (days: number) => {
    const dt = new Date(Date.UTC(y, mo - 1, d + days))
    return zonedToUtc(`${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`, '04:00', APP_TZ)
  }
  // Tuesday before 04:00 still belongs to last week
  if (tuesday(-back) > now) back += 7
  return { from: tuesday(-back + offset * 7), to: tuesday(-back + offset * 7 + 7) }
}

// ---------------------------------------------------------------- parsers

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const goal = (v: unknown): number | null => {
  const n = typeof v === 'string' && /^\d{1,2}$/.test(v.trim()) ? Number(v) : v
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 99 ? n : null
}
const color = (v: unknown) => {
  const s = str(v).replace(/^#/, '')
  return /^[0-9a-f]{6}$/i.test(s) && !/^(000000|ffffff)$/i.test(s) ? `#${s.toLowerCase()}` : undefined
}
const short = (v: unknown) => {
  const s = str(v).toUpperCase()
  return s && s.length <= 4 ? s : undefined
}

/** ESPN scoreboard (site.api.espn.com/apis/site/v2/sports/soccer/<slug>/scoreboard?dates=…). */
export function parseEspn(json: unknown, comp: string): Fixture[] {
  const out: Fixture[] = []
  for (const e of isRecord(json) && Array.isArray(json.events) ? json.events : []) {
    if (!isRecord(e)) continue
    const c = Array.isArray(e.competitions) && isRecord(e.competitions[0]) ? e.competitions[0] : null
    const kickoff = Date.parse(str(e.date))
    const competitors: unknown[] = c && Array.isArray(c.competitors) ? c.competitors : []
    if (!c || !competitors.length || Number.isNaN(kickoff)) continue
    const side = (which: string) => competitors.find((x): x is Record<string, unknown> => isRecord(x) && x.homeAway === which)
    const h = side('home')
    const a = side('away')
    const ht = h && isRecord(h.team) ? h.team : null
    const at = a && isRecord(a.team) ? a.team : null
    if (!h || !a || !ht || !at) continue
    const home = str(ht.displayName) || str(ht.name)
    const away = str(at.displayName) || str(at.name)
    if (!home || !away) continue
    const type = isRecord(c.status) && isRecord(c.status.type) ? c.status.type : isRecord(e.status) && isRecord(e.status.type) ? e.status.type : {}
    const state = str(type.state)
    const name = str(type.name)
    const status: FixtureStatus = /POSTPONED|CANCELED|CANCELLED|ABANDONED|SUSPENDED/.test(name) ? 'postponed' : state === 'post' ? 'finished' : state === 'in' ? 'live' : 'scheduled'
    const hg = goal(h.score)
    const ag = goal(a.score)
    out.push({
      id: `espn:${str(e.id) || `${comp}-${kickoff}-${home}`}`,
      comp,
      kickoff: new Date(kickoff).toISOString(),
      home,
      away,
      homeShort: short(ht.abbreviation),
      awayShort: short(at.abbreviation),
      homeColor: color(ht.color),
      awayColor: color(at.color),
      result: status === 'finished' && hg !== null && ag !== null ? { home: hg, away: ag } : null,
      status,
    })
  }
  return out
}

/** football-data.org v4 (/v4/competitions/<code>/matches?dateFrom=…&dateTo=…). */
export function parseFootballData(json: unknown, comp: string): Fixture[] {
  const out: Fixture[] = []
  for (const m of isRecord(json) && Array.isArray(json.matches) ? json.matches : []) {
    if (!isRecord(m) || !isRecord(m.homeTeam) || !isRecord(m.awayTeam)) continue
    const kickoff = Date.parse(str(m.utcDate))
    const home = str(m.homeTeam.shortName) || str(m.homeTeam.name)
    const away = str(m.awayTeam.shortName) || str(m.awayTeam.name)
    if (Number.isNaN(kickoff) || !home || !away) continue
    const s = str(m.status)
    const status: FixtureStatus = s === 'FINISHED' || s === 'AWARDED' ? 'finished' : s === 'IN_PLAY' || s === 'PAUSED' || s === 'LIVE' ? 'live' : s === 'POSTPONED' || s === 'CANCELLED' || s === 'SUSPENDED' ? 'postponed' : 'scheduled'
    const score = isRecord(m.score) ? m.score : {}
    // after extra time the tip counts the 90 minutes
    const ft = isRecord(score.regularTime) ? score.regularTime : isRecord(score.fullTime) ? score.fullTime : {}
    const hg = goal(ft.home)
    const ag = goal(ft.away)
    out.push({
      id: `fd:${String(m.id ?? `${comp}-${kickoff}-${home}`)}`,
      comp,
      kickoff: new Date(kickoff).toISOString(),
      home,
      away,
      homeShort: short(m.homeTeam.tla),
      awayShort: short(m.awayTeam.tla),
      result: status === 'finished' && hg !== null && ag !== null ? { home: hg, away: ag } : null,
      status,
    })
  }
  return out
}

/** openfootball/football.json season file (times on the league's own clock, maybe with "UTC+1"). */
export function parseOpenfootball(json: unknown, comp: string, tz: string): Fixture[] {
  const out: Fixture[] = []
  for (const m of isRecord(json) && Array.isArray(json.matches) ? json.matches : []) {
    if (!isRecord(m)) continue
    const date = str(m.date)
    const home = str(m.team1)
    const away = str(m.team2)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !home || !away) continue
    const t = /^(\d{1,2}):(\d{2})(?:\s*UTC\s*([+-]\d{1,2}))?/.exec(str(m.time))
    const time = t ? `${pad(Number(t[1]))}:${t[2]}` : '12:00'
    const kickoff = t?.[3] !== undefined ? Date.parse(`${date}T${time}:00Z`) - Number(t[3]) * 3600000 : zonedToUtc(date, time, tz)
    const ft = isRecord(m.score) && Array.isArray(m.score.ft) ? m.score.ft : null
    const hg = ft ? goal(ft[0]) : null
    const ag = ft ? goal(ft[1]) : null
    const result = hg !== null && ag !== null ? { home: hg, away: ag } : null
    out.push({ id: `of:${comp}:${date}:${home}:${away}`, comp, kickoff: new Date(kickoff).toISOString(), home, away, result, status: result ? 'finished' : 'scheduled', ...(t ? {} : { noTime: true as const }) })
  }
  return out
}

/** "2026-27" for a date from July on, else "2025-26". */
export function seasonOf(ms: number): string {
  const d = new Date(ms)
  const y = d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`
}

// ---------------------------------------------------------------- standings

export interface StandingRow {
  rank: number
  team: string
  short?: string
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  points: number
}

/** One table of a competition; leagues with conferences or groups have several, each with a name. */
export interface StandingGroup {
  name?: string
  rows: StandingRow[]
}

const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? Math.round(n) : 0
}

/** ESPN standings (site.api.espn.com/apis/v2/sports/soccer/<slug>/standings), groups nested in "children". */
export function parseEspnStandings(json: unknown): StandingGroup[] {
  const groups: StandingGroup[] = []
  const walk = (node: unknown) => {
    if (!isRecord(node)) return
    const entries = isRecord(node.standings) && Array.isArray(node.standings.entries) ? node.standings.entries : []
    const rows: StandingRow[] = []
    for (const e of entries) {
      if (!isRecord(e) || !isRecord(e.team)) continue
      const team = str(e.team.displayName) || str(e.team.name)
      if (!team) continue
      const stats = new Map<string, unknown>()
      for (const st of Array.isArray(e.stats) ? e.stats : []) if (isRecord(st) && str(st.name)) stats.set(str(st.name), st.value ?? st.displayValue)
      rows.push({
        rank: num(stats.get('rank')) || rows.length + 1,
        team,
        short: short(e.team.abbreviation),
        played: num(stats.get('gamesPlayed')),
        won: num(stats.get('wins')),
        drawn: num(stats.get('ties')),
        lost: num(stats.get('losses')),
        goalsFor: num(stats.get('pointsFor')),
        goalsAgainst: num(stats.get('pointsAgainst')),
        points: num(stats.get('points')),
      })
    }
    if (rows.length) groups.push({ ...(str(node.name) ? { name: str(node.name) } : {}), rows: rows.sort((a, b) => a.rank - b.rank) })
    for (const c of Array.isArray(node.children) ? node.children : []) walk(c)
  }
  walk(json)
  // a single table needs no name
  return groups.length === 1 ? [{ rows: groups[0].rows }] : groups
}

/** football-data.org v4 (/v4/competitions/<code>/standings): only the overall tables. */
export function parseFootballDataStandings(json: unknown): StandingGroup[] {
  const groups: StandingGroup[] = []
  for (const s of isRecord(json) && Array.isArray(json.standings) ? json.standings : []) {
    if (!isRecord(s) || (s.type !== undefined && s.type !== 'TOTAL') || !Array.isArray(s.table)) continue
    const rows: StandingRow[] = []
    for (const r of s.table) {
      if (!isRecord(r) || !isRecord(r.team)) continue
      const team = str(r.team.shortName) || str(r.team.name)
      if (!team) continue
      rows.push({ rank: num(r.position) || rows.length + 1, team, short: short(r.team.tla), played: num(r.playedGames), won: num(r.won), drawn: num(r.draw), lost: num(r.lost), goalsFor: num(r.goalsFor), goalsAgainst: num(r.goalsAgainst), points: num(r.points) })
    }
    if (rows.length) groups.push({ ...(str(s.group) ? { name: str(s.group).replace(/^GROUP_/, 'Gruppe ') } : {}), rows })
  }
  return groups.length === 1 ? [{ rows: groups[0].rows }] : groups
}

/** Fold a team name for comparing: lower case, no accents, letters and digits only. */
export const foldName = (s: string) =>
  s
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '')

export interface TablePlace {
  /** Competition key of the table */
  comp: string
  group?: string
  row: StandingRow
}

/** Place of a team in the tables: first in the competitions named (e.g. the match's, then the team's league). */
export function placeOf(tables: Record<string, StandingGroup[]>, team: string, comps: string[]): TablePlace | null {
  const name = foldName(team)
  if (!name) return null
  for (const comp of comps) {
    for (const g of tables[comp] ?? []) {
      const row = g.rows.find((r) => foldName(r.team) === name)
      if (row) return { comp, ...(g.name ? { group: g.name } : {}), row }
    }
  }
  return null
}

// ---------------------------------------------------------------- loading

export type FetchJson = (url: string, headers?: Record<string, string>) => Promise<unknown>

const ymd = (ms: number, sep = '') => {
  const d = new Date(ms)
  return [d.getUTCFullYear(), pad(d.getUTCMonth() + 1), pad(d.getUTCDate())].join(sep)
}

export interface LoadOptions {
  /** football-data.org key (only in the Action, never in the app) */
  footballDataToken?: string
  /** Leave out the unofficial ESPN source */
  noEspn?: boolean
  /** Only these competition keys (default: all) */
  only?: string[]
  /** Progress or problems, e.g. for the Action's log */
  log?: (text: string) => void
}

/**
 * All fixtures between `from` and `to` (ms), per competition from the best source that answers.
 * Never throws: a source that fails is skipped.
 */
export async function loadFixtures(from: number, to: number, fetchJson: FetchJson, options: LoadOptions = {}): Promise<{ fixtures: Fixture[]; sources: Record<string, string> }> {
  const log = options.log ?? (() => {})
  const inRange = (f: Fixture) => {
    const k = Date.parse(f.kickoff)
    return k >= from && k < to
  }
  const seasons = [...new Set([seasonOf(from), seasonOf(to - 1)])]
  const ofCache = new Map<string, Promise<unknown>>()
  const comps = COMPETITIONS.filter((c) => !options.only || options.only.includes(c.key))
  const results = await Promise.all(
    comps.map(async (c) => {
      const tries: [string, () => Promise<Fixture[]>][] = []
      if (c.footballData && options.footballDataToken)
        tries.push(['football-data.org', async () => parseFootballData(await fetchJson(`https://api.football-data.org/v4/competitions/${c.footballData}/matches?dateFrom=${ymd(from, '-')}&dateTo=${ymd(to, '-')}`, { 'X-Auth-Token': options.footballDataToken! }), c.key)])
      if (c.espn && !options.noEspn)
        tries.push([
          'ESPN',
          async () => {
            // the scoreboard takes a single day or a whole month (YYYYMM), not a range of days
            const months = new Set<string>()
            for (let t = from; t < to; t += 86400000) months.add(ymd(t).slice(0, 6))
            months.add(ymd(to - 1).slice(0, 6))
            const parts: Fixture[][] = []
            for (const month of months) {
              const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${c.espn}/scoreboard?dates=${month}`
              let json: unknown
              try {
                json = await fetchJson(`${url}&limit=500`)
              } catch {
                json = await fetchJson(url)
              }
              parts.push(parseEspn(json, c.key))
            }
            const seen = new Set<string>()
            return parts.flat().filter((f) => !seen.has(f.id) && !!seen.add(f.id))
          },
        ])
      if (c.openfootball)
        tries.push([
          'openfootball',
          async () => {
            const lists = await Promise.all(
              seasons.map(async (s) => {
                const url = `https://raw.githubusercontent.com/openfootball/football.json/master/${s}/${c.openfootball}.json`
                if (!ofCache.has(url)) ofCache.set(url, fetchJson(url))
                return parseOpenfootball(await ofCache.get(url), c.key, c.tz ?? APP_TZ)
              }),
            )
            return lists.flat()
          },
        ])
      for (const [name, run] of tries) {
        try {
          const list = (await run()).filter(inRange)
          return { key: c.key, source: name, list }
        } catch (err) {
          log(`${c.name}: ${name} nicht erreichbar (${err instanceof Error ? err.message : String(err)})`)
        }
      }
      return { key: c.key, source: '', list: [] as Fixture[] }
    }),
  )
  const sources: Record<string, string> = {}
  const fixtures: Fixture[] = []
  for (const r of results) {
    if (r.source) sources[r.key] = r.source
    fixtures.push(...r.list)
  }
  fixtures.sort((a, b) => a.kickoff.localeCompare(b.kickoff) || a.comp.localeCompare(b.comp))
  return { fixtures, sources }
}

/**
 * Current tables per competition key (football-data.org with a key, else ESPN). Cups without a table
 * are simply missing. Never throws.
 */
export async function loadTables(fetchJson: FetchJson, options: LoadOptions = {}): Promise<{ tables: Record<string, StandingGroup[]>; sources: Record<string, string> }> {
  const log = options.log ?? (() => {})
  const comps = COMPETITIONS.filter((c) => !options.only || options.only.includes(c.key))
  const results = await Promise.all(
    comps.map(async (c) => {
      const tries: [string, () => Promise<StandingGroup[]>][] = []
      if (c.footballData && options.footballDataToken)
        tries.push(['football-data.org', async () => parseFootballDataStandings(await fetchJson(`https://api.football-data.org/v4/competitions/${c.footballData}/standings`, { 'X-Auth-Token': options.footballDataToken! }))])
      if (c.espn && !options.noEspn) tries.push(['ESPN', async () => parseEspnStandings(await fetchJson(`https://site.api.espn.com/apis/v2/sports/soccer/${c.espn}/standings`))])
      for (const [name, run] of tries) {
        try {
          const groups = await run()
          if (groups.length) return { key: c.key, source: name, groups }
        } catch (err) {
          log(`Tabelle ${c.name}: ${name} nicht erreichbar (${err instanceof Error ? err.message : String(err)})`)
        }
      }
      return { key: c.key, source: '', groups: [] as StandingGroup[] }
    }),
  )
  const tables: Record<string, StandingGroup[]> = {}
  const sources: Record<string, string> = {}
  for (const r of results) {
    if (!r.groups.length) continue
    tables[r.key] = r.groups
    sources[r.key] = r.source
  }
  return { tables, sources }
}

/** The file the Action writes next to the app ("spiele/woche.json"). */
export interface FixtureFeed {
  version: 1
  /** When it was fetched (ISO) */
  fetchedAt: string
  /** Range covered (ISO) */
  from: string
  to: string
  /** Source per competition key */
  sources: Record<string, string>
  fixtures: Fixture[]
  /** Current tables per competition key (since the tables came in; missing in older files) */
  tables?: Record<string, StandingGroup[]>
  /** When the tables were fetched (ISO) */
  tablesAt?: string
}

/** Tables read from the file: broken rows and groups are left out. */
function tablesFromData(v: unknown): Record<string, StandingGroup[]> {
  const out: Record<string, StandingGroup[]> = {}
  if (!isRecord(v)) return out
  for (const [key, groups] of Object.entries(v)) {
    if (!Array.isArray(groups)) continue
    const list: StandingGroup[] = []
    for (const g of groups) {
      if (!isRecord(g) || !Array.isArray(g.rows)) continue
      const rows = g.rows
        .filter((r): r is Record<string, unknown> => isRecord(r) && !!str(r.team))
        .map((r) => ({ rank: num(r.rank), team: str(r.team), ...(short(r.short) ? { short: short(r.short) } : {}), played: num(r.played), won: num(r.won), drawn: num(r.drawn), lost: num(r.lost), goalsFor: num(r.goalsFor), goalsAgainst: num(r.goalsAgainst), points: num(r.points) }))
      if (rows.length) list.push({ ...(str(g.name) ? { name: str(g.name) } : {}), rows })
    }
    if (list.length) out[key] = list
  }
  return out
}

/** A feed read from the file, null when broken. */
export function feedFromData(v: unknown): FixtureFeed | null {
  if (!isRecord(v) || v.version !== 1 || !Array.isArray(v.fixtures) || Number.isNaN(Date.parse(str(v.from))) || Number.isNaN(Date.parse(str(v.to)))) return null
  const fixtures = v.fixtures.filter(
    (f): f is Fixture => isRecord(f) && typeof f.id === 'string' && typeof f.comp === 'string' && typeof f.home === 'string' && typeof f.away === 'string' && !Number.isNaN(Date.parse(str(f.kickoff))),
  )
  return {
    version: 1,
    fetchedAt: str(v.fetchedAt),
    from: str(v.from),
    to: str(v.to),
    sources: isRecord(v.sources) ? (Object.fromEntries(Object.entries(v.sources).filter(([, s]) => typeof s === 'string')) as Record<string, string>) : {},
    fixtures: fixtures.map((f) => ({ ...f, result: f.result && goal(f.result.home) !== null && goal(f.result.away) !== null ? { home: f.result.home, away: f.result.away } : null })),
    tables: tablesFromData(v.tables),
    ...(str(v.tablesAt) ? { tablesAt: str(v.tablesAt) } : {}),
  }
}
