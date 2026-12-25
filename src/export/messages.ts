// Ready-made messages for the team group (WhatsApp, Signal, mail …): date, time, place, who plays.
import { SESSION_KINDS } from '../sessions/week'
import { createSession, type TrainingSession } from '../sessions/session'
import { SPLIT_TEAMS, type TeamSplit } from '../sessions/teamSplit'
import type { Attendance } from '../teams/attendance'
import { shortDay, type HomeProgram } from '../teams/homeProgram'
import { matchPlayerLabel, meetingText, type Match } from '../teams/match'
import { playerLabel, type TeamPlayer } from '../teams/team'

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** "Sa 12.12." – weekday and day; "" without a date. */
export function shortDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return ''
  const day = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()
  return `${WEEKDAYS[day]} ${m[3]}.${m[2]}.`
}

/** Name of the Man of the Match from the line-up, or "" when none is set. */
export function motmPlayerName(match: Pick<Match, 'players' | 'ratings'>): string {
  const id = match.ratings?.motm
  const p = id ? match.players.find((mp) => mp.playerId === id) : undefined
  return p ? p.name.trim() || matchPlayerLabel(p) : ''
}

/**
 * Message for a match: date, opponent, meeting point, kick-off, venue and the players in the
 * squad; with `motm` also the Man of the Match (never the marks themselves).
 */
export function matchMessage(match: Match, teamName: string, motm = false): string {
  const opponent = match.opponent.trim() || 'Gegner offen'
  const head = [shortDate(match.date), `${match.venue === 'home' ? 'Heimspiel' : 'Auswärts'} gegen ${opponent}`].filter(Boolean).join(' · ')
  const players = [...match.players.filter((p) => p.role === 'starter'), ...match.players.filter((p) => p.role === 'bench')]
  const names = players.map((p) => p.name.trim() || matchPlayerLabel(p))
  return [
    `⚽ ${teamName ? `${teamName}: ` : ''}${head}`,
    match.competition.trim(),
    meetingText(match),
    match.time ? `Anstoß ${match.time} Uhr` : '',
    match.place?.trim() ? `📍 ${match.place.trim()}` : '',
    names.length ? `\nDabei (${names.length}): ${names.join(', ')}` : '',
    motm && motmPlayerName(match) ? `\n🏆 Man of the Match: ${motmPlayerName(match)}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

/** Message with the teams of a training: one line per bib colour (names only, no marks). */
export function teamsMessage(split: TeamSplit, players: TeamPlayer[], date: string): string {
  const names = (ids: string[]) =>
    ids
      .flatMap((id) => players.find((p) => p.id === id) ?? [])
      .map((p) => p.name.trim() || playerLabel(p) || 'Ohne Namen')
      .join(', ')
  return [
    ['👥 Teams', shortDate(date)].filter(Boolean).join(' · '),
    ...split.teams.map((ids, i) => `\n${SPLIT_TEAMS[i].dot} ${SPLIT_TEAMS[i].name} (${ids.length}): ${names(ids)}`),
    split.out.length ? `\nSetzt aus: ${names(split.out)}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

/** Message for a session: date, time, kind or title, place and goal. */
export function sessionMessage(session: TrainingSession): string {
  const kind = SESSION_KINDS.find((k) => k.key === session.kind)?.name ?? 'Training'
  const title = session.title.trim() && session.title.trim() !== createSession(0).title ? session.title.trim() : ''
  const when = [shortDate(session.date), session.startTime ? `${session.startTime} Uhr` : ''].filter(Boolean).join(', ')
  return [
    `🏃 ${[session.team.trim(), kind].filter(Boolean).join(' ')}${when ? ` · ${when}` : ''}`,
    title && title !== kind ? `Thema: ${title}` : '',
    session.place?.trim() ? `📍 ${session.place.trim()}` : '',
    session.goal.trim() ? `Ziel: ${session.goal.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

/** Message for a home programme: title, period, what to do, the drills and how to report back. */
export function homeProgramMessage(program: Pick<HomeProgram, 'title' | 'description' | 'from' | 'to' | 'weekly' | 'units'>, drillTitles: string[], teamName: string): string {
  const title = program.title.trim() || 'Heimprogramm'
  const drills = drillTitles.map((t) => t.trim() || 'Übung ohne Titel')
  return [
    `🏠 ${teamName.trim() ? `${teamName.trim()} – ` : ''}${title}`,
    `Zeitraum: ${shortDate(program.from)} – ${shortDate(program.to)}`,
    program.description.trim() ? `\n${program.description.trim()}` : '',
    program.units?.length ? `\nEinheiten:\n${program.units.map((u) => `${shortDay(u.date)}: ${u.title.trim() || 'Einheit'}`).join('\n')}` : '',
    drills.length ? `\nÜbungen:\n${drills.map((t, i) => `${i + 1}. ${t}`).join('\n')}` : '',
    `\n${program.units?.length ? 'Bitte nach jeder Einheit kurz Bescheid geben' : program.weekly ? 'Bitte am Ende jeder Woche kurz Bescheid geben' : 'Bitte am Ende kurz Bescheid geben'}: ✓ gemacht, ½ teilweise oder ✗ nicht geschafft.`,
  ]
    .filter(Boolean)
    .join('\n')
}

/** Training attendance of one player in the `days` before `until` (inclusive): present of recorded. */
export function recentAttendance(attendances: Attendance[], playerId: string, until: string, days = 28): { present: number; total: number } {
  const [y, m, d] = until.split('-').map(Number)
  const from = new Date(Date.UTC(y, m - 1, d - days + 1)).toISOString().slice(0, 10)
  let present = 0
  let total = 0
  for (const a of attendances) {
    if (!a.date || a.date < from || a.date > until) continue
    const status = a.statuses[playerId]
    if (!status) continue
    total++
    if (status === 'present') present++
  }
  return { present, total }
}

/**
 * Link that opens WhatsApp (app or WhatsApp Web) with the text ready to send; there you pick the
 * group yourself. No account, key or server: the text only leaves the device when you press send.
 */
export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}
