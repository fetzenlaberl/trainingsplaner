import type { DrillSections } from './drillSections'
// Phase-of-Play builder: turns a few choices (part of the pitch, both formations, block height
// of the opponent, targets) into one scene with a fixed set-up and both teams in position.
// Pure function, no store access: the dialog only collects the options and opens the drill.
//
// Everything is first placed in a "canonical" frame: the team in possession plays from its own
// goal line (x = 0) towards x = 105. Parts of the pitch in the attacking half are mirrored at the
// end, so they fit the half-pitch view (whose goal is always at x = 0).

import { PITCH } from '../field/dimensions'
import { KEEPER_LABEL, TEAM_COLORS } from '../items/palette'
import { assignLineup, FORMATIONS, type Formation, type FormationSlot } from '../teams/formations'
import { isKeeper, nameForStyle, type NameStyle, type Team } from '../teams/team'
import { mark, pitchDrill, rect, YELLOW } from './extraTemplates/helpers'
import { applyBuildUp, buildUpFits, buildUpText, type BuildUpShape } from './phaseOfPlayShapes'
import {
  addZoneMarkings,
  coachingList,
  DEFAULT_RULES,
  materialText,
  pointsText,
  zoneText,
  type PhaseRule,
  type ZoneMarking,
} from './phaseOfPlayRules'
import { addBall, addGoal, addItem, builder, type Builder } from './fieldTemplates'
import type { Drill, Item, Line, Zone } from './types'

const L = PITCH.length
const W = PITCH.width

export type PhaseArea =
  | 'full'
  | 'ownHalf'
  | 'twoThirds'
  | 'ownThird'
  | 'middleThird'
  | 'finalThird'
  | 'attackHalf'
  | 'attackTwoThirds'

export const PHASE_AREAS: { value: PhaseArea; label: string; from: number; to: number }[] = [
  { value: 'twoThirds', label: 'Spielaufbau – zwei Drittel (0–70 m)', from: 0, to: 70 },
  { value: 'ownHalf', label: 'Spielaufbau – eigene Hälfte', from: 0, to: L / 2 },
  { value: 'ownThird', label: 'Eigenes Drittel', from: 0, to: 35 },
  { value: 'middleThird', label: 'Mittleres Drittel', from: 35, to: 70 },
  { value: 'attackTwoThirds', label: 'Angriff – zwei Drittel (35–105 m)', from: 35, to: L },
  { value: 'attackHalf', label: 'Angriff – gegnerische Hälfte', from: L / 2, to: L },
  { value: 'finalThird', label: 'Letztes Drittel', from: 70, to: L },
  { value: 'full', label: 'Ganzes Feld', from: 0, to: L },
]

export type BlockHeight = 'high' | 'mid' | 'low'

export const BLOCK_HEIGHTS: { value: BlockHeight; label: string }[] = [
  { value: 'high', label: 'Hoch (Pressing)' },
  { value: 'mid', label: 'Mittel' },
  { value: 'low', label: 'Tief' },
]

/** Side of the ball, seen from the team in possession (left = its left back's side). */
export type BallSide = 'left' | 'centre' | 'right'

export const BALL_SIDES: { value: BallSide; label: string }[] = [
  { value: 'left', label: 'Links' },
  { value: 'centre', label: 'Mitte' },
  { value: 'right', label: 'Rechts' },
]

/** How far the opponent's block moves towards the ball side, and how much narrower it gets. */
const SIDE_SHIFT = 11
const SIDE_SQUEEZE = 0.85

export type BallStart = 'keeper' | 'centreBack' | 'fullback' | 'six' | 'ten'

export const BALL_STARTS: { value: BallStart; label: string }[] = [
  { value: 'keeper', label: 'Torwart' },
  { value: 'centreBack', label: 'Innenverteidiger' },
  { value: 'fullback', label: 'Außenverteidiger' },
  { value: 'six', label: 'Sechser' },
  { value: 'ten', label: 'Zehner / Offensives Mittelfeld' },
]

/** Target at the far end of the area (team in possession) or at the near end (counter of the opponent). */
export type PhaseTarget = 'goal' | 'miniGoals' | 'coneGoals' | 'endZone' | 'none'

export const ATTACK_TARGETS: { value: PhaseTarget; label: string }[] = [
  { value: 'goal', label: 'Großes Tor mit Torwart' },
  { value: 'miniGoals', label: 'Minitore' },
  { value: 'coneGoals', label: 'Hütchentore' },
  { value: 'endZone', label: 'Endzone' },
  { value: 'none', label: 'Keine' },
]

export const COUNTER_TARGETS: { value: PhaseTarget; label: string }[] = [
  { value: 'goal', label: 'Großes Tor mit Torwart' },
  { value: 'miniGoals', label: 'Minitore' },
  { value: 'coneGoals', label: 'Hütchentore' },
  { value: 'none', label: 'Keine' },
]

export type PhaseLabels = 'positions' | 'numbers' | 'none'

export interface PhaseTeam {
  /** Key of a formation in FORMATIONS */
  formation: string
  color: string
  /** Players of a squad (names and numbers); missing = neutral players */
  team?: Team | null
  /** Field players without the keeper (e.g. 8 for "8 gegen 6"); missing or null = all of the formation */
  players?: number | null
}

