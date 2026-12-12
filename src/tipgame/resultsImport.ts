// Results of many matches at once: lines from a web page, a PDF, a CSV or the group chat
// ("SV Alpha - FC Beta 2:1", "SV Alpha 2:1 FC Beta", "Alpha;Beta;2;1", "[12.09.26, 18:01] Pia: Alpha Beta 2-1").
// Both teams are found by their names anywhere in the line; the score is the last "x:y" / "x-y"
// outside brackets (half-time scores in brackets and kick-off times like 15:30 are skipped).

import { MAX_GOALS, type Score, type TipDay, type TipGame, type TipTeam } from './tipGame'

export interface ReadResult {
  dayId: string
  matchId: string
  result: Score
  /** Result before (null = none) */
  old: Score | null
  line: string
}

export interface ResultsRead {
  results: ReadResult[]
  /** Lines with a score whose match was not found */
  unread: string[]
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')

/** Positions of the teams named in a line (longest names first, no overlaps), in reading order. */
function teamsInLine(line: string, teams: TipTeam[]): { team: TipTeam; at: number; end: number }[] {
  const text = fold(line)
  const found: { team: TipTeam; at: number; end: number }[] = []
  const names = teams.flatMap((t) => [{ t, n: fold(t.name) }, ...(t.short.length >= 3 ? [{ t, n: fold(t.short), short: true }] : [])]).sort((a, b) => b.n.length - a.n.length)
  for (const { t, n } of names) {
    if (!n || found.some((f) => f.team.id === t.id)) continue
    let from = 0
    for (;;) {
      const at = text.indexOf(n, from)
      if (at < 0) break
      const end = at + n.length
      const wordStart = at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1])
      const wordEnd = end === text.length || !/[\p{L}\p{N}]/u.test(text[end])
      if (wordStart && wordEnd && !found.some((f) => at < f.end && end > f.at)) {
        found.push({ team: t, at, end })
        break
      }
      from = at + 1
    }
  }
  return found.sort((a, b) => a.at - b.at)
}

/** The score of a line after the team names are cut out; null without one. */
function scoreInLine(rest: string): Score | null {
  const clean = rest
    .replace(/\(.*?\)/g, ' ') // half-time
    .replace(/\[.*?\]/g, ' ') // chat time stamp
    .replace(/\b\d{1,2}\.\d{1,2}\.(\d{2,4})?/g, ' ') // dates
    .replace(/\b\d{1,2}[:.]\d{2}\s*uhr\b/gi, ' ')
  const cells = clean.split(/[;\t]/).map((c) => c.trim())
  // CSV with goals in two cells: "…;2;1"
  const nums = cells.filter((c) => /^\d{1,2}$/.test(c))
  if (cells.length >= 3 && nums.length === 2) return { home: Math.min(MAX_GOALS, +nums[0]), away: Math.min(MAX_GOALS, +nums[1]) }
  const all = [...clean.matchAll(/(?<![\d:])(\d{1,2})\s*[:\-–]\s*(\d{1,2})(?![\d:])/g)].filter((m) => !(m[1].length === 2 && m[2].length === 2))
  const last = all.at(-1)
  return last ? { home: Math.min(MAX_GOALS, +last[1]), away: Math.min(MAX_GOALS, +last[2]) } : null
}

/**
 * Reads results for the matches of the game. Matches of `day` come first; otherwise the pairing is
 * looked for in all days (the first one without a result, else the last one). A pairing given the
 * other way round ("Beta - Alpha 1:2") is turned around.
 */
export function readResults(text: string, game: TipGame, day: TipDay | undefined): ResultsRead {
  const read: ResultsRead = { results: [], unread: [] }
  const days = day ? [day, ...game.days.filter((d) => d.id !== day.id)] : game.days
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const teams = teamsInLine(line, game.teams)
    if (teams.length < 2) {
      if (/\d\s*[:\-–]\s*\d/.test(line) && teams.length === 1) read.unread.push(line)
      continue
    }
    const [a, b] = teams
    // text without the two names (keeps separators so CSV cells stay apart)
    const f = fold(line)
    const rest = f.slice(0, a.at) + ' ' + f.slice(a.end, b.at) + ' ' + f.slice(b.end)
    const score = scoreInLine(rest)
    if (!score) continue
    const candidates: { d: TipDay; m: TipDay['matches'][number]; swap: boolean }[] = []
    for (const d of days)
      for (const m of d.matches) {
        if (m.home === a.team.id && m.away === b.team.id) candidates.push({ d, m, swap: false })
        else if (m.home === b.team.id && m.away === a.team.id) candidates.push({ d, m, swap: true })
      }
    const found = (day && candidates.find((c) => c.d.id === day.id)) || candidates.find((c) => !c.m.result) || candidates.at(-1) || null
    if (!found) {
      read.unread.push(line)
      continue
    }
    const result = found.swap ? { home: score.away, away: score.home } : score
    const known = read.results.findIndex((r) => r.matchId === found!.m.id)
    const entry = { dayId: found.d.id, matchId: found.m.id, result, old: found.m.result, line }
    if (known >= 0) read.results[known] = entry
    else read.results.push(entry)
  }
  return read
}

/** Writes the chosen results. */
export function applyResults(game: TipGame, results: ReadResult[], now: number): TipGame {
  const byMatch = new Map(results.map((r) => [r.matchId, r.result]))
  return {
    ...game,
    days: game.days.map((d) => (d.matches.some((m) => byMatch.has(m.id)) ? { ...d, matches: d.matches.map((m) => (byMatch.has(m.id) ? { ...m, result: byMatch.get(m.id)! } : m)) } : d)),
    updatedAt: now,
  }
}
