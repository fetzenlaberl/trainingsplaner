// Import of a Touchline event CSV (touchline_ereignisse.csv, the earlier prototype) into a match
// report: own players by shirt number, opponent tags without players, field percent to metres.
// Nothing is guessed: unknown actions are skipped, places only where the file has coordinates.

import type { Match } from './match'
import { MAX_TAG_NOTE, MAX_TAGS, PITCH_LENGTH, PITCH_WIDTH, type MatchTag, type TagHalf, type TagSide } from './matchTagData'
import { matchLength } from './matchStats'
import { tagAction, type TagActionId } from './tagActions'
import { decodeCsv, parseCsvRows } from './teamCsv'

export type TouchlineSide = 'home' | 'away'

export interface TouchlineRow {
  minute: string
  period: string
  team: string
  number: string
  type: string
  result: string
  shotArea: string
  zone: string
  fieldX: string
  fieldY: string
  note: string
}

export { decodeCsv }

const norm = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, ' ')

/** Reads the CSV (semicolon or comma, with or without BOM); needs the columns minute, team, type and result. */
export function parseTouchlineCsv(text: string): { rows: TouchlineRow[] } | { error: string } {
  const clean = text.replace(/^﻿/, '')
  const first = clean.split(/\r?\n/, 1)[0] ?? ''
  const separator = (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows = parseCsvRows(clean, separator).filter((r) => r.some((c) => c.trim()))
  if (rows.length < 2) return { error: 'Die Datei enthält keine Ereignisse.' }
  const head = rows[0].map((h) => norm(h))
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h))
  const idx = {
    minute: col('minute', 'minuten', 'spielminute'),
    period: col('period', 'halbzeit'),
    team: col('team', 'mannschaft', 'seite'),
    number: col('number', 'nummer', 'nr'),
    type: col('type', 'aktion', 'typ'),
    result: col('result', 'ergebnis'),
    shotArea: col('shot_area', 'abschlussort'),
    zone: col('zone', 'angriffszone'),
    fieldX: col('field_x'),
    fieldY: col('field_y'),
    note: col('note', 'notiz'),
  }
  const missing = (['minute', 'team', 'type', 'result'] as const).filter((k) => idx[k] < 0)
  if (missing.length) return { error: `Keine Touchline-Ereignisdatei: Spalten fehlen (${missing.join(', ')}).` }
  const get = (r: string[], i: number) => (i >= 0 ? (r[i] ?? '').trim() : '')
  return {
    rows: rows.slice(1).map((r) => ({
      minute: get(r, idx.minute),
      period: get(r, idx.period),
      team: get(r, idx.team),
      number: get(r, idx.number),
      type: get(r, idx.type),
      result: get(r, idx.result),
      shotArea: get(r, idx.shotArea),
      zone: get(r, idx.zone),
      fieldX: get(r, idx.fieldX),
      fieldY: get(r, idx.fieldY),
      note: get(r, idx.note),
    })),
  }
}

const PLUS_MINUS: Record<string, string> = { positiv: 'plus', negativ: 'minus', plus: 'plus', minus: 'minus', gelungen: 'plus', misslungen: 'minus' }

/** Touchline type → action, and result → result id (null = not known). */
const MAPPING: Record<string, { action: TagActionId; results: Record<string, string> | 'done' }> = {
  pass: { action: 'pass', results: PLUS_MINUS },
  zweikampf: { action: 'duel', results: PLUS_MINUS },
  torschuss: { action: 'shot', results: { 'auf tor': 'onTarget', 'neben tor': 'wide', geblockt: 'blocked', tor: 'goal', daneben: 'wide', 'aufs tor': 'onTarget' } },
  schuss: { action: 'shot', results: { 'auf tor': 'onTarget', 'neben tor': 'wide', geblockt: 'blocked', tor: 'goal', daneben: 'wide', 'aufs tor': 'onTarget' } },
  ballgewinn: { action: 'recovery', results: 'done' },
  ballverlust: { action: 'loss', results: 'done' },
  flanke: { action: 'cross', results: PLUS_MINUS },
  angriff: { action: 'attack', results: { kombination: 'combination', abschlag: 'longBall', 'langer ball': 'longBall', konter: 'counter' } },
  spielverlagerung: { action: 'switch', results: 'done' },
  pressing: { action: 'press', results: { erfolgreich: 'won', ueberspielt: 'beaten' } },
}

const SIDES: Record<string, TouchlineSide> = { home: 'home', heim: 'home', away: 'away', gast: 'away' }
const ZONE_NOTES: Record<string, string> = { links: 'über links', zentrum: 'durch die Mitte', mitte: 'durch die Mitte', rechts: 'über rechts' }
const AREA_NOTES: Record<string, string> = { box: 'Strafraum', strafraum: 'Strafraum', ausserhalb: 'außerhalb' }

