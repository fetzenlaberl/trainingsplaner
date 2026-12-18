// Experts across all tip games: every tip game with an expert counts as one season of that expert.
// Experts with the same name (case and accents ignored) are one row, e.g. the same TV pundit in two
// tip games. Only finished matches count; the duel record is the expert's view (won = a player had
// fewer points on a finished match day).

import { safeCell } from '../teams/tagExport'
import { seasonLabel } from './tipAllTime'
import { dayDuel, expertDayPoints, expertNameOf } from './tipExpert'
import { tipPoints, type TipGame } from './tipGame'

export interface ExpertRow {
  key: string
  /** Spelling of the newest tip game */
  name: string
  /** Tip games (seasons) with this expert */
  seasons: string[]
  points: number
  /** Finished matches the expert tipped */
  tipped: number
  exact: number
  tendencies: number
  /** Points per tipped match, null without */
  perMatch: number | null
  /** Duels on finished match days, from the expert's side */
  won: number
  draw: number
  lost: number
  /** Finished match days on which nobody had more points than the expert */
  daysTop: number
  /** Finished match days the expert played */
  days: number
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '')

/**
 * All experts, best points per match first (then more points). Every match day counts for the expert
 * of that day (`expertNameOf`): a different pundit each week are different rows, the calculator of
 * a week is "Experte_ddmmyy". With one tip game this is the ranking of that season.
 */
export function expertTable(games: TipGame[]): ExpertRow[] {
  const map = new Map<string, ExpertRow>()
  const sorted = [...games].sort((a, b) => (a.season || '').localeCompare(b.season || '', 'de', { numeric: true }) || a.createdAt - b.createdAt)
  for (const g of sorted) {
    const e = g.expert
    if (!e) continue
    for (const day of g.days) {
      if (!day.matches.some((m) => e.tips[m.id])) continue
      const name = expertNameOf(g, day)
      const key = fold(name) || 'experte'
      let r = map.get(key)
      if (!r) {
        r = { key, name, seasons: [], points: 0, tipped: 0, exact: 0, tendencies: 0, perMatch: null, won: 0, draw: 0, lost: 0, daysTop: 0, days: 0 }
        map.set(key, r)
      }
      r.name = name
      const label = seasonLabel(g)
      if (!r.seasons.includes(label)) r.seasons.push(label)
      for (const m of day.matches) {
        const tip = e.tips[m.id]
        if (!tip || !m.result) continue
        const p = tipPoints(g.rules, tip, m.result)
        r.tipped++
        r.points += p.points
        if (p.tendency) r.tendencies++
        if (p.exact) r.exact++
      }
      const duel = dayDuel(g, day)
      if (!duel?.finished) continue
      r.days++
      const players = Object.values(duel.players)
      for (const pl of players) r[pl.outcome === 'won' ? 'lost' : pl.outcome === 'lost' ? 'won' : 'draw']++
      if (players.length && players.every((pl) => pl.points <= expertDayPoints(g, day))) r.daysTop++
    }
  }
  const rows = [...map.values()]
  for (const r of rows) r.perMatch = r.tipped ? Math.round((r.points / r.tipped) * 100) / 100 : null
  return rows.sort((a, b) => (b.perMatch ?? -1) - (a.perMatch ?? -1) || b.points - a.points || a.name.localeCompare(b.name, 'de'))
}

/** Share of duels the expert won (draws count half), in percent; null without duels. */
export function duelQuote(r: Pick<ExpertRow, 'won' | 'draw' | 'lost'>): number | null {
  const n = r.won + r.draw + r.lost
  return n ? Math.round(((r.won + r.draw / 2) / n) * 100) : null
}

const num = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))

export function expertCsv(rows: ExpertRow[]): string {
  const head = ['Platz', 'Experte', 'Saisons', 'Punkte', 'Getippt', 'Ø je Spiel', 'Volltreffer', 'Tendenz', 'Duelle gewonnen', 'Unentschieden', 'Duelle verloren', 'Duelle %', 'Spieltage vorne']
  const lines = rows.map((r, i) =>
    [i + 1, r.name, r.seasons.join(', '), r.points, r.tipped, num(r.perMatch), r.exact, r.tendencies, r.won, r.draw, r.lost, num(duelQuote(r)), `${r.daysTop}/${r.days}`].map((v) => safeCell(String(v))).join(';'),
  )
  return '﻿' + [head.join(';'), ...lines].join('\r\n') + '\r\n'
}

export function expertMessage(rows: ExpertRow[], title = 'Experten-Tabelle (alle Tippspiele)'): string {
  const out = [`🎓 ${title}`, '']
  rows.forEach((r, i) => {
    const q = duelQuote(r)
    out.push(`${i + 1}. ${r.name}: ${r.points} Pkt., Ø ${num(r.perMatch) || '–'} je Spiel${q !== null ? `, Duelle ${r.won}-${r.draw}-${r.lost} (${q} %)` : ''}`)
  })
  return out.join('\n')
}
