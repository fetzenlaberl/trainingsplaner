// All-time table of the tip game: every tip game counts as one season, plus earlier seasons entered
// by hand in the hall of fame. Fellow players are matched by name (case and accents ignored).

import { safeCell } from '../teams/tagExport'
import { ranking, type TipGame } from './tipGame'

export interface AllTimeRow {
  key: string
  /** Spelling of the newest season */
  name: string
  seasons: number
  titles: number
  /** Places 1–3 */
  podiums: number
  points: number
  /** Finished matches tipped (only seasons played in the app) */
  tipped: number
  exact: number
  tendencies: number
  dayWins: number
  /** Points per tipped match (only seasons played in the app), null without */
  perMatch: number | null
  /** Best place and in which season */
  best: { rank: number; season: string } | null
}

export type AllTimeSort = 'points' | 'titles' | 'perMatch' | 'seasons'

export const ALL_TIME_SORTS: { key: AllTimeSort; name: string }[] = [
  { key: 'points', name: 'Punkte' },
  { key: 'titles', name: 'Titel' },
  { key: 'perMatch', name: 'Ø je Spiel' },
  { key: 'seasons', name: 'Saisons' },
]

const fold = (s: string) =>
  s
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '')

export const seasonLabel = (g: Pick<TipGame, 'name' | 'season'>) => (g.season && !g.name.includes(g.season) ? `${g.name} ${g.season}` : g.name)

export interface AllTimeOptions {
  /** Only these tip games (default all) */
  gameIds?: string[]
  /** Only finished seasons (running ones left out) */
  onlyClosed?: boolean
  /** Count the seasons entered by hand (default true) */
  honors?: boolean
}

/** Tip games that count, oldest season first. */
export function countedGames(games: TipGame[], o: AllTimeOptions = {}): TipGame[] {
  return games.filter((g) => (!o.gameIds || o.gameIds.includes(g.id)) && (!o.onlyClosed || g.closed)).sort((a, b) => (a.season || '').localeCompare(b.season || '', 'de', { numeric: true }) || a.createdAt - b.createdAt)
}

export function allTimeTable(games: TipGame[], o: AllTimeOptions = {}, sort: AllTimeSort = 'points'): AllTimeRow[] {
  const map = new Map<string, AllTimeRow & { matchPoints: number; newest: string }>()
  const row = (name: string, season: string) => {
    const key = fold(name)
    if (!key) return null
    let r = map.get(key)
    if (!r) {
      r = { key, name, seasons: 0, titles: 0, podiums: 0, points: 0, tipped: 0, exact: 0, tendencies: 0, dayWins: 0, perMatch: null, best: null, matchPoints: 0, newest: season }
      map.set(key, r)
    }
    if (season.localeCompare(r.newest, 'de', { numeric: true }) >= 0) {
      r.newest = season
      // "gekko" typed in a hurry does not replace "Gekko"
      const lower = (x: string) => x === x.toLocaleLowerCase('de')
      if (!(lower(name) && !lower(r.name))) r.name = name
    }
    return r
  }
  const place = (r: AllTimeRow, rank: number, season: string) => {
    r.seasons++
    if (rank === 1) r.titles++
    if (rank <= 3) r.podiums++
    if (!r.best || rank < r.best.rank) r.best = { rank, season }
  }
  const counted = countedGames(games, o)
  for (const g of counted) {
    const label = g.season || seasonLabel(g)
    // Only fellow players who actually took part
    for (const x of ranking(g).filter((x) => x.tipped > 0 || x.points > 0)) {
      const r = row(x.name, label)
      if (!r) continue
      place(r, x.rank, seasonLabel(g))
      r.points += x.points
      r.tipped += x.tipped
      r.exact += x.exact
      r.tendencies += x.tendencies
      r.dayWins += x.dayWins
      r.matchPoints += x.points - x.bonus - (x.duel ?? 0)
    }
  }
  if (o.honors !== false)
    for (const g of games.filter((g) => !o.gameIds || o.gameIds.includes(g.id)))
      for (const h of g.honors ?? [])
        for (const p of h.places) {
          const r = row(p.name, h.season)
          if (!r) continue
          place(r, p.rank, seasonLabel({ name: g.name, season: h.season || 'frühere Saison' }))
          r.points += p.points
        }
  const rows: AllTimeRow[] = [...map.values()].map(({ matchPoints, newest: _newest, ...r }) => ({ ...r, perMatch: r.tipped ? Math.round((matchPoints / r.tipped) * 100) / 100 : null }))
  const by: Record<AllTimeSort, (a: AllTimeRow, b: AllTimeRow) => number> = {
    points: (a, b) => b.points - a.points,
    titles: (a, b) => b.titles - a.titles || b.podiums - a.podiums,
    perMatch: (a, b) => (b.perMatch ?? -1) - (a.perMatch ?? -1),
    seasons: (a, b) => b.seasons - a.seasons,
  }
  return rows.sort((a, b) => by[sort](a, b) || b.points - a.points || b.titles - a.titles || a.name.localeCompare(b.name, 'de'))
}

const num = (n: number | null) => (n === null ? '' : n.toLocaleString('de-AT', { maximumFractionDigits: 2 }))

export function allTimeCsv(rows: AllTimeRow[]): string {
  const line = (cells: (string | number | null)[]) => cells.map(safeCell).join(';')
  const out = [line(['Platz', 'Mitspieler', 'Saisons', 'Titel', 'Podest', 'Punkte', 'Ø Punkte je Spiel', 'Tipps', 'Volltreffer', 'Tendenzen', 'Spieltagssiege', 'Beste Platzierung'])]
  rows.forEach((r, i) => out.push(line([i + 1, r.name, r.seasons, r.titles, r.podiums, r.points, num(r.perMatch), r.tipped, r.exact, r.tendencies, r.dayWins, r.best ? `${r.best.rank}. (${r.best.season})` : ''])))
  return '﻿' + out.join('\r\n') + '\r\n'
}

/** Top of the all-time table for the group chat. */
export function allTimeMessage(rows: AllTimeRow[], seasons: number, top = 10): string {
  const medal = (i: number) => ['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`
  const lines = [`📜 Ewige Tabelle – ${seasons} Saison${seasons === 1 ? '' : 's'}`, '']
  rows.slice(0, top).forEach((r, i) => lines.push(`${medal(i)} ${r.name} – ${r.points} P.${r.titles ? ` · ${'🏆'.repeat(Math.min(r.titles, 5))}${r.titles > 5 ? ` ×${r.titles}` : ''}` : ''} (${r.seasons} Saison${r.seasons === 1 ? '' : 's'})`))
  if (rows.length > top) lines.push(`… und ${rows.length - top} weitere`)
  return lines.join('\n')
}