export interface PhaseOptions {
  title?: string
  area: PhaseArea
  attack: PhaseTeam
  defence: PhaseTeam
  block: BlockHeight
  ballStart: BallStart
  target: PhaseTarget
  /** 2–4; used by mini goals and cone goals */
  targetCount: number
  counter: PhaseTarget
  counterCount: number
  labels: PhaseLabels
  nameStyle: NameStyle
  /** Neutral players (0–2) who always play with the team in possession */
  jokers?: number
  jokerPlace?: JokerPlace
  /** Where the ball is: the opponent moves over to that side; missing = centre */
  ballSide?: BallSide
  /** How the team in possession arranges itself in the build-up; missing = its formation */
  buildUp?: BuildUpShape
  /** A scene sequence instead of one scene: the phases one after another (always on the full pitch) */
  sequence?: boolean
  /** Number of phases of the sequence, 3–6 (missing = 3) */
  phases?: number
  /** Scoring and playing rules (missing = switch bonus and 8-second counter) */
  rules?: PhaseRule[]
  /** Lines drawn into the area with their rule (thirds, 5 corridors, offside lines) */
  zones?: ZoneMarking
}

/** Who has the ball in a phase: a player of the team in possession, a winger, or (after losing it) a centre back of the opponent. */
type StepBall = BallStart | 'wing'

interface BlockShape {
  backDistance: number
  depth: number
  widthFactor: number
}

/** One phase of the scene sequence: how far the team in possession has come and how deep the opponent stands. */
interface PhaseStep {
  stretch: { back: number; front: number }
  block: BlockHeight
  /** Own block shape instead of the usual one of `block` (e.g. pressing in midfield, block in the box) */
  shape?: BlockShape
  ballStart: StepBall
  /** 'defence': the opponent has won the ball, the team counter-presses (missing = team in possession) */
  possession?: 'attack' | 'defence'
  caption: string
}

export const MIN_PHASES = 3
export const MAX_PHASES = 6
export const PHASE_COUNTS = [3, 4, 5, 6]

export function clampPhases(count: number | undefined): number {
  return Math.min(MAX_PHASES, Math.max(MIN_PHASES, Math.round(count ?? MIN_PHASES)))
}

/**
 * The scenes of the sequence; the first one starts with the chosen player on the ball.
 * 3 phases: build-up, progression, final third. From 4 on the opening into the second line
 * comes in between, 5 adds the finish (cross or breakthrough), 6 the transition after losing
 * the ball (counter-pressing).
 */
export function sequenceSteps(firstBall: BallStart, count = MIN_PHASES): PhaseStep[] {
  const n = clampPhases(count)
  const buildUp = { stretch: { back: 13, front: 55 }, block: 'high' as const, ballStart: firstBall, caption: 'Spielaufbau gegen hohen Block' }
  const progression = { stretch: { back: 30, front: 78 }, block: 'mid' as const, ballStart: 'six' as const, caption: 'Vorwärtsspiel gegen mittleren Block' }
  const finalThird = { stretch: { back: 55, front: 92 }, block: 'low' as const, ballStart: 'ten' as const, caption: 'Letztes Drittel gegen tiefen Block' }
  const steps: PhaseStep[] =
    n === 3
      ? [buildUp, progression, finalThird]
      : [
          buildUp,
          {
            stretch: { back: 22, front: 66 },
            block: 'mid',
            shape: { backDistance: 40, depth: 30, widthFactor: 0.82 },
            ballStart: 'fullback',
            caption: 'Spieleröffnung in die 2. Linie gegen Mittelfeldpressing',
          },
          progression,
          finalThird,
          ...(n >= 5
            ? [
                {
                  stretch: { back: 62, front: 95 },
                  block: 'low' as const,
                  shape: { backDistance: 10, depth: 20, widthFactor: 0.6 },
                  ballStart: 'wing' as const,
                  caption: 'Abschluss: Flanke oder Durchbruch gegen den Block im Strafraum',
                },
              ]
            : []),
          ...(n >= 6
            ? [
                {
                  stretch: { back: 55, front: 92 },
                  block: 'low' as const,
                  ballStart: 'centreBack' as const,
                  possession: 'defence' as const,
                  caption: 'Umschalten nach Ballverlust: Gegenpressing',
                },
              ]
            : []),
        ]
  return steps.map((step, index) => ({ ...step, caption: `${index + 1} · ${step.caption}` }))
}

export type JokerPlace = 'centre' | 'wide'

export const JOKER_PLACES: { value: JokerPlace; label: string }[] = [
  { value: 'centre', label: 'Im Zentrum' },
  { value: 'wide', label: 'Außen an den Seitenlinien' },
]

/** Choices for the number of field players per team (null = all of the formation). */
export const PLAYER_COUNTS: (number | null)[] = [null, 10, 9, 8, 7, 6, 5, 4, 3]

export function areaInfo(area: PhaseArea): { from: number; to: number; label: string } {
  const info = PHASE_AREAS.find((a) => a.value === area) ?? PHASE_AREAS[0]
  return { from: info.from, to: info.to, label: info.label }
}

