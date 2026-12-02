// Build-up structures for the Phase-of-Play builder: how the team in possession rearranges its
// formation when it builds up (e.g. the holding midfielder drops between the centre-backs).
// Each structure is a list of ten target places; every field player of the chosen formation gets
// the place that suits his position best, so it works with every formation. Players keep their
// position label, so the drawing shows who moved where (e.g. "ZDM" in the back three).

import type { FormationSlot } from '../teams/formations'
import type { Position } from '../teams/team'

export type BuildUpShape = 'none' | 'sixDrops' | 'fullbackInverts' | 'threeTwoFive' | 'box'

export const BUILD_UPS: { value: BuildUpShape; label: string; text: string }[] = [
  { value: 'none', label: 'Grundformation', text: '' },
  {
    value: 'sixDrops',
    label: 'Sechser kippt ab (Aufbau mit 3)',
    text: 'Aufbau-Struktur: Ein Sechser kippt zwischen die Innenverteidiger ab, die Außenverteidiger schieben hoch und geben Breite, die Flügelspieler rücken in die Halbräume.',
  },
  {
    value: 'fullbackInverts',
    label: 'Außenverteidiger rückt ein',
    text: 'Aufbau-Struktur: Der rechte Außenverteidiger rückt neben den Sechser ins Zentrum (3-2 hinten), der linke bildet mit den Innenverteidigern eine Dreierkette; die Flügel bleiben breit.',
  },
  {
    value: 'threeTwoFive',
    label: '3-2-5',
    text: 'Aufbau-Struktur: 3-2-5 – drei hinten, zwei Sechser davor (Restverteidigung 3-2), fünf Spieler auf der letzten Linie: Flügel an der Seitenlinie, zwei in den Halbräumen, Stürmer zentral.',
  },
  {
    value: 'box',
    label: 'Box (3-2-2-3)',
    text: 'Aufbau-Struktur: Box im Zentrum (3-2-2-3) – zwei Sechser und zwei Achter/Zehner bilden ein Viereck, drei vorne; Überzahl im Zentrum, Flügel geben Breite.',
  },
]

interface Target {
  depth: number
  width: number
  /** Positions that fit this place, best first */
  roles: Position[]
}

const t = (depth: number, width: number, ...roles: Position[]): Target => ({ depth, width, roles })

const SHAPES: Record<Exclude<BuildUpShape, 'none'>, Target[]> = {
  sixDrops: [
    t(0.25, 0.5, 'ZDM', 'ZM', 'IV'),
    t(0.27, 0.2, 'IV'),
    t(0.27, 0.8, 'IV'),
    t(0.58, 0.05, 'LV', 'LM'),
    t(0.58, 0.95, 'RV', 'RM'),
    t(0.5, 0.5, 'ZDM', 'ZM'),
    t(0.72, 0.5, 'ZOM', 'ZM', 'ST'),
    t(0.86, 0.28, 'LA', 'LM', 'ZOM', 'ST'),
    t(0.86, 0.72, 'RA', 'RM', 'ZOM', 'ST'),
    t(0.93, 0.5, 'ST'),
  ],
  fullbackInverts: [
    t(0.28, 0.18, 'LV'),
    t(0.25, 0.45, 'IV'),
    t(0.27, 0.75, 'IV'),
    t(0.5, 0.4, 'ZDM', 'ZM'),
    t(0.5, 0.6, 'RV', 'ZDM', 'ZM'),
    t(0.72, 0.35, 'ZOM', 'ZM', 'ZDM', 'ST'),
    t(0.72, 0.65, 'ZOM', 'ZM', 'ZDM', 'ST'),
    t(0.88, 0.04, 'LA', 'LM', 'LV'),
    t(0.88, 0.96, 'RA', 'RM', 'RV'),
    t(0.93, 0.5, 'ST'),
  ],
  threeTwoFive: [
    t(0.27, 0.22, 'IV', 'LV'),
    t(0.25, 0.5, 'IV', 'ZDM'),
    t(0.27, 0.78, 'IV', 'RV'),
    t(0.5, 0.38, 'ZDM', 'ZM', 'LV'),
    t(0.5, 0.62, 'ZDM', 'ZM', 'RV'),
    t(0.9, 0.03, 'LA', 'LM', 'LV'),
    t(0.88, 0.3, 'ZOM', 'ZM', 'LM', 'ST', 'LA'),
    t(0.93, 0.5, 'ST'),
    t(0.88, 0.7, 'ZOM', 'ZM', 'RM', 'ST', 'RA'),
    t(0.9, 0.97, 'RA', 'RM', 'RV'),
  ],
  box: [
    t(0.27, 0.2, 'LV', 'IV'),
    t(0.25, 0.5, 'IV'),
    t(0.27, 0.8, 'RV', 'IV'),
    t(0.48, 0.4, 'ZDM', 'ZM', 'LV'),
    t(0.48, 0.6, 'ZDM', 'ZM', 'RV'),
    t(0.72, 0.38, 'ZOM', 'ZM', 'ZDM', 'ST'),
    t(0.72, 0.62, 'ZOM', 'ZM', 'ZDM', 'ST'),
    t(0.88, 0.05, 'LA', 'LM', 'LV'),
    t(0.93, 0.5, 'ST'),
    t(0.88, 0.95, 'RA', 'RM', 'RV'),
  ],
}

