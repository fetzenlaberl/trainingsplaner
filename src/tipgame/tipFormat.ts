import { dayPoints, dayWinners, ranking, type Score, type TipDay, type TipGame } from './tipGame'

/** Colour of a tip's points: exact = green, right tendency = light green, wrong = grey. */
export function pointsClass(points: number | null, exact: boolean, tendency: boolean): string {
  if (points === null) return 'text-slate-500'
  if (exact) return 'bg-emerald-600 text-white'
  if (tendency) return 'bg-emerald-900/70 text-emerald-100'
  return 'bg-slate-800 text-slate-400'
}

export const scoreText = (s: Score | null | undefined) => (s ? `${s.home}:${s.away}` : '–')

/** Fellow players without a tip for every match of the day. */
export function missingTippers(game: TipGame, day: TipDay): string[] {
  return game.players.filter((p) => day.matches.some((m) => !game.tips[m.id]?.[p.id])).map((p) => p.name)
}

/** Reminder for the group: who still has to tip, until when. */
export function reminderMessage(game: TipGame, day: TipDay, deadlineText: string, url: string): string {
  const missing = missingTippers(game, day)
  return [
    `⏰ ${game.name} – ${day.name}`,
    deadlineText ? `Tipps bis ${deadlineText}!` : 'Bitte noch tippen!',
    missing.length ? `Noch offen: ${missing.join(', ')}` : 'Alle haben getippt – danke!',
    '',
    `Tippschein: ${url}`,
  ].join('\n')
}

/** Ranking for the group: results of the day (when given), points of the day and the table. */
export function rankingMessage(game: TipGame, day: TipDay | undefined): string {
  const team = (id: string) => game.teams.find((t) => t.id === id)?.name ?? '?'
  const lines = [`🎯 ${game.name}${game.season ? ` ${game.season}` : ''}`]
  if (day && day.matches.some((m) => m.result)) {
    lines.push('', `${day.name}:`)
    for (const m of day.matches) lines.push(`${team(m.home)} – ${team(m.away)} ${scoreText(m.result)}`)
    const points = dayPoints(game, day)
    const winners = dayWinners(game, day)
    if (winners.length) lines.push(`🏅 Spieltagssieg: ${winners.map((id) => `${game.players.find((p) => p.id === id)?.name} (${points[id]})`).join(', ')}`)
  }
  lines.push('', 'Rangliste:')
  for (const r of ranking(game)) lines.push(`${r.rank}. ${r.name} – ${r.points} P.${r.exact ? ` (${r.exact}× genau)` : ''}`)
  return lines.join('\n')
}