/** Sensible starting values for an area (what most coaches would set first). */
export function defaultPhaseOptions(area: PhaseArea = 'twoThirds'): PhaseOptions {
  const { from, to } = areaInfo(area)
  const attacking = from >= 35
  return {
    area,
    attack: { formation: '4-2-3-1', color: TEAM_COLORS.red },
    defence: { formation: '4-4-2', color: TEAM_COLORS.blue },
    block: from === 0 ? 'high' : to === L && from >= L / 2 ? 'low' : 'mid',
    ballStart: from === 0 ? 'keeper' : attacking && from >= L / 2 ? 'ten' : 'six',
    target: to === L ? 'goal' : 'miniGoals',
    targetCount: 3,
    counter: from === 0 ? 'goal' : 'miniGoals',
    counterCount: 2,
    labels: 'positions',
    nameStyle: 'none',
    jokers: 0,
    jokerPlace: 'centre',
    ballSide: 'centre',
    buildUp: 'none',
    sequence: false,
    rules: [...DEFAULT_RULES],
    zones: 'none',
  }
}

/** The chosen build-up structure if it suits the formation of the team in possession, else "none". */
export function effectiveBuildUp(o: PhaseOptions): BuildUpShape {
  const shape = o.buildUp ?? 'none'
  return buildUpFits(findFormation(o.attack.formation).slots, shape) ? shape : 'none'
}

export function findFormation(key: string): Formation {
  return FORMATIONS.find((f) => f.key === key) ?? FORMATIONS[0]
}

/** How far the team in possession is spread out (x of its back line and of its front line). */
function attackStretch(from: number, to: number): { back: number; front: number } {
  if (from === 0) return { back: 13, front: 55 }
  if (from >= 70) return { back: 55, front: 92 }
  if (from >= L / 2) return { back: 42, front: 88 }
  if (to === L) return { back: 30, front: 78 }
  return { back: 27, front: 70 }
}

/** Distance of the opponent's back line from its own goal line and depth of the block. */
const BLOCKS: Record<BlockHeight, BlockShape> = {
  high: { backDistance: 45, depth: 33, widthFactor: 0.9 },
  mid: { backDistance: 32, depth: 28, widthFactor: 0.75 },
  low: { backDistance: 17, depth: 24, widthFactor: 0.65 },
}

const BACK_DEPTH = 0.27
const FRONT_DEPTH = 0.95
const SIDE_ROOM = 4
const KEEPER_X = 4
/** Player size 1 = 1 m radius (half the usual template size, as the coach prefers smaller objects). */
const PLAYER_SIZE = 1
const MIN_GAP = 2.4
/** Ball at the feet: player radius + ball radius (0.55 m at size 1) + a little room, so they do not overlap. */
const BALL_GAP = PLAYER_SIZE + 0.55 + 0.08
const AREA_MARGIN = 1.5
const ENDZONE_DEPTH = 8
/** Players this far outside the area are left out; closer ones are moved onto its edge. */
const KEEP_OUTSIDE = 7

interface Placed {
  team: 'attack' | 'defence' | 'joker'
  slot: FormationSlot
  x: number
  y: number
  rotation: number
  keeper: boolean
  index: number
  /** How far the player's usual place lies outside the area (0 = inside) */
  outside: number
}

const along = (depth: number, back: number, front: number) =>
  back + ((depth - BACK_DEPTH) / (FRONT_DEPTH - BACK_DEPTH)) * (front - back)

function placeTeams(o: PhaseOptions, from: number, to: number, step?: PhaseStep): Placed[] {
  const attack = findFormation(o.attack.formation)
  const defence = findFormation(o.defence.formation)
  const block = step?.shape ?? BLOCKS[step?.block ?? o.block]
  const stretch = step?.stretch ?? attackStretch(from, to)
  // The opponent's last line stands just in front of the attackers' front line at the latest
  // (no offside position); deep in its own half even a "high" block has to drop back.
  const oppBack = Math.min(L - 8, Math.max(L - block.backDistance, stretch.front + 2))
  const oppFront = oppBack - block.depth
  const front = Math.min(stretch.front, oppBack - 2)
  const placed: Placed[] = []
  applyBuildUp(attack.slots, effectiveBuildUp(o)).forEach((slot, index) => {
    const keeper = slot.position === 'TW'
    const x = keeper ? KEEPER_X : along(slot.depth, stretch.back, front)
    placed.push({ team: 'attack', slot, x, y: SIDE_ROOM + slot.width * (W - 2 * SIDE_ROOM), rotation: 0, keeper, index, outside: 0 })
  })
  // Ball on one side: the whole block moves over and closes up (the far side stays open).
  const side = o.ballSide ?? 'centre'
  const shift = side === 'left' ? -SIDE_SHIFT : side === 'right' ? SIDE_SHIFT : 0
  const squeeze = side === 'centre' ? 1 : SIDE_SQUEEZE
  defence.slots.forEach((slot, index) => {
    const keeper = slot.position === 'TW'
    const x = keeper ? L - KEEPER_X : along(slot.depth, oppBack, oppFront)
    // The block is narrower than the pitch; seen from the attackers, its left is our right.
    const width = W / 2 + (slot.width - 0.5) * (W - 2 * SIDE_ROOM) * block.widthFactor * squeeze
    const y = keeper ? W / 2 + shift * 0.25 : Math.min(W - 1.5, Math.max(1.5, W - width + shift))
    placed.push({ team: 'defence', slot, x, y, rotation: 180, keeper, index, outside: 0 })
  })
  const lo = from + AREA_MARGIN
  const hi = to - AREA_MARGIN
  // Everybody is moved onto the area; how far he had to move decides whether he is used
  // (see reduceTeam). Keepers only stand in their own goal at a pitch end.
  return placed
    .filter((p) => !p.keeper || (p.team === 'attack' ? from === 0 : to === L))
    .map((p) => (p.keeper ? p : { ...p, outside: Math.max(0, from - p.x, p.x - to), x: Math.min(hi, Math.max(lo, p.x)) }))
}

