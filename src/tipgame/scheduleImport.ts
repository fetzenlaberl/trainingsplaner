// "Spielplan einfügen": a fixture list as text (copied from a website, a PDF or a chat) or CSV
// becomes match days with matches; unknown teams are created. Understood per line:
//   "1. Spieltag" / "Spieltag 1" / "1. Runde"         → a new match day
//   "SV A - FC B", "SV A – FC B", "SV A vs FC B"       → a match (optionally with "12.01.2027 15:30" and "2:1")
//   CSV with ; or tab: day number, date, time, home, away, result in any order (header row is skipped)

import { findTeam, shortName, TEAM_COLORS, type Score, type TipGame, type TipMatch } from './tipGame'

export interface ParsedMatch {
  home: string
  away: string
  date: string
  time: string
  result: Score | null
}

export interface ParsedSchedule {
  days: { name: string; matches: ParsedMatch[] }[]
  /** Team names not in the game yet (created on apply) */
  newTeams: string[]
  /** Lines that were not understood */
  unread: string[]
}

const DAY_HEADER = /^\s*(?:(\d{1,3})\s*\.?\s*(spieltag|runde|matchday|round)\b|(spieltag|runde|matchday|round)\s*(\d{1,3}))\s*[:.]?\s*$/i
const DATE = /(?<![\d.])(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})?(?![\d])/
const TIME_AFTER_DATE = /^[\s,;]*(?:um\s*)?(\d{1,2})[:.](\d{2})(?!\d)\s*(?:uhr)?/i
const TIME_UHR = /(?<![\d:])(\d{1,2})[:.](\d{2})\s*uhr/i
const RESULT = /(?<![\d:.])(\d{1,2})\s*:\s*(\d{1,2})(?![\d:.])/
const TEAM_SPLIT = /\s+(?:-|–|—|vs\.?|gegen|:)\s+/i

const pad = (n: number) => String(n).padStart(2, '0')

/** "12.01." with the year that is closest to today (a season spans the turn of the year). */
function dateFrom(d: number, m: number, y: string | undefined, today: string): string {
  if (d < 1 || d > 31 || m < 1 || m > 12) return ''
  let year: number
  if (y) year = y.length === 2 ? 2000 + Number(y) : Number(y)
  else {
    const [ty, tm] = today.split('-').map(Number)
    year = ty
    // more than half a year before today → next year, more than half a year after → last year
    const diff = (year - ty) * 12 + (m - tm)
    if (diff < -6) year++
    else if (diff > 6) year--
  }
  return `${year}-${pad(m)}-${pad(d)}`
}

