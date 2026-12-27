// Line-up of a match on the pitch ("📺 Präsentieren" in the match report): the starters of the
// report in a formation. Only the formation and corrections are stored (`match.lineup`); whoever
// has no place yet gets the one that fits the position in the squad.

import { formationSlots, LINEUP_FORMATIONS, TEAM_SIZES, type TeamSize } from '../board/lineup'
import { PITCH } from '../field/dimensions'
import { KEEPER_LABEL, TEAM_COLORS } from '../items/palette'
import { emptyDrill } from '../model/serialize'
import type { Drill, Item } from '../model/types'
import { assignLineup, type FormationSlot } from './formations'
import type { Match, MatchLineup, MatchPlayer } from './match'
import type { Team } from './team'

export interface PlacedLineup {
  formation: string
  slots: FormationSlot[]
  /** Player per slot; null = nobody left for it */
  places: (MatchPlayer | null)[]
  /** Starters without a place (more starters than places, or no goalkeeper among them) */
  left: MatchPlayer[]
}

/** Smallest team size with room for all starters (nobody chosen yet: 11). */
export function sizeForStarters(count: number): TeamSize {
  if (count === 0) return 11
  return [...TEAM_SIZES].reverse().find((size) => size >= count) ?? 11
}

function knownFormation(key: string | undefined): key is string {
  return key !== undefined && TEAM_SIZES.some((size) => LINEUP_FORMATIONS[size].includes(key))
}

/** Where everyone stands: stored places first, the other starters by their position. */
export function placeMatchLineup(match: Pick<Match, 'players' | 'lineup'>, team: Team): PlacedLineup {
  const starters = match.players.filter((p) => p.role === 'starter')
  const stored = match.lineup
  const formation = knownFormation(stored?.formation) ? stored!.formation : LINEUP_FORMATIONS[sizeForStarters(starters.length)][0]
  const slots = formationSlots(formation)
  const open = new Map(starters.map((p) => [p.playerId, p]))
  const places: (MatchPlayer | null)[] = slots.map((_, i) => {
    // Places of another formation (e.g. joined from two devices) do not fit.
    const id = stored?.ids.length === slots.length && stored.formation === formation ? stored.ids[i] : null
    const player = id ? open.get(id) : undefined
    if (!player) return null
    open.delete(player.playerId)
    return player
  })
  const free = slots.flatMap((slot, i) => (places[i] ? [] : [{ slot, i }]))
  const candidates = [...open.values()].map((p) => ({
    id: p.playerId,
    name: p.name,
    number: p.number,
    position: team.players.find((t) => t.id === p.playerId)?.position ?? null,
    starter: true,
  }))
  assignLineup(candidates, { key: formation, name: formation, group: 'defensive', slots: free.map((f) => f.slot) }).forEach((chosen, n) => {
    if (!chosen) return
    places[free[n].i] = open.get(chosen.id)!
    open.delete(chosen.id)
  })
  return { formation, slots, places, left: [...open.values()] }
}

/** Puts a player on a place; whoever stood there changes over to the player's old place. */
export function swapPlace(placed: PlacedLineup, slot: number, playerId: string): MatchLineup {
  const ids = placed.places.map((p) => p?.playerId ?? null)
  const from = ids.indexOf(playerId)
  if (from >= 0) ids[from] = ids[slot]
  ids[slot] = playerId
  return { formation: placed.formation, ids }
}

/** The line-up as a drill with one scene: the team spread over the whole pitch, playing to the right. */
export function lineupDrill(placed: PlacedLineup, team: Pick<Team, 'color'>, title: string): Drill {
  const items: Item[] = placed.slots.flatMap((slot, i) => {
    const player = placed.places[i]
    if (!player) return []
    const keeper = slot.position === 'TW'
    return [
      {
        id: `lineup-${i}`,
        type: 'player' as const,
        // Room for a long name under the goalkeeper and the striker
        x: 10 + ((slot.depth - 0.06) / 0.9) * (PITCH.length - 21),
        y: 5 + slot.width * (PITCH.width - 12),
        rotation: 0,
        size: 2.6,
        shape: 'circle' as const,
        facing: false,
        color: keeper ? TEAM_COLORS.keeper : team.color,
        label: player.number || (keeper ? KEEPER_LABEL : ''),
        name: player.name.trim(),
        highlight: false,
      },
    ]
  })
  const drill = emptyDrill()
  return { ...drill, title, hideFootnote: true, scenes: [{ ...drill.scenes[0], items }] }
}