/** Pushes players apart (and away from fixed objects) so nothing lies on top of something else. */
/** Marking lines players should not stand on: x of vertical lines, y of lines along the pitch. */
interface MarkLines {
  xs: number[]
  ys: number[]
}

/** Keeps a player's centre this far from a marking line (player radius plus a little). */
const LINE_GAP = 1.25

function spreadOut(players: Placed[], fixed: { x: number; y: number }[], from: number, to: number, lines: MarkLines = { xs: [], ys: [] }): void {
  for (let round = 0; round < 200; round++) {
    let moved = false
    for (let i = 0; i < players.length; i++) {
      for (let j = i + 1; j < players.length; j++) {
        const a = players[i]
        const b = players[j]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const d = Math.hypot(dx, dy)
        if (d >= MIN_GAP) continue
        // Mostly sideways (lines such as the back four stay lines), a little forwards/backwards.
        const push = (MIN_GAP - d) / 2 + 0.05
        let ux = dx * 0.4
        let uy = dy === 0 && dx === 0 ? (a.team === 'attack' ? 1 : -1) : dy
        const len = Math.hypot(ux, uy) || 1
        ux /= len
        uy /= len
        if (!a.keeper) {
          a.x -= ux * push
          a.y -= uy * push
        }
        if (!b.keeper) {
          b.x += ux * push
          b.y += uy * push
        }
        moved = true
      }
      const p = players[i]
      for (const f of fixed) {
        const d = Math.hypot(p.x - f.x, p.y - f.y)
        if (d >= MIN_GAP + 0.5 || p.keeper) continue
        // Always away from the goal line, into the area.
        p.x += (f.x > (from + to) / 2 ? -1 : 1) * (MIN_GAP + 0.5 - d)
        moved = true
      }
      if (!p.keeper) {
        for (const lx of lines.xs) {
          if (Math.abs(p.x - lx) < LINE_GAP) {
            p.x = lx + (p.x >= lx ? LINE_GAP : -LINE_GAP)
            moved = true
          }
        }
        for (const ly of lines.ys) {
          if (Math.abs(p.y - ly) < LINE_GAP) {
            p.y = ly + (p.y >= ly ? LINE_GAP : -LINE_GAP)
            moved = true
          }
        }
      }
      const y = Math.min(W - 1.5, Math.max(1.5, p.y))
      const x = p.keeper ? p.x : Math.min(to - 1, Math.max(from + 1, p.x))
      if (x !== p.x || y !== p.y) {
        p.x = x
        p.y = y
        moved = true
      }
    }
    if (!moved) break
  }
}

/** y positions of `count` goals along a line, spread over the width. */
export function targetSpots(count: number): number[] {
  const n = Math.min(4, Math.max(1, Math.round(count)))
  const spread: Record<number, number[]> = { 1: [W / 2], 2: [17, W - 17], 3: [14, W / 2, W - 14], 4: [10, 26, W - 26, W - 10] }
  return spread[n]
}

const lock = (b: Builder) => {
  b.items[b.items.length - 1].locked = true
}

/** Goals at line x; `facing` 0 = goal mouth towards +x. Returns the spots to keep players away from. */
function addTargets(b: Builder, kind: PhaseTarget, count: number, x: number, facing: 0 | 180, edge: boolean): { x: number; y: number }[] {
  const spots: { x: number; y: number }[] = []
  if (kind === 'goal' && !edge) {
    // Portable big goal inside the pitch (at a pitch end the field already has its goal).
    addGoal(b, 'goal', x, W / 2, facing)
    lock(b)
    spots.push({ x, y: W / 2 })
  } else if (kind === 'miniGoals') {
    for (const y of targetSpots(count)) {
      addGoal(b, 'minigoal', x, y, facing, 2.5)
      lock(b)
      spots.push({ x, y })
    }
  } else if (kind === 'coneGoals') {
    const inward = facing === 0 ? 1 : -1
    for (const y of targetSpots(count)) {
      for (const dy of [-2, 2]) {
        addItem(b, 'cone', x + inward * 0.5, y + dy, { color: '#f97316', size: b.k })
        lock(b)
        spots.push({ x: x + inward * 0.5, y: y + dy })
      }
    }
  } else if (kind === 'endZone') {
    const x0 = facing === 180 ? x - ENDZONE_DEPTH : x
    rect(b, x0, 0, x0 + ENDZONE_DEPTH, W, { fillColor: YELLOW, fillOpacity: 0.15, dashed: true, locked: true })
  }
  return spots
}