/** Date, time and result taken out of a line; the rest is returned. */
function takeParts(line: string, today: string): { rest: string; date: string; time: string; result: Score | null } {
  let rest = line
  let date = ''
  let time = ''
  const dm = DATE.exec(rest)
  if (dm) {
    date = dateFrom(Number(dm[1]), Number(dm[2]), dm[3], today)
    const after = rest.slice(dm.index + dm[0].length)
    const tm = TIME_AFTER_DATE.exec(after)
    if (tm && Number(tm[1]) < 24) {
      time = `${pad(Number(tm[1]))}:${tm[2]}`
      rest = rest.slice(0, dm.index) + ' ' + after.slice(tm[0].length)
    } else rest = rest.slice(0, dm.index) + ' ' + after
    // weekday names before the date
    rest = rest.replace(/\b(mo|di|mi|do|fr|sa|so|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b\.?,?/gi, ' ')
  }
  if (!time) {
    const tu = TIME_UHR.exec(rest)
    if (tu && Number(tu[1]) < 24) {
      time = `${pad(Number(tu[1]))}:${tu[2]}`
      rest = rest.slice(0, tu.index) + ' ' + rest.slice(tu.index + tu[0].length)
    }
  }
  let result: Score | null = null
  const rm = RESULT.exec(rest)
  if (rm) {
    result = { home: Number(rm[1]), away: Number(rm[2]) }
    rest = rest.slice(0, rm.index) + ' ' + rest.slice(rm.index + rm[0].length)
  }
  return { rest, date, time, result }
}

const clean = (s: string) =>
  s
    .replace(/\(.*?\)/g, ' ')
    .replace(/^[\s\d.,;:|#-]+|[\s,;:|-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** Reads a fixture list; nothing is changed yet. */
export function parseSchedule(text: string, game: Pick<TipGame, 'teams' | 'days'>, today: string): ParsedSchedule {
  const days: ParsedSchedule['days'] = []
  const unread: string[] = []
  const known = new Set<string>()
  const newTeams: string[] = []
  let current: ParsedSchedule['days'][number] | null = null
  const dayNamed = (name: string) => {
    let d = days.find((x) => x.name === name)
    if (!d) {
      d = { name, matches: [] }
      days.push(d)
    }
    return d
  }
  const note = (team: string) => {
    const key = team.toLocaleLowerCase('de')
    if (known.has(key) || findTeam(game, team)) return
    known.add(key)
    newTeams.push(team)
  }

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const header = DAY_HEADER.exec(line)
    if (header) {
      current = dayNamed(`${header[1] ?? header[4]}. Spieltag`)
      continue
    }
    const cells = /[;\t]/.test(line) ? line.split(/[;\t]/).map((c) => c.trim().replace(/^"|"$/g, '')) : null
    let match: ParsedMatch | null = null
    let dayName: string | null = null
    if (cells) {
      if (cells.some((c) => /^(heim|gast|home|away|heimmannschaft)$/i.test(c))) continue
      const { date, time, result } = takeParts(cells.join(' ; '), today)
      const teams: string[] = []
      for (const c of cells) {
        if (!c) continue
        const day = /^(\d{1,3})\.?\s*(spieltag|runde)?$/i.exec(c) ?? /^(?:spieltag|runde)\s*(\d{1,3})$/i.exec(c)
        if (day) {
          dayName = `${day[1]}. Spieltag`
          continue
        }
        const rest = clean(takeParts(c, today).rest)
        if (rest && /\p{L}/u.test(rest)) teams.push(rest)
      }
      if (teams.length === 2) match = { home: teams[0], away: teams[1], date, time, result }
    } else {
      const { rest, date, time, result } = takeParts(line, today)
      const parts = rest.split(TEAM_SPLIT).map(clean).filter(Boolean)
      if (parts.length === 2 && parts.every((p) => /\p{L}/u.test(p))) match = { home: parts[0], away: parts[1], date, time, result }
    }
    if (!match || match.home.toLocaleLowerCase('de') === match.away.toLocaleLowerCase('de')) {
      unread.push(line)
      continue
    }
    note(match.home)
    note(match.away)
    const day: ParsedSchedule['days'][number] = dayName ? dayNamed(dayName) : (current ?? dayNamed(`${game.days.length + 1}. Spieltag`))
    if (!dayName && !current) current = day
    day.matches.push(match)
  }
  return { days: days.filter((d) => d.matches.length > 0), newTeams, unread }
}

/** Adds the read days (a day with the same name gets the matches appended) and the new teams. */
export function applySchedule(game: TipGame, parsed: ParsedSchedule, now: number, newId: (prefix: string) => string): TipGame {
  const teams = [...game.teams]
  const teamId = (name: string) => {
    const found = findTeam({ teams }, name)
    if (found) return found.id
    const id = newId('tt')
    teams.push({ id, name: name.slice(0, 80), short: shortName(name), color: TEAM_COLORS[teams.length % TEAM_COLORS.length] })
    return id
  }
  const days = game.days.map((d) => ({ ...d, matches: [...d.matches] }))
  for (const pd of parsed.days) {
    let day = days.find((d) => d.name === pd.name)
    if (!day) {
      day = { id: newId('td'), name: pd.name, matches: [] }
      days.push(day)
    }
    for (const m of pd.matches) {
      const match: TipMatch = { id: newId('tm'), home: teamId(m.home), away: teamId(m.away), date: m.date, time: m.time, result: m.result }
      day.matches.push(match)
    }
  }
  return { ...game, teams, days, updatedAt: now }
}
