// Minutes, goals, assists and cards per player, worked out from a match report: starters play
// from the kick-off, substitutions and sendings-off end or start their time on the pitch.

import { minuteValue, sortedEvents, type Match } from './match'

export const DEFAULT_MATCH_LENGTH = 90
/** Usual match lengths (adults 90, youth shorter) */
export const MATCH_LENGTHS = [90, 80, 70, 60, 50, 40]
export const MIN_MATCH_LENGTH = 10
export const MAX_MATCH_LENGTH = 130

export function matchLength(match: Pick<Match, 'durationMin'>): number {
  return match.durationMin ?? DEFAULT_MATCH_LENGTH
}

export interface PlayerMatchStats {
  playerId: string
  name: string
  number: string
  started: boolean
  /** Started or came on */
  appeared: boolean
  /** Minutes on the pitch; null if a minute needed for it is missing */
  minutes: number | null
  goals: number
  assists: number
  ownGoals: number
  yellow: number
  yellowRed: number
  red: number
}

/** Statistics of every player of the report (bench players who did not come on included, with 0 minutes). */
export function matchPlayerStats(match: Pick<Match, 'players' | 'events' | 'durationMin'>): PlayerMatchStats[] {
  const length = matchLength(match)
  const stats = new Map<string, PlayerMatchStats>()
  /** When a player on the pitch came on (null = unknown minute) */
  const onPitch = new Map<string, number | null>()
  for (const p of match.players) {
    stats.set(p.playerId, {
      playerId: p.playerId,
      name: p.name,
      number: p.number,
      started: p.role === 'starter',
      appeared: p.role === 'starter',
      minutes: 0,
      goals: 0,
      assists: 0,
      ownGoals: 0,
      yellow: 0,
      yellowRed: 0,
      red: 0,
    })
    if (p.role === 'starter') onPitch.set(p.playerId, 0)
  }
  const leave = (id: string | null, minute: number | null) => {
    if (!id || !onPitch.has(id)) return
    const s = stats.get(id)
    const from = onPitch.get(id)!
    onPitch.delete(id)
    if (!s || s.minutes === null) return
    s.minutes = from === null || minute === null ? null : s.minutes + Math.max(0, minute - from)
  }
  for (const e of sortedEvents(match.events)) {
    const raw = minuteValue(e.minute)
    const minute = Number.isFinite(raw) ? Math.min(Math.floor(raw), length) : null
    const who = e.playerId ? stats.get(e.playerId) : undefined
    switch (e.kind) {
      case 'goal':
        if (who) who.goals++
        if (e.otherId) {
          const helper = stats.get(e.otherId)
          if (helper) helper.assists++
        }
        break
      case 'ownGoal':
        if (who) who.ownGoals++
        break
      case 'yellow':
        if (who) who.yellow++
        break
      case 'yellowRed':
        if (who) who.yellowRed++
        leave(e.playerId, minute)
        break
      case 'red':
        if (who) who.red++
        leave(e.playerId, minute)
        break
      case 'sub': {
        leave(e.playerId, minute)
        const coming = e.otherId ? stats.get(e.otherId) : undefined
        if (coming && e.otherId && !onPitch.has(e.otherId)) {
          coming.appeared = true
          onPitch.set(e.otherId, minute)
        }
        break
      }
    }
  }
  for (const id of [...onPitch.keys()]) leave(id, length)
  return [...stats.values()]
}

/** Players who played, by minutes (most first), then by number. */
export function playedStats(list: PlayerMatchStats[]): PlayerMatchStats[] {
  const n = (s: PlayerMatchStats) => Number.parseInt(s.number, 10) || 999
  return list.filter((s) => s.appeared).sort((a, b) => (b.minutes ?? -1) - (a.minutes ?? -1) || n(a) - n(b))
}

/** "1 Tor · 1 Vorlage · Gelb" for one player (empty if nothing happened). */
export function statsLine(s: PlayerMatchStats): string {
  return [
    s.goals ? `${s.goals} ${s.goals === 1 ? 'Tor' : 'Tore'}` : '',
    s.assists ? `${s.assists} ${s.assists === 1 ? 'Vorlage' : 'Vorlagen'}` : '',
    s.ownGoals ? `${s.ownGoals} Eigentor${s.ownGoals === 1 ? '' : 'e'}` : '',
    s.yellow ? 'Gelb' : '',
    s.yellowRed ? 'Gelb-Rot' : '',
    s.red ? 'Rot' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
