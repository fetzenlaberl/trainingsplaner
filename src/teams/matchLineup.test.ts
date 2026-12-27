import { describe, expect, it } from 'vitest'
import { slidesFromMatch } from '../presentation/slides'
import { createMatch, matchFromData, type Match } from './match'
import { lineupDrill, placeMatchLineup, sizeForStarters, swapPlace } from './matchLineup'
import { addPlayer, createTeam, type Position, type Team } from './team'

const POSITIONS: Position[] = ['TW', 'LV', 'IV', 'IV', 'RV', 'LM', 'ZM', 'ZM', 'RM', 'ST', 'ST', 'ST', 'TW']

function squad(): Team {
  let t = createTeam(0, '#dc2626')
  for (let i = 0; i < POSITIONS.length; i++) t = addPlayer(t)
  return { ...t, players: t.players.map((p, i) => ({ ...p, name: `Spieler ${i + 1}`, position: POSITIONS[i], starter: i < 11 })) }
}

const idsOf = (match: Match, team: Team) => placeMatchLineup(match, team).places.map((p) => p?.playerId ?? null)

describe('line-up of a match', () => {
  it('finds the team size', () => {
    expect([0, 4, 6, 8, 11, 14].map(sizeForStarters)).toEqual([11, 5, 7, 9, 11, 11])
  })

  it('puts the starters on the places of their positions', () => {
    const team = squad()
    const placed = placeMatchLineup(createMatch(team, 1), team)
    expect(placed.formation).toBe('4-4-2')
    expect(placed.places.map((p) => team.players.find((t) => t.id === p?.playerId)?.position)).toEqual(placed.slots.map((s) => s.position))
    expect(placed.left).toEqual([])
  })

  it('keeps a swap, also after saving, and fills up when a starter drops out', () => {
    const team = squad()
    const match = createMatch(team, 1)
    const before = idsOf(match, team)
    const lineup = swapPlace(placeMatchLineup(match, team), 1, before[4]!)
    const stored = matchFromData(JSON.parse(JSON.stringify({ ...match, lineup })))!
    expect(stored.lineup).toEqual(lineup)
    const after = idsOf(stored, team)
    expect([after[1], after[4]]).toEqual([before[4], before[1]])
    // Player on place 9 goes to the bench, the third striker starts.
    const changed = {
      ...stored,
      players: stored.players.map((p) => (p.playerId === after[9] ? { ...p, role: 'bench' as const } : p.playerId === team.players[11].id ? { ...p, role: 'starter' as const } : p)),
    }
    expect(idsOf(changed, team)[9]).toBe(team.players[11].id)
    expect(idsOf(changed, team)[1]).toBe(before[4])
  })

  it('names starters without a place and drops broken data', () => {
    const team = squad()
    const match = createMatch(team, 1)
    const all = { ...match, players: match.players.map((p) => ({ ...p, role: 'starter' as const })) }
    const placed = placeMatchLineup(all, team)
    expect(placed.left).toHaveLength(2)
    // From outside onto the pitch: the one who stood there has no place now.
    const out = placed.places[9]!.playerId
    const next = placeMatchLineup({ ...all, lineup: swapPlace(placed, 9, placed.left[0].playerId) }, team)
    expect(next.left.map((p) => p.playerId)).toContain(out)
    expect(matchFromData({ ...match, lineup: { formation: 5, ids: [] } })?.lineup).toBeUndefined()
    expect(placeMatchLineup({ ...match, lineup: { formation: '9-9-9', ids: [] } }, team).formation).toBe('4-4-2')
  })

  it('makes slides: match, then line-up with the bench', () => {
    const team = squad()
    const match = { ...createMatch(team, 1), opponent: 'Gegner', time: '15:00', place: 'Sportplatz' }
    const [first, second] = slidesFromMatch(match, team)
    expect(first.title).toContain('Gegner')
    expect(first.note).toContain('15:00')
    expect(second.drill?.scenes[0].items).toHaveLength(11)
    expect(second.list?.items).toHaveLength(2)
    expect(lineupDrill(placeMatchLineup(match, team), team, 'x').scenes[0].items.every((i) => i.x > 0 && i.x < 105 && i.y > 0 && i.y < 68)).toBe(true)
    expect(slidesFromMatch({ ...match, players: [] }, team)).toHaveLength(1)
  })
})