const percent = (v: string): number | null => {
  if (!v) return null
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null
}

export interface TouchlinePreview {
  tags: MatchTag[]
  /** Imported tags per action label */
  counts: { label: string; count: number }[]
  own: number
  opponent: number
  placed: number
  /** Own player actions whose shirt number is not in the line-up (imported as "Wir") */
  unknownNumbers: string[]
  /** Skipped rows with the reason */
  skipped: { reason: string; count: number }[]
}

/** Turns the rows into tags for the match; `ourSide` = which team of the file is the own team. */
export function touchlinePreview(rows: TouchlineRow[], match: Pick<Match, 'players' | 'durationMin' | 'tags'>, ourSide: TouchlineSide, now: number): TouchlinePreview {
  const tags: MatchTag[] = []
  const skipped = new Map<string, number>()
  const skip = (reason: string) => skipped.set(reason, (skipped.get(reason) ?? 0) + 1)
  const unknownNumbers = new Set<string>()
  const room = MAX_TAGS - (match.tags?.length ?? 0)
  const half = matchLength(match) / 2
  let n = 0

  for (const r of rows) {
    const map = MAPPING[norm(r.type)]
    if (!map) {
      skip(`unbekannte Aktion „${r.type || '–'}“`)
      continue
    }
    const action = tagAction(map.action)!
    const result = map.results === 'done' ? 'done' : map.results[norm(r.result)]
    if (!result) {
      skip(`unbekanntes Ergebnis „${r.result || '–'}“ bei ${action.label}`)
      continue
    }
    const team = SIDES[norm(r.team)]
    if (!team) {
      skip('Mannschaft fehlt (home/away)')
      continue
    }
    if (tags.length >= room) {
      skip('zu viele Aktionen im Spiel')
      continue
    }
    const side: TagSide = team === ourSide ? 'own' : 'opponent'
    let playerId: string | null = null
    if (side === 'own' && !action.teamOnly && r.number) {
      const p = match.players.find((x) => Number.parseInt(x.number, 10) === Number.parseInt(r.number, 10) && x.number.trim() !== '')
      if (p) playerId = p.playerId
      else unknownNumbers.add(r.number)
    }
    const minuteNumber = Number.parseInt(r.minute, 10)
    const minute = Number.isFinite(minuteNumber) && minuteNumber >= 0 ? String(minuteNumber) : ''
    const period = norm(r.period)
    const tagHalf: TagHalf = period === '1' ? 1 : period === '2' ? 2 : period === 'et' ? 3 : minute && minuteNumber > half ? 2 : 1

    const fx = percent(r.fieldX)
    const fy = percent(r.fieldY)
    let place: { x: number; y: number } | null = null
    if (fx !== null && fy !== null) {
      // Touchline draws both teams attacking to the right; stored is "own team attacks to the right".
      const x = (fx / 100) * PITCH_LENGTH
      const y = (fy / 100) * PITCH_WIDTH
      const round = (v: number) => Math.round(v * 10) / 10
      place = side === 'own' ? { x: round(x), y: round(y) } : { x: round(PITCH_LENGTH - x), y: round(PITCH_WIDTH - y) }
    }
    const extra = place
      ? []
      : [action.id === 'shot' ? AREA_NOTES[norm(r.shotArea)] : undefined, action.id === 'attack' ? ZONE_NOTES[norm(r.zone)] : undefined].filter(Boolean)
    const note = [r.note.trim(), ...extra].filter(Boolean).join(' · ').slice(0, MAX_TAG_NOTE)

    tags.push({
      id: `tag-tl-${now.toString(36)}-${n}`,
      side,
      playerId,
      action: action.id,
      result,
      half: tagHalf,
      minute,
      ...(place ?? {}),
      ...(note ? { note } : {}),
      createdAt: now + n,
    })
    n++
  }

  const counts = new Map<string, number>()
  for (const t of tags) {
    const label = tagAction(t.action)!.label
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return {
    tags,
    counts: [...counts].map(([label, count]) => ({ label, count })),
    own: tags.filter((t) => t.side === 'own').length,
    opponent: tags.filter((t) => t.side === 'opponent').length,
    placed: tags.filter((t) => t.x !== undefined).length,
    unknownNumbers: [...unknownNumbers].sort((a, b) => Number(a) - Number(b)),
    skipped: [...skipped].map(([reason, count]) => ({ reason, count })),
  }
}

/** Adds the imported tags to the match (mode "eigenes Spiel" if none was chosen yet). */
export function applyTouchline(match: Pick<Match, 'tags' | 'tagMode'>, tags: MatchTag[]): Partial<Match> {
  return { tags: [...(match.tags ?? []), ...tags], ...(match.tagMode ? {} : { tagMode: 'team' as const }) }
}
