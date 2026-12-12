// Leagues for the tip game: a league (national or international) with its teams, kept on this
// device as a catalogue (IndexedDB `tipLeagues`) so a league-specific tip game can start from it.
// Teams come from CSV, plain text or the text of a PDF (team list or league table).

import { findTeam, MAX_COMPETITION, shortName, TEAM_COLORS, type TipGame, type TipTeam } from './tipGame'

export interface LeagueTeam {
  name: string
  short: string
  color: string
  country?: string
}

export interface TipLeague {
  id: string
  name: string
  country: string
  /** International competition (teams from several countries) */
  international: boolean
  teams: LeagueTeam[]
  createdAt: number
  updatedAt: number
}

export const MAX_LEAGUE_TEAMS = 80

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const colorOk = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

export function leagueFromData(value: unknown): TipLeague | null {
  if (!isRecord(value) || typeof value.id !== 'string' || !text(value.name, MAX_COMPETITION)) return null
  const teams: LeagueTeam[] = []
  for (const t of Array.isArray(value.teams) ? value.teams : []) {
    const name = isRecord(t) ? text(t.name, 80) : ''
    if (!name || teams.length >= MAX_LEAGUE_TEAMS || teams.some((x) => x.name.toLocaleLowerCase('de') === name.toLocaleLowerCase('de'))) continue
    const r = t as Record<string, unknown>
    const country = text(r.country, 40)
    teams.push({ name, short: text(r.short, 4) || shortName(name), color: colorOk(r.color) ? r.color : TEAM_COLORS[teams.length % TEAM_COLORS.length], ...(country ? { country } : {}) })
  }
  return {
    id: value.id,
    name: text(value.name, MAX_COMPETITION),
    country: text(value.country, 40),
    international: value.international === true,
    teams,
    createdAt: typeof value.createdAt === 'number' ? value.createdAt : 0,
    updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : 0,
  }
}

// ---------------------------------------------------------------- reading team lists

export interface ParsedTeams {
  teams: LeagueTeam[]
  unread: string[]
}

const HEADER: Record<string, RegExp> = {
  name: /^(mannschaft|verein|team|name|club|klub)$/i,
  short: /^(kürzel|kurz|abk(ü|ue)rzung|short)$/i,
  color: /^(farbe|color|colour)$/i,
  country: /^(land|nation|country)$/i,
}

/** "1. SV Alpha 10 7 2 1 20:8 +12 23" (a table line) → "SV Alpha"; "SV Alpha" stays. */
export function teamFromLine(line: string): string {
  let s = line.replace(/\s+/g, ' ').trim()
  s = s.replace(/^\(?\d{1,3}[.)]?\s+/, '') // rank
  s = s.replace(/^[↑↓▲▼=-]\s*/, '')
  // trailing numbers, goals "20:8", differences "+12", points
  for (;;) {
    const next = s.replace(/\s+(?:[+-]?\d{1,4}|\d{1,3}\s*:\s*\d{1,3})$/, '')
    if (next === s) break
    s = next
  }
  return s.replace(/[;,|]+$/, '').trim()
}

