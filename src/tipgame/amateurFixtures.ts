// "⚽ NÖFV-Spiele der Woche": fixture lists of amateur leagues (e.g. of the Lower Austrian FA) that the
// game master pastes once per league (text or PDF from the ÖFB page or app). The ÖFB pages block
// automatic fetching, so the lists are kept on this device and the weekly window picks from them.
// Pasting a league again (e.g. with results) replaces its list; results then reach the tip game.

import { APP_TZ, zonedToUtc, type Fixture } from './fixtureSources'
import type { ParsedSchedule } from './scheduleImport'

export const AMATEUR_STORE_KEY = 'trainingsplaner.amateurFixtures'
/** Id prefix of matches from a pasted list (they have no online source for results) */
export const AMATEUR_PREFIX = 'man:'
export const MAX_AMATEUR_LEAGUES = 30
const MAX_PER_LEAGUE = 600

export interface AmateurLeague {
  name: string
  /** When the list was pasted (ms) */
  savedAt: number
  fixtures: Fixture[]
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The leagues read from storage; broken entries are dropped. */
export function amateurFromData(v: unknown): AmateurLeague[] {
  if (!Array.isArray(v)) return []
  const out: AmateurLeague[] = []
  for (const l of v) {
    if (!isRecord(l) || typeof l.name !== 'string' || !l.name.trim() || !Array.isArray(l.fixtures) || out.some((x) => x.name === l.name)) continue
    const fixtures = l.fixtures.filter(
      (f): f is Fixture => isRecord(f) && typeof f.id === 'string' && f.id.startsWith(AMATEUR_PREFIX) && typeof f.home === 'string' && typeof f.away === 'string' && typeof f.kickoff === 'string' && !Number.isNaN(Date.parse(f.kickoff)),
    )
    out.push({ name: l.name.trim().slice(0, 60), savedAt: typeof l.savedAt === 'number' ? l.savedAt : 0, fixtures: fixtures.map((f) => ({ ...f, comp: l.name as string })) })
    if (out.length >= MAX_AMATEUR_LEAGUES) break
  }
  return out
}

export function loadAmateur(): AmateurLeague[] {
  try {
    return amateurFromData(JSON.parse(localStorage.getItem(AMATEUR_STORE_KEY) ?? '[]'))
  } catch {
    return []
  }
}

export function saveAmateur(leagues: AmateurLeague[]): void {
  localStorage.setItem(AMATEUR_STORE_KEY, JSON.stringify(leagues))
}

const key = (s: string) => s.toLocaleLowerCase('de').replace(/\s+/g, ' ').trim()

/** The matches of a read fixture list as fixtures of this league (matches without a date are left out). */
export function fixturesFromSchedule(parsed: ParsedSchedule, league: string): Fixture[] {
  const name = league.trim().slice(0, 60)
  const seen = new Set<string>()
  const out: Fixture[] = []
  for (const m of parsed.days.flatMap((d) => d.matches)) {
    if (!m.date) continue
    const id = `${AMATEUR_PREFIX}${key(name)}:${m.date}:${key(m.home)}:${key(m.away)}`
    if (seen.has(id)) continue
    seen.add(id)
    out.push({
      id,
      comp: name,
      kickoff: new Date(zonedToUtc(m.date, m.time || '12:00', APP_TZ)).toISOString(),
      home: m.home,
      away: m.away,
      result: m.result,
      status: m.result ? 'finished' : 'scheduled',
      ...(m.time ? {} : { noTime: true as const }),
    })
    if (out.length >= MAX_PER_LEAGUE) break
  }
  return out
}

/** The leagues with this league's list replaced (or added), sorted by name. */
export function withLeague(leagues: AmateurLeague[], name: string, fixtures: Fixture[], now: number): AmateurLeague[] {
  const clean = name.trim().slice(0, 60)
  const rest = leagues.filter((l) => key(l.name) !== key(clean))
  return [...rest, { name: clean, savedAt: now, fixtures }].sort((a, b) => a.name.localeCompare(b.name, 'de')).slice(0, MAX_AMATEUR_LEAGUES)
}

/** All fixtures of the stored leagues kicking off between `from` and `to` (ms). */
export function amateurFixtures(leagues: AmateurLeague[], from = -Infinity, to = Infinity): Fixture[] {
  return leagues
    .flatMap((l) => l.fixtures)
    .filter((f) => {
      const k = Date.parse(f.kickoff)
      return k >= from && k < to
    })
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff))
}