function labelFor(p: Placed, o: PhaseOptions, player: { number: string } | null): string {
  if (p.keeper) return o.labels === 'none' ? '' : KEEPER_LABEL
  if (o.labels === 'none') return ''
  if (p.team === 'joker') return o.labels === 'positions' ? 'J' : ''
  if (o.labels === 'numbers') return player?.number ?? ''
  return p.slot.position
}

function mirrorItem(item: Item): Item {
  return { ...item, x: L - item.x, y: W - item.y, rotation: (item.rotation + 180) % 360 }
}

const TARGET_TEXT: Record<PhaseTarget, (n: number) => string> = {
  goal: () => 'großes Tor mit Torwart',
  miniGoals: (n) => `${n} Minitore`,
  coneGoals: (n) => `${n} Hütchentore`,
  endZone: () => 'Endzone (Ball kontrolliert in die Zone dribbeln oder passen)',
  none: () => 'kein Ziel',
}

const BLOCK_TEXT: Record<BlockHeight, string> = { high: 'hohen', mid: 'mittleren', low: 'tiefen' }

function description(
  o: PhaseOptions,
  attack: Formation,
  defence: Formation,
  label: string,
  players: Placed[],
  /** Captions of the phases of a scene sequence (null = one scene) */
  phases: string[] | null,
  drawn: { items: Item[]; lines: Line[]; zones: Zone[] },
): { description: string; sections: DrillSections } {
  const n = (k: number) => Math.min(4, Math.max(1, Math.round(k)))
  const count = (team: Placed['team']) => players.filter((p) => p.team === team && !p.keeper).length
  const keepers = (team: Placed['team']) => (players.some((p) => p.team === team && p.keeper) ? ' + TW' : '')
  const jokers = count('joker')
  // Introduction and game form stay in the description (the dialog reads the "Spielform:" line).
  const intro = [
    phases
      ? `Phase of Play – ganzes Feld, ${phases.length} Phasen. ${attack.name} in Ballbesitz gegen ${defence.name}, dessen Block von hoch nach tief zurückfällt.`
      : `Phase of Play – ${label}. ${attack.name} in Ballbesitz gegen ${defence.name} im ${BLOCK_TEXT[o.block]} Block.`,
    `Spielform: ${count('attack')}${keepers('attack')} gegen ${count('defence')}${keepers('defence')}` +
      (jokers > 0 ? ` plus ${jokers} Joker (${o.jokerPlace === 'wide' ? 'außen an den Seitenlinien' : 'im Zentrum'}; spielen immer mit dem Team in Ballbesitz, höchstens 2 Kontakte).` : '.'),
  ]
  const organisation = [
    `Ball beginnt beim ${BALL_STARTS.find((b) => b.value === o.ballStart)?.label ?? 'Torwart'}. Ziel für das Team in Ballbesitz: ${TARGET_TEXT[o.target](n(o.targetCount))}. Ziel nach Ballgewinn: ${TARGET_TEXT[o.counter](n(o.counterCount))}.`,
    ...(zoneText(o.zones) ? [zoneText(o.zones)] : []),
    materialText(drawn.items, drawn.lines, drawn.zones),
  ]
  const procedure = [
    ...(phases
      ? [
          `Ablauf in ${phases.length} Szenen: ${phases.map((c) => c.replace(' · ', ' ')).join(', ')}. ` +
            'Die Animation zeigt, wie beide Teams mit dem Ball nach vorne schieben; der Ball wandert vom Aufbauspieler über ' +
            (phases.length >= 4 ? 'den Außenverteidiger und den Sechser zum Zehner' : 'den Sechser zum Zehner') +
            (phases.length >= 5 ? ' und weiter zum Flügel' : '') +
            '.' +
            (phases.length >= 6 ? ' In der letzten Szene erobert der Gegner den Ball: Die nächsten Spieler laufen sofort an (Gegenpressing), die anderen sichern ab.' : ''),
        ]
      : []),
    ...(buildUpText(effectiveBuildUp(o)) ? [buildUpText(effectiveBuildUp(o))] : []),
    ...(o.ballSide && o.ballSide !== 'centre'
      ? [`Ball auf der ${o.ballSide === 'left' ? 'linken' : 'rechten'} Seite: Der Gegner schiebt zur Ballseite und macht sie eng – die andere Seite ist offen. Spieler auf der ballfernen Seite bleiben breit, die Verlagerung ist das Ziel.`]
      : []),
    pointsText(o.rules),
  ]
  return {
    description: intro.join('\n'),
    sections: {
      organisation: organisation.join('\n'),
      procedure: procedure.join('\n'),
      coaching: coachingList({ block: o.block, sequence: phases !== null, phases: phases?.length, jokers }).join('\n'),
    },
  }
}

