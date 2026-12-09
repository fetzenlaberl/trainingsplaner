// Rules, zone markings, material list and coaching points for the Phase-of-Play builder.
// Everything here only adds text to the description – except the zone markings, which are drawn
// as fixed dashed lines.

import { PITCH } from '../field/dimensions'
import { TEAM_COLORS } from '../items/palette'
import { mark } from './extraTemplates/helpers'
import type { Builder } from './fieldTemplates'
import type { Item, Line, Zone } from './types'

const W = PITCH.width

export type PhaseRule = 'switchBonus' | 'lineBreak' | 'dribbleOut' | 'allZones' | 'counterSeconds' | 'counterPasses' | 'twoTouch' | 'keeperRestart'

export const PHASE_RULES: { value: PhaseRule; label: string; text: string }[] = [
  { value: 'switchBonus', label: 'Verlagerung zählt doppelt', text: '2 Punkte, wenn der Angriff über eine Verlagerung kam' },
  { value: 'lineBreak', label: 'Linienbrechender Pass', text: '1 Zusatzpunkt für einen Pass durch eine gegnerische Linie, der angenommen wird' },
  { value: 'dribbleOut', label: 'Herausdribbeln', text: '2 Punkte, wenn ein Verteidiger mit Ball über die Mittellinie bzw. Zonenlinie andribbelt und der Angriff zum Abschluss führt' },
  { value: 'allZones', label: 'Durch alle Zonen', text: 'Ein Treffer zählt nur, wenn der Ball vorher jede Zone durchlaufen hat' },
  { value: 'counterSeconds', label: 'Konter in 8 Sekunden', text: 'Nach Ballgewinn 8 Sekunden Zeit für den Konter' },
  { value: 'counterPasses', label: 'Konter mit höchstens 6 Pässen', text: 'Der Konter muss mit höchstens 6 Pässen abgeschlossen werden' },
  { value: 'twoTouch', label: 'Höchstens 2 Kontakte', text: 'Höchstens 2 Kontakte für das Team in Ballbesitz' },
  { value: 'keeperRestart', label: 'Neustart beim Torwart', text: 'Jede Aktion beginnt neu beim Torwart bzw. beim Aufbauspieler' },
]

/** What the builder used before rules could be chosen; keeps old descriptions the same. */
export const DEFAULT_RULES: PhaseRule[] = ['switchBonus', 'counterSeconds']

export type ZoneMarking = 'none' | 'thirds' | 'lanes' | 'offside'

export const ZONE_MARKINGS: { value: ZoneMarking; label: string; text: string }[] = [
  { value: 'none', label: 'Keine', text: '' },
  { value: 'thirds', label: 'Drittel', text: 'Zonen: Linien an den Dritteln; in jeder Zone darf der Gegner höchstens einen Spieler mehr haben als das Team in Ballbesitz.' },
  { value: 'lanes', label: '5 Korridore', text: 'Zonen: 5 Korridore (Flügel, Halbräume, Zentrum); höchstens 2 Spieler des Teams in Ballbesitz pro Korridor, nie zwei hintereinander im selben Korridor.' },
  { value: 'offside', label: 'Abseitslinie', text: 'Zonen: Abseitslinie 20 m vor jedem großen Tor – Abseits gibt es nur zwischen dieser Linie und dem Tor.' },
]

/** y of the four corridor lines (edges of penalty box and goal area). */
export const LANE_LINES = [(W - 40.32) / 2, (W - 18.32) / 2, (W + 18.32) / 2, (W + 40.32) / 2]
const OFFSIDE_DISTANCE = 20

/**
 * Draws the zone markings into the area [from, to] (canonical frame: the team in possession
 * attacks towards x = to). `goalAtTo` / `goalAtFrom`: where a big goal stands (offside lines).
 */
export function addZoneMarkings(b: Builder, kind: ZoneMarking, from: number, to: number, goalAtTo: boolean, goalAtFrom: boolean): void {
  if (kind === 'thirds') {
    for (const x of [35, 70]) if (x > from + 1 && x < to - 1) mark(b, [[x, 0], [x, W]])
    if (to - from < 50) {
      // A small area gets its own thirds.
      for (const x of [from + (to - from) / 3, from + (2 * (to - from)) / 3]) mark(b, [[x, 0], [x, W]])
    }
  } else if (kind === 'lanes') {
    for (const y of LANE_LINES) mark(b, [[from, y], [to, y]])
  } else if (kind === 'offside') {
    // Both lines only where the area is long enough for two separate offside zones.
    const both = to - from >= 2 * OFFSIDE_DISTANCE + 10
    if (goalAtTo && to - OFFSIDE_DISTANCE > from + 5) mark(b, [[to - OFFSIDE_DISTANCE, 0], [to - OFFSIDE_DISTANCE, W]])
    if (goalAtFrom && (both || !goalAtTo) && from + OFFSIDE_DISTANCE < to - 5) mark(b, [[from + OFFSIDE_DISTANCE, 0], [from + OFFSIDE_DISTANCE, W]])
  }
}