/** How badly a player fits a place: distance plus a penalty for an unsuitable position. */
function cost(slot: FormationSlot, target: Target): number {
  const rank = target.roles.indexOf(slot.position)
  const role = rank === -1 ? 1 : rank * 0.08
  return Math.hypot((slot.depth - target.depth) * 1.2, slot.width - target.width) + role
}

/**
 * The formation's slots rearranged for a build-up structure (same order, same positions, new
 * depth and width). The keeper stays. Every target place gets exactly one field player; the
 * pairing with the lowest total cost is found exactly (dynamic programming over the sets of
 * places already given away – 1,024 sets for ten players).
 */
export function applyBuildUp(slots: FormationSlot[], shape: BuildUpShape | undefined): FormationSlot[] {
  if (!shape || shape === 'none') return slots
  const targets = SHAPES[shape]
  const field = slots.map((s, i) => ({ s, i })).filter((p) => p.s.position !== 'TW')
  const n = targets.length
  if (field.length !== n) return slots
  const costs = field.map((p) => targets.map((target) => cost(p.s, target)))
  const size = 1 << n
  const best = new Array<number>(size).fill(Infinity)
  const choice = new Array<number>(size).fill(-1)
  best[0] = 0
  for (let mask = 0; mask < size; mask++) {
    if (best[mask] === Infinity) continue
    const player = popCount(mask)
    if (player >= n) continue
    for (let target = 0; target < n; target++) {
      if (mask & (1 << target)) continue
      const next = mask | (1 << target)
      const value = best[mask] + costs[player][target]
      if (value < best[next] - 1e-12) {
        best[next] = value
        choice[next] = target
      }
    }
  }
  const result = slots.slice()
  let mask = size - 1
  for (let player = n - 1; player >= 0; player--) {
    const target = choice[mask]
    result[field[player].i] = { position: field[player].s.position, depth: targets[target].depth, width: targets[target].width }
    mask &= ~(1 << target)
  }
  return result
}

function popCount(value: number): number {
  let count = 0
  for (let v = value; v; v &= v - 1) count++
  return count
}

/**
 * Whether a structure suits a formation: every player gets a place his position fits.
 * Extreme formations (e.g. 6-3-1, 2-2-6) do not offer every structure.
 */
export function buildUpFits(slots: FormationSlot[], shape: BuildUpShape): boolean {
  if (shape === 'none') return true
  const targets = SHAPES[shape]
  const placed = applyBuildUp(slots, shape)
  return placed.every((slot, i) => {
    if (slots[i].position === 'TW') return true
    const target = targets.find((t) => t.depth === slot.depth && t.width === slot.width)
    return !!target && target.roles.includes(slot.position)
  })
}

/** The structures that suit a formation (always including "Grundformation"). */
export function buildUpsFor(slots: FormationSlot[]): typeof BUILD_UPS {
  return BUILD_UPS.filter((b) => buildUpFits(slots, b.value))
}

export function buildUpText(shape: BuildUpShape | undefined): string {
  return BUILD_UPS.find((b) => b.value === shape)?.text ?? ''
}
