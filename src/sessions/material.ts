// Material and players a training session needs, counted from the drills of its blocks.
// Material is used again from drill to drill, so the session needs the highest count of any
// one drill (not the sum); within a drill the scene with the most pieces counts.

import type { Drill, ItemType } from '../model/types'

export interface MaterialGroup {
  key: string
  name: string
  types: ItemType[]
}

/** Equipment that is counted (players, texts, pictures and decoration are not). */
export const MATERIAL_GROUPS: MaterialGroup[] = [
  { key: 'balls', name: 'Bälle', types: ['ball'] },
  { key: 'cones', name: 'Hütchen', types: ['cone'] },
  { key: 'discs', name: 'Markierungsteller', types: ['disc'] },
  { key: 'poles', name: 'Stangen', types: ['pole', 'discPole', 'flagPole'] },
  { key: 'slalom', name: 'Stangenreihen', types: ['slalom'] },
  { key: 'minigoals', name: 'Minitore', types: ['minigoal', 'minigoalFront'] },
  { key: 'goals', name: 'Großtore', types: ['goal', 'goalFront'] },
  { key: 'dummies', name: 'Dummys', types: ['dummy', 'poleDummy', 'figureDummy'] },
  { key: 'walls', name: 'Freistoßmauern', types: ['wall'] },
  { key: 'hurdles', name: 'Hürden', types: ['hurdle'] },
  { key: 'hurdleRows', name: 'Minihürden-Reihen', types: ['hurdleRow'] },
  { key: 'ladders', name: 'Koordinationsleitern', types: ['ladder'] },
  { key: 'agility', name: 'Koordinationsraster', types: ['agility'] },
  { key: 'rings', name: 'Ringe', types: ['ring'] },
  { key: 'flags', name: 'Fahnen', types: ['flag'] },
  { key: 'rebounders', name: 'Rebounder', types: ['rebounder'] },
  { key: 'targets', name: 'Torwände', types: ['targetSheet'] },
  { key: 'medicineBalls', name: 'Medizinbälle', types: ['medicineBall'] },
  { key: 'ballNets', name: 'Ballnetze', types: ['ballNet'] },
  { key: 'bibs', name: 'Leibchen-Sätze', types: ['bibs'] },
  { key: 'boxes', name: 'Sprungkästen', types: ['jumpBox'] },
  { key: 'benches', name: 'Bänke', types: ['bench'] },
]

const GROUP_OF = new Map<ItemType, MaterialGroup>(MATERIAL_GROUPS.flatMap((g) => g.types.map((t) => [t, g] as const)))
const PLAYER_TYPES: ItemType[] = ['player', 'figure']

export type MaterialCount = Map<string, number>

/** Pieces of material in a drill: per group the most in any scene. */
export function drillMaterial(drill: Pick<Drill, 'scenes'>): MaterialCount {
  const result: MaterialCount = new Map()
  for (const scene of drill.scenes) {
    const counts = new Map<string, number>()
    for (const item of scene.items) {
      const group = GROUP_OF.get(item.type)
      if (group) counts.set(group.key, (counts.get(group.key) ?? 0) + 1)
    }
    for (const [key, n] of counts) result.set(key, Math.max(result.get(key) ?? 0, n))
  }
  return result
}

/** Players of a drill: as entered in its facts, otherwise the players drawn in the busiest scene. */
export function drillPlayers(drill: Pick<Drill, 'scenes' | 'info'>): number | null {
  if (drill.info.players !== null) return drill.info.players
  const most = Math.max(0, ...drill.scenes.map((s) => s.items.filter((i) => PLAYER_TYPES.includes(i.type)).length))
  return most > 0 ? most : null
}

export interface SessionNeeds {
  /** Material in the order of MATERIAL_GROUPS, only groups that occur */
  material: { name: string; count: number }[]
  /** Most players any drill needs, null if unknown */
  players: number | null
}

/** What a session needs: for each kind of material the highest count of one drill, and the most players. */
export function sessionNeeds(drills: Pick<Drill, 'scenes' | 'info'>[]): SessionNeeds {
  const most: MaterialCount = new Map()
  let players: number | null = null
  for (const drill of drills) {
    for (const [key, n] of drillMaterial(drill)) most.set(key, Math.max(most.get(key) ?? 0, n))
    const p = drillPlayers(drill)
    if (p !== null) players = Math.max(players ?? 0, p)
  }
  const material = MATERIAL_GROUPS.filter((g) => most.has(g.key)).map((g) => ({ name: g.name, count: most.get(g.key)! }))
  return { material, players }
}

/** "12 Bälle · 8 Hütchen · 2 Minitore" (empty without material). */
export function materialLine(needs: SessionNeeds): string {
  return needs.material.map((m) => `${m.count} ${m.name}`).join(' · ')
}