const pad = (n: number) => n.toString(16).padStart(2, '0')
function colorFrom(v: string): string | null {
  const t = v.trim()
  if (/^#[0-9a-f]{6}$/i.test(t)) return t.toLowerCase()
  if (/^#[0-9a-f]{3}$/i.test(t)) return `#${[...t.slice(1)].map((c) => c + c).join('')}`.toLowerCase()
  const rgb = /^rgb\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\)$/i.exec(t)
  if (rgb) return `#${rgb.slice(1, 4).map((x) => pad(Math.min(255, Number(x)))).join('')}`
  return null
}

/** Teams from CSV (with or without header), one name per line, or lines of a league table. */
export function parseTeamList(input: string): ParsedTeams {
  const teams: LeagueTeam[] = []
  const unread: string[] = []
  const lines = input.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  let columns: Partial<Record<keyof typeof HEADER, number>> | null = null
  const add = (name: string, extra: Partial<LeagueTeam> = {}) => {
    const n = name.slice(0, 80)
    if (!/\p{L}/u.test(n) || teams.some((t) => t.name.toLocaleLowerCase('de') === n.toLocaleLowerCase('de')) || teams.length >= MAX_LEAGUE_TEAMS) return false
    teams.push({ name: n, short: (extra.short || shortName(n)).slice(0, 4).toLocaleUpperCase('de'), color: extra.color || TEAM_COLORS[teams.length % TEAM_COLORS.length], ...(extra.country ? { country: extra.country } : {}) })
    return true
  }
  for (const line of lines) {
    const cells = /[;\t]/.test(line) ? line.split(/[;\t]/).map((c) => c.trim().replace(/^"|"$/g, '')) : null
    if (cells && !columns && cells.some((c) => HEADER.name.test(c))) {
      columns = {}
      cells.forEach((c, i) => {
        for (const [k, re] of Object.entries(HEADER)) if (re.test(c) && columns![k as keyof typeof HEADER] === undefined) columns![k as keyof typeof HEADER] = i
      })
      continue
    }
    // headings and the header row of a table
    if (/^(platz|pl\.|rang|#)(\s|$)/i.test(line) || /^(tabelle|mannschaften|teams)\b/i.test(line) || (/\b(pkt|punkte|tore)\b/i.test(line) && /\b(sp|spiele)\b/i.test(line))) continue
    if (cells) {
      const get = (k: keyof typeof HEADER) => (columns?.[k] !== undefined ? (cells[columns[k]!] ?? '') : '')
      const name = columns?.name !== undefined ? get('name') : teamFromLine(cells.find((c) => /\p{L}/u.test(c) && !colorFrom(c)) ?? '')
      const color = colorFrom(get('color') || cells.find((c) => colorFrom(c)) || '')
      if (!add(teamFromLine(name), { short: get('short'), color: color ?? undefined, country: get('country') || undefined })) unread.push(line)
      continue
    }
    const name = teamFromLine(line)
    if (!name || !add(name)) unread.push(line)
  }
  return { teams, unread }
}

// ---------------------------------------------------------------- into a tip game

/** Adds the league's teams that the game does not have yet; known teams get the league if they had none. */
export function withLeagueTeams(game: TipGame, league: Pick<TipLeague, 'name' | 'teams' | 'international'>, now: number, newId: (prefix: string) => string): { game: TipGame; added: number } {
  const teams: TipTeam[] = game.teams.map((t) => ({ ...t }))
  let added = 0
  for (const lt of league.teams) {
    const known = findTeam({ teams }, lt.name)
    if (known) {
      if (!known.league && !league.international) known.league = league.name
      if (!known.country && lt.country) known.country = lt.country
      continue
    }
    added++
    teams.push({ id: newId('tt'), name: lt.name, short: lt.short, color: lt.color, ...(league.international ? {} : { league: league.name }), ...(lt.country ? { country: lt.country } : {}) })
  }
  return { game: { ...game, teams, updatedAt: now }, added }
}

/** The game's teams of one league as a catalogue league (to reuse it in the next season). */
export function leagueFromGame(game: TipGame, name: string, id: string, now: number): TipLeague {
  const teams = game.teams.filter((t) => (t.league ?? game.league ?? '') === name || (!t.league && name === game.league))
  return {
    id,
    name,
    country: teams.find((t) => t.country)?.country ?? '',
    international: false,
    teams: teams.slice(0, MAX_LEAGUE_TEAMS).map((t) => ({ name: t.name, short: t.short, color: t.color, ...(t.country ? { country: t.country } : {}) })),
    createdAt: now,
    updatedAt: now,
  }
}

/** Leagues named in the game's teams (for "save as league"). */
export const leaguesInGame = (game: TipGame): string[] => [...new Set([game.league ?? '', ...game.teams.map((t) => t.league ?? '')].filter(Boolean))]