/** The Phase-of-Play scene as a ready drill (set-up fixed, players movable); with `sequence` 3–6 scenes (`phases`). */
export function phaseOfPlayDrill(o: PhaseOptions): Drill {
  const sequence = o.sequence === true
  const area: PhaseArea = sequence ? 'full' : o.area
  const { from, to, label } = areaInfo(area)
  const attack = findFormation(o.attack.formation)
  const defence = findFormation(o.defence.formation)
  const mirrored = from >= L / 2
  const half = to <= L / 2 || mirrored
  const b = builder({ length: L, width: W })

  // Outline of the area when it is smaller than the visible field.
  const fieldFrom = mirrored ? L / 2 : 0
  const fieldTo = half && !mirrored ? L / 2 : L
  if (from !== fieldFrom || to !== fieldTo) rect(b, from, 0, to, W, { locked: true })
  const zones = o.zones ?? 'none'
  if (zones !== 'thirds' && (area === 'full' || area === 'twoThirds' || area === 'attackTwoThirds')) {
    for (const x of [35, 70]) if (x > from && x < to) mark(b, [[x, 0], [x, W]])
  }
  addZoneMarkings(b, zones, from, to, o.target === 'goal', o.counter === 'goal')

  // On the halfway line of a half-pitch view the goals stand a little inside, so they stay visible.
  const targetLine = half && !mirrored && to === L / 2 ? to - 2 : to
  const counterLine = mirrored && from === L / 2 ? from + 2 : from
  const endZone = o.target === 'endZone'
  const fixed = [
    ...addTargets(b, o.target, o.targetCount, endZone ? to : targetLine, 180, to === L),
    ...addTargets(b, o.counter, o.counterCount, counterLine, 0, from === 0),
  ]
  const playTo = endZone ? to - ENDZONE_DEPTH : targetLine

  // Fixed marking lines inside the area: players do not stand on them.
  const markLines: MarkLines = {
    xs: b.lines.filter((l) => l.locked && l.points[0].x === l.points[1].x).map((l) => l.points[0].x),
    ys: b.lines.filter((l) => l.locked && l.points[0].y === l.points[1].y).map((l) => l.points[0].y),
  }
  const phases = clampPhases(o.phases)
  const steps: (PhaseStep | undefined)[] = sequence ? sequenceSteps(o.ballStart, phases) : [undefined]
  const placedFor = (step: PhaseStep | undefined) =>
    placeTeams(o, from, to, step).filter((p) => {
      if (!p.keeper) return true
      // A keeper only stands in a big goal.
      return p.team === 'attack' ? o.counter === 'goal' : o.target === 'goal'
    })
  const inReach = (list: Placed[]) => list.filter((p) => p.outside <= KEEP_OUTSIDE)
  const ballStartOf = (step: PhaseStep | undefined): StepBall => step?.ballStart ?? o.ballStart
  const possessionOf = (step: PhaseStep | undefined) => step?.possession ?? 'attack'

  // Who plays is decided once (in the middle scene of a sequence), so every scene has the same players.
  const reference = sequence ? 1 : 0
  const referencePlaced = placedFor(steps[reference])
  const referenceHolder = ballHolder(inReach(referencePlaced), ballStartOf(steps[reference]), o.ballSide)
  const key = (p: Placed) => `${p.team}:${p.index}`
  const kept = new Set(
    [
      ...reduceTeam(referencePlaced, 'attack', o.attack.players, referenceHolder),
      ...reduceTeam(referencePlaced, 'defence', o.defence.players, referenceHolder),
    ].map(key),
  )

  const scenes = steps.map((step, index) => {
    const placed = index === reference ? referencePlaced : placedFor(step)
    const own = placed.filter((p) => kept.has(key(p)))
    const holder = index === reference ? referenceHolder : ballHolder(own, ballStartOf(step), o.ballSide, possessionOf(step))
    const jokerFrom = step ? step.stretch.back : counterLine
    const jokerTo = step ? step.stretch.front : playTo
    const players = [...own, ...jokerPlayers(o.jokers ?? 0, o.jokerPlace ?? 'centre', jokerFrom, jokerTo)]
    // After losing the ball the nearest players rush to the ball (counter-pressing).
    if (holder && possessionOf(step) === 'defence') counterPress(players, holder)
    // In front of an end zone: the players start outside it.
    spreadOut(players, fixed, counterLine, playTo, markLines)
    // Distance between players comes first: a last pass without the marking lines.
    if (markLines.xs.length + markLines.ys.length > 0) spreadOut(players, fixed, counterLine, playTo)
    return { players, holder }
  })

  const lineups = {
    attack: o.attack.team ? assignLineup(o.attack.team.players, attack) : null,
    defence: o.defence.team ? assignLineup(o.defence.team.players, defence) : null,
  }
  const first = scenes[0]
  const playerStart = b.items.length
  for (const p of first.players) {
    const member = p.team === 'joker' ? null : (lineups[p.team]?.[p.index] ?? null)
    const keeper = p.keeper || (member ? isKeeper(member.position) : false)
    const color = p.team === 'joker' ? TEAM_COLORS.neutral : o[p.team].color
    addItem(b, 'player', p.x, p.y, {
      color: keeper ? TEAM_COLORS.keeper : color,
      label: labelFor(p, o, member),
      name: member ? nameForStyle(member.name, o.nameStyle) : '',
      size: PLAYER_SIZE * b.k,
      rotation: p.rotation,
    })
  }

  // Ball at the feet of the chosen player (or the deepest player of the team in possession).
  const ballIndex = b.items.length
  if (first.holder) {
    const spot = ballSpot(first.holder, first.players)
    addBall(b, spot.x, spot.y)
  }

  // Further scenes: the same items (same ids, so the animation moves them), new positions.
  const sceneItems = scenes.map((scene, index) => {
    if (index === 0) return b.items
    const items = b.items.map((item) => ({ ...item }))
    scene.players.forEach((p, i) => {
      items[playerStart + i] = { ...items[playerStart + i], x: p.x, y: p.y }
    })
    if (first.holder && scene.holder) {
      const spot = ballSpot(scene.holder, scene.players)
      items[ballIndex] = { ...items[ballIndex], x: spot.x, y: spot.y }
    }
    return items
  })

  const mirror = (items: Item[]) => (mirrored ? items.map(mirrorItem) : items)
  if (mirrored) {
    b.lines = b.lines.map((line) => ({ ...line, points: line.points.map((p) => ({ x: L - p.x, y: W - p.y })) }))
    b.zones = b.zones.map((z) => ({ ...z, x: L - z.x, y: W - z.y }))
  }
  b.items = mirror(sceneItems[0])

  const title = o.title?.trim() || `Phase of Play – ${attack.name} gegen ${defence.name}`
  const text = description(o, attack, defence, label, first.players, sequence ? steps.map((step) => step!.caption) : null, { items: b.items, lines: b.lines, zones: b.zones })
  const drill = {
    ...pitchDrill(title, half ? 'half' : 'full', b, {
      area: 'drill',
      category: 'tactics',
      players: first.players.length,
      fieldSize: sequence ? `ganzes Feld, ${phases} Phasen` : label.replace(/^.*– /, ''),
      description: text.description,
    }),
    sections: text.sections,
  }
  if (!sequence) return drill
  const base = drill.scenes[0]
  return {
    ...drill,
    scenes: sceneItems.map((items, index) => ({
      ...base,
      items: mirror(items),
      lines: base.lines.map((line) => ({ ...line, points: line.points.map((p) => ({ ...p })) })),
      zones: base.zones.map((zone) => ({ ...zone })),
      caption: steps[index]?.caption,
    })),
  }
}