export function pointsText(rules: PhaseRule[] | undefined): string {
  const chosen = PHASE_RULES.filter((r) => (rules ?? DEFAULT_RULES).includes(r.value))
  return ['Punkte: 1 Punkt pro Treffer', ...chosen.map((r) => r.text)].join('. ') + '.'
}

export function zoneText(kind: ZoneMarking | undefined): string {
  return ZONE_MARKINGS.find((z) => z.value === kind)?.text ?? ''
}

export interface CoachingSituation {
  block: 'high' | 'mid' | 'low'
  sequence: boolean
  /** Number of phases of the sequence (missing = 3) */
  phases?: number
  jokers: number
}

const BLOCK_COACHING: Record<'high' | 'mid' | 'low', string> = {
  high: 'gegen hohen Block: Torwart als zusätzliche Anspielstation, der Ballführende braucht immer zwei Optionen, Innenverteidiger breit, Ball schnell über die erste Pressinglinie; Mut zum langen Ball, wenn alles zugestellt ist',
  mid: 'gegen mittleren Block: zwischen den Linien anbieten, Dreiecke bilden, nach dem Aufdrehen Tempo aufnehmen, Verlagerung bevor der Gegner nachschiebt',
  low: 'gegen tiefen Block: Geduld und schneller Ballumlauf, Breite bis an die Seitenlinie, Läufe hinter die Kette, Flanken mit besetztem Rückraum, Restverteidigung gegen den Konter',
}

/** Coaching points that fit the situation, one per entry, each starting with a capital letter. */
export function coachingList(s: CoachingSituation): string[] {
  return coachingParts(s).map((part) => part.charAt(0).toUpperCase() + part.slice(1))
}

/** Coaching points that fit the situation (block height, scene sequence, jokers), as one sentence. */
export function coachingText(s: CoachingSituation): string {
  return `Coaching-Punkte – ${coachingParts(s).join('; ')}.`
}

function coachingParts(s: CoachingSituation): string[] {
  const blocks = s.sequence ? (['high', 'mid', 'low'] as const) : [s.block]
  const parts = blocks.map((b) => BLOCK_COACHING[b])
  const phases = s.sequence ? (s.phases ?? 3) : 0
  if (phases >= 4) parts.push('Spieleröffnung: Außenverteidiger breit und hoch, zwischen den Linien aufdrehen, sobald das Mittelfeldpressing anläuft')
  if (phases >= 5) parts.push('Abschluss: Strafraum mit drei Spielern besetzen (erster Pfosten, zweiter Pfosten, Elfmeterpunkt), Rückraum sichern, flach und scharf vor das Tor')
  if (phases >= 6) parts.push('Umschalten nach Ballverlust: sofort anlaufen (5 Sekunden), Passwege zumachen, der Rest sichert ab; geht der Ball durch, schnell hinter den Ball')
  if (s.jokers > 0) parts.push('Joker aktiv einbinden, um im Zentrum Überzahl zu schaffen')
  return parts
}

/** Colour names for the bib list. */
function colourName(color: string): string {
  const names: Record<string, string> = {
    [TEAM_COLORS.red]: 'rot',
    [TEAM_COLORS.blue]: 'blau',
    [TEAM_COLORS.neutral]: 'grau',
    [TEAM_COLORS.keeper]: 'gelb (Torwart)',
  }
  return names[color] ?? color
}

/** Material for the set-up, counted from what was drawn. */
export function materialText(items: Item[], lines: Line[], zones: Zone[]): string {
  const count = (type: Item['type']) => items.filter((i) => i.type === type).length
  const parts: string[] = []
  const goals = count('goal')
  const miniGoals = count('minigoal')
  const cones = count('cone')
  if (goals > 0) parts.push(goals === 1 ? '1 mobiles Großtor' : `${goals} mobile Großtore`)
  if (miniGoals > 0) parts.push(`${miniGoals} Minitore`)
  // Marker cones: 4 per outlined area or end zone, 2 per marking line, plus the cone goals.
  const markers = zones.length * 4 + lines.filter((l) => l.locked).length * 2
  if (cones + markers > 0) parts.push(`${cones + markers} Hütchen${cones > 0 ? ` (davon ${cones} für Hütchentore)` : ''}`)
  const bibs = new Map<string, number>()
  for (const p of items.filter((i) => i.type === 'player')) bibs.set(p.color, (bibs.get(p.color) ?? 0) + 1)
  const bibText = [...bibs.entries()].map(([color, n]) => `${n} × ${colourName(color)}`).join(', ')
  if (bibText) parts.push(`Leibchen ${bibText}`)
  parts.push('10 Bälle (beim Torwart bzw. Aufbauspieler)')
  return `Material: ${parts.join(', ')}.`
}
