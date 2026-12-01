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
import { addBall, addGoal, addItem, builder, type Builder } from './fieldTemplates'
import type { Drill, Item } from './types'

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
}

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
  }
}

export function findFormation(key: string): Formation {
  return FORMATIONS.find((f) => f.key === key) ?? FORMATIONS[0]
}

/** How far the team in possession is spread out (x of its back line and of its front line). */
function attackStretch(from: number, to: number): { back: number; front: number } {
  if (from === 0) return { back: 13, front: 55 }
  if (from >= L / 2) return { back: 42, front: 88 }
  if (to === L) return { back: 30, front: 78 }
  return { back: 27, front: 70 }
}

/** Distance of the opponent's back line from its own goal line and depth of the block. */
const BLOCKS: Record<BlockHeight, { backDistance: number; depth: number; widthFactor: number }> = {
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
const AREA_MARGIN = 1.5
const ENDZONE_DEPTH = 8
/** Players this far outside the area are left out; closer ones are moved onto its edge. */
const KEEP_OUTSIDE = 7

interface Placed {
  team: 'attack' | 'defence'
  slot: FormationSlot
  x: number
  y: number
  rotation: number
  keeper: boolean
  index: number
}

const along = (depth: number, back: number, front: number) =>
  back + ((depth - BACK_DEPTH) / (FRONT_DEPTH - BACK_DEPTH)) * (front - back)

function placeTeams(o: PhaseOptions, from: number, to: number): Placed[] {
  const attack = findFormation(o.attack.formation)
  const defence = findFormation(o.defence.formation)
  const block = BLOCKS[o.block]
  const stretch = attackStretch(from, to)
  // The opponent's last line stands just in front of the attackers' front line at the latest
  // (no offside position); deep in its own half even a "high" block has to drop back.
  const oppBack = Math.min(L - 8, Math.max(L - block.backDistance, stretch.front + 2))
  const oppFront = oppBack - block.depth
  const front = Math.min(stretch.front, oppBack - 2)
  const placed: Placed[] = []
  attack.slots.forEach((slot, index) => {
    const keeper = slot.position === 'TW'
    const x = keeper ? KEEPER_X : along(slot.depth, stretch.back, front)
    placed.push({ team: 'attack', slot, x, y: SIDE_ROOM + slot.width * (W - 2 * SIDE_ROOM), rotation: 0, keeper, index })
  })
  defence.slots.forEach((slot, index) => {
    const keeper = slot.position === 'TW'
    const x = keeper ? L - KEEPER_X : along(slot.depth, oppBack, oppFront)
    // The block is narrower than the pitch; seen from the attackers, its left is our right.
    const width = W / 2 + (slot.width - 0.5) * (W - 2 * SIDE_ROOM) * block.widthFactor
    placed.push({ team: 'defence', slot, x, y: W - width, rotation: 180, keeper, index })
  })
  const lo = from + AREA_MARGIN
  const hi = to - AREA_MARGIN
  return placed
    .filter((p) => (p.keeper ? (p.team === 'attack' ? from === 0 : to === L) : p.x >= from - KEEP_OUTSIDE && p.x <= to + KEEP_OUTSIDE))
    .map((p) => (p.keeper ? p : { ...p, x: Math.min(hi, Math.max(lo, p.x)) }))
}

/** Pushes players apart (and away from fixed objects) so nothing lies on top of something else. */
function spreadOut(players: Placed[], fixed: { x: number; y: number }[], from: number, to: number): void {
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

function description(o: PhaseOptions, attack: Formation, defence: Formation, label: string): string {
  const n = (k: number) => Math.min(4, Math.max(1, Math.round(k)))
  const lines = [
    `Phase of Play – ${label}. ${attack.name} in Ballbesitz gegen ${defence.name} im ${BLOCK_TEXT[o.block]} Block.`,
    `Organisation: Ball beginnt beim ${BALL_STARTS.find((b) => b.value === o.ballStart)?.label ?? 'Torwart'}. Ziel für das Team in Ballbesitz: ${TARGET_TEXT[o.target](n(o.targetCount))}. Ziel nach Ballgewinn: ${TARGET_TEXT[o.counter](n(o.counterCount))}.`,
    'Punkte: 1 Punkt pro Treffer; 2 Punkte, wenn der Angriff über eine Verlagerung kam. Nach Ballgewinn 8 Sekunden Zeit für den Konter.',
    'Coaching-Punkte: Breite geben (Flügel an der Linie), Tiefe geben (Spieler hinter der Mittelfeldlinie anbieten), Dreiecke bilden, früh verlagern, wenn der Gegner auf eine Seite schiebt.',
  ]
  return lines.join('\n')
}

/** The Phase-of-Play scene as a ready drill (one scene, set-up fixed, players movable). */
export function phaseOfPlayDrill(o: PhaseOptions): Drill {
  const { from, to, label } = areaInfo(o.area)
  const attack = findFormation(o.attack.formation)
  const defence = findFormation(o.defence.formation)
  const mirrored = from >= L / 2
  const half = to <= L / 2 || mirrored
  const b = builder({ length: L, width: W })

  // Outline of the area when it is smaller than the visible field.
  const fieldFrom = mirrored ? L / 2 : 0
  const fieldTo = half && !mirrored ? L / 2 : L
  if (from !== fieldFrom || to !== fieldTo) rect(b, from, 0, to, W, { locked: true })
  if (o.area === 'full' || o.area === 'twoThirds' || o.area === 'attackTwoThirds') {
    for (const x of [35, 70]) if (x > from && x < to) mark(b, [[x, 0], [x, W]])
  }

  // On the halfway line of a half-pitch view the goals stand a little inside, so they stay visible.
  const targetLine = half && !mirrored && to === L / 2 ? to - 2 : to
  const counterLine = mirrored && from === L / 2 ? from + 2 : from
  const endZone = o.target === 'endZone'
  const fixed = [
    ...addTargets(b, o.target, o.targetCount, endZone ? to : targetLine, 180, to === L),
    ...addTargets(b, o.counter, o.counterCount, counterLine, 0, from === 0),
  ]

  const players = placeTeams(o, from, to).filter((p) => {
    if (!p.keeper) return true
    // A keeper only stands in a big goal.
    return p.team === 'attack' ? o.counter === 'goal' : o.target === 'goal'
  })
  // In front of an end zone: the players start outside it.
  spreadOut(players, fixed, counterLine, endZone ? to - ENDZONE_DEPTH : targetLine)

  const lineups = {
    attack: o.attack.team ? assignLineup(o.attack.team.players, attack) : null,
    defence: o.defence.team ? assignLineup(o.defence.team.players, defence) : null,
  }
  for (const p of players) {
    const side = o[p.team]
    const member = lineups[p.team]?.[p.index] ?? null
    const keeper = p.keeper || (member ? isKeeper(member.position) : false)
    addItem(b, 'player', p.x, p.y, {
      color: keeper ? TEAM_COLORS.keeper : side.color,
      label: labelFor(p, o, member),
      name: member ? nameForStyle(member.name, o.nameStyle) : '',
      size: PLAYER_SIZE * b.k,
      rotation: p.rotation,
    })
  }

  // Ball at the feet of the chosen player (or the deepest player of the team in possession).
  const holder = ballHolder(players, o.ballStart)
  if (holder) {
    const spot = ballSpot(holder, players)
    addBall(b, spot.x, spot.y)
  }

  if (mirrored) {
    b.items = b.items.map(mirrorItem)
    b.lines = b.lines.map((line) => ({ ...line, points: line.points.map((p) => ({ x: L - p.x, y: W - p.y })) }))
    b.zones = b.zones.map((z) => ({ ...z, x: L - z.x, y: W - z.y }))
  }

  const title = o.title?.trim() || `Phase of Play – ${attack.name} gegen ${defence.name}`
  return pitchDrill(title, half ? 'half' : 'full', b, {
    area: 'drill',
    category: 'tactics',
    players: players.length,
    fieldSize: label.replace(/^.*– /, ''),
    description: description(o, attack, defence, label),
  })
}

/** Free place for the ball next to its holder: in front of him, else the side with most room. */
function ballSpot(holder: Placed, players: Placed[]): { x: number; y: number } {
  const others = players.filter((p) => p !== holder)
  const candidates = [0, 35, -35, 70, -70, 110, -110].map((deg) => {
    const rad = (deg * Math.PI) / 180
    const x = holder.x + Math.cos(rad) * 1.3
    const y = Math.min(W - 0.5, Math.max(0.5, holder.y + Math.sin(rad) * 1.3))
    const room = Math.min(99, ...others.map((p) => Math.hypot(p.x - x, p.y - y)))
    return { x, y, room }
  })
  return candidates.find((c) => c.room >= 1.6) ?? candidates.sort((a, c) => c.room - a.room)[0]
}

function ballHolder(players: Placed[], start: BallStart): Placed | null {
  const own = players.filter((p) => p.team === 'attack')
  if (own.length === 0) return null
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
  const pick = own.find(wanted[start]) ?? own.find(fallback[start])
  return pick ?? [...own].sort((a, b) => a.x - b.x)[0]
}