/**
 * Keeps `count` field players of a team (keeper and ball holder always stay). Players far from
 * the ball (counted by lines, front to back) go first; within a line the widest ones go first,
 * so the centre stays occupied.
 */
function reduceTeam(placed: Placed[], team: 'attack' | 'defence', count: number | null | undefined, holder: Placed | null): Placed[] {
  const own = placed.filter((p) => p.team === team)
  const field = own.filter((p) => !p.keeper)
  // Without a number: the players whose place is in (or close to) the area.
  if (count == null) return own.filter((p) => p.keeper || p === holder || p.outside <= KEEP_OUTSIDE)
  const ballX = holder ? holder.x : 0
  const keep = Math.max(1, Math.round(count))
  // Players from the area first; if that is not enough, the nearest ones from outside join in.
  const ranked = [...field].sort((a, c) => {
    if (a === holder) return -1
    if (c === holder) return 1
    const farA = a.outside > KEEP_OUTSIDE
    const farC = c.outside > KEEP_OUTSIDE
    if (farA !== farC) return farA ? 1 : -1
    if (farA && farC && a.outside !== c.outside) return a.outside - c.outside
    const lineA = Math.round(Math.abs(a.x - ballX) / 5)
    const lineC = Math.round(Math.abs(c.x - ballX) / 5)
    return lineA - lineC || Math.abs(a.y - W / 2) - Math.abs(c.y - W / 2) || a.index - c.index
  })
  const kept = new Set(ranked.slice(0, keep))
  return own.filter((p) => p.keeper || kept.has(p))
}

const JOKER_SLOT: FormationSlot = { position: 'ZM', depth: 0.5, width: 0.5 }

/** Neutral players in the middle of the area: in the centre or on both touchlines. */
function jokerPlayers(count: number, place: JokerPlace, from: number, to: number): Placed[] {
  const n = Math.min(2, Math.max(0, Math.round(count)))
  const x = (from + to) / 2
  const ys = place === 'wide' ? [1.5, W - 1.5] : n === 1 ? [W / 2] : [W / 2 - 9, W / 2 + 9]
  return ys.slice(0, n).map((y, index) => ({ team: 'joker', slot: JOKER_SLOT, x, y, rotation: 0, keeper: false, index, outside: 0 }))
}

/** Free place for the ball next to its holder: in front of him, else the side with most room. */
function ballSpot(holder: Placed, players: Placed[]): { x: number; y: number } {
  const others = players.filter((p) => p !== holder)
  // Towards +x: in front of a player of the team in possession; an opponent who has just won
  // the ball shields it there from the players pressing him (they come from -x).
  const candidates = [0, 35, -35, 70, -70, 110, -110].map((deg) => {
    const rad = (deg * Math.PI) / 180
    const x = holder.x + Math.cos(rad) * BALL_GAP
    const y = Math.min(W - 0.5, Math.max(0.5, holder.y + Math.sin(rad) * BALL_GAP))
    const room = Math.min(99, ...others.map((p) => Math.hypot(p.x - x, p.y - y)))
    return { x, y, room }
  })
  return candidates.find((c) => c.room >= BALL_GAP + 0.15) ?? candidates.sort((a, c) => c.room - a.room)[0]
}

function ballHolder(players: Placed[], start: StepBall, side: BallSide = 'centre', possession: 'attack' | 'defence' = 'attack'): Placed | null {
  if (possession === 'defence') return opponentHolder(players, side)
  const own = players.filter((p) => p.team === 'attack')
  if (own.length === 0) return null
  if (start === 'wing') return wingHolder(own, side)
  const wanted: Record<BallStart, (p: Placed) => boolean> = {
    keeper: (p) => p.keeper,
    centreBack: (p) => p.slot.position === 'IV',
    fullback: (p) => p.slot.position === 'LV' || p.slot.position === 'RV',
    six: (p) => p.slot.position === 'ZDM',
    ten: (p) => p.slot.position === 'ZOM',
  }
  const fallback: Record<BallStart, (p: Placed) => boolean> = {
    keeper: (p) => p.slot.position === 'IV',
    centreBack: (p) => p.slot.position === 'LV' || p.slot.position === 'RV',
    fullback: (p) => p.slot.position === 'LM' || p.slot.position === 'RM',
    six: (p) => p.slot.position === 'ZM',
    ten: (p) => p.slot.position === 'ZM' || p.slot.position === 'ST',
  }
  // On a ball side: the candidate nearest to that touchline.
  const sideY = side === 'left' ? 0 : side === 'right' ? W : W / 2
  const nearest = (list: Placed[]) => [...list].sort((a, b) => Math.abs(a.y - sideY) - Math.abs(b.y - sideY) || a.index - b.index)[0]
  // Without a real number ten: the most advanced central midfielder, then the striker.
  const advanced = (list: Placed[]) => [...list].sort((a, b) => b.x - a.x || Math.abs(a.y - sideY) - Math.abs(b.y - sideY))[0]
  const pick =
    nearest(own.filter(wanted[start])) ??
    (start === 'ten'
      ? advanced(own.filter((p) => p.slot.position === 'ZM')) ?? nearest(own.filter((p) => p.slot.position === 'ST'))
      : nearest(own.filter(fallback[start])))
  if (pick) return pick
  // Nobody fits: a forward ball start goes to the most advanced field player, otherwise to the deepest player.
  const field = own.filter((p) => !p.keeper)
  if (start === 'ten' && field.length > 0) return [...field].sort((a, b) => b.x - a.x)[0]
  return [...own].sort((a, b) => a.x - b.x)[0]
}

/** The winger on the ball side (centre: the left one), else the most advanced wide player, else the most advanced player. */
function wingHolder(own: Placed[], side: BallSide): Placed | null {
  const field = own.filter((p) => !p.keeper)
  if (field.length === 0) return own[0] ?? null
  const sideY = side === 'right' ? W : 0
  const wide = field.filter((p) => ['LA', 'RA', 'LM', 'RM'].includes(p.slot.position))
  const byWing = (list: Placed[]) => [...list].sort((a, b) => Math.abs(a.y - sideY) - Math.abs(b.y - sideY) || b.x - a.x || a.index - b.index)[0]
  const winger = byWing(wide.filter((p) => p.slot.position === 'LA' || p.slot.position === 'RA')) ?? byWing(wide)
  if (winger) return winger
  // No winger: the full back on that side, else the field player nearest to the touchline in the front half.
  return byWing(field.filter((p) => p.slot.position === 'LV' || p.slot.position === 'RV')) ?? byWing(field.filter((p) => p.x >= L / 2)) ?? byWing(field)
}

/** After losing the ball: a centre back of the opponent on the ball side has it, else its deepest field player. */
function opponentHolder(players: Placed[], side: BallSide): Placed | null {
  const field = players.filter((p) => p.team === 'defence' && !p.keeper)
  if (field.length === 0) return null
  const sideY = side === 'left' ? 0 : side === 'right' ? W : W / 2
  const backs = field.filter((p) => p.slot.position === 'IV')
  const list = backs.length > 0 ? backs : [[...field].sort((a, b) => b.x - a.x)[0]]
  return [...list].sort((a, b) => Math.abs(a.y - sideY) - Math.abs(b.y - sideY) || a.index - b.index)[0]
}

/** Players rushing to the ball after losing it, and how close they get (metres). */
const PRESS_RADII = [3.2, 4.6, 4.6]
const PRESS_ANGLES = [180, 135, 225]

/**
 * Counter-pressing: the three nearest field players of the team that lost the ball move close
 * to the new ball holder, from in front and from both sides (the rest stays as cover).
 */
function counterPress(players: Placed[], holder: Placed): void {
  const pressers = players
    .filter((p) => (p.team === 'attack' || p.team === 'joker') && !p.keeper)
    .sort((a, b) => Math.hypot(a.x - holder.x, a.y - holder.y) - Math.hypot(b.x - holder.x, b.y - holder.y))
    .slice(0, PRESS_RADII.length)
  pressers.forEach((p, i) => {
    const rad = (PRESS_ANGLES[i] * Math.PI) / 180
    p.x = Math.min(L - 1.5, Math.max(1.5, holder.x + Math.cos(rad) * PRESS_RADII[i]))
    p.y = Math.min(W - 1.5, Math.max(1.5, holder.y + Math.sin(rad) * PRESS_RADII[i]))
  })
}
