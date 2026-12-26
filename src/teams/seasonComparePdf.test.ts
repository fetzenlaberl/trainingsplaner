import { describe, expect, it } from 'vitest'
import type { Match } from './match'
import { compareRanges, compareSeason } from './seasonCompare'
import { seasonComparePdf } from './seasonComparePdf'
import { createTeam, type TeamPlayer } from './team'

const today = '2026-12-26'
const ranges = compareRanges('autumn', today)
const make = async (count: number, custom = ranges) => {
  const players = Array.from({ length: count }, (_, i): TeamPlayer => ({ id: `p${i}`, name: `Muster${i}`, number: String(i + 1), position: null, starter: true }))
  const team = { ...createTeam(1, '#dc2626'), id: 't', name: 'Testteam', players }
  const match = (date: string, goalsFor: number | null): Match => ({
    id: date, teamId: 't', date, time: '', competition: '', opponent: 'X', venue: 'home', goalsFor, goalsAgainst: goalsFor === null ? null : 0, halfFor: null, halfAgainst: null,
    players: players.map((p) => ({ playerId: p.id, name: p.name, number: p.number, role: 'starter' })), events: [], notes: '', createdAt: 1, updatedAt: 1,
  })
  const c = compareSeason(team, [match('2026-08-01', 2), match('2026-10-01', 1), match('2026-12-30', null)], [], custom, today)
  const { blob, fileName } = await seasonComparePdf(team.name, 'Halbzeitbilanz', custom, c, today)
  const text = new TextDecoder('latin1').decode(await blob.arrayBuffer())
  return { fileName, text, pages: text.match(/\/Type \/Page\b/g)?.length }
}

describe('season comparison PDF', () => {
  it('prints team, lists and all players on at most two pages', async () => {
    const { fileName, text, pages } = await make(28)
    expect(fileName).toBe('Halbzeitbilanz Testteam 2026-12-26.pdf')
    expect(pages).toBe(2)
    for (const t of ['Punkte pro Spiel', 'Meiste Spielzeit', 'Muster27']) expect(text).toContain(t)
    expect(text.match(/Nur f.rs Trainerteam/g)).toHaveLength(2)
  })

  it('works with an empty squad and warns about overlapping ranges', async () => {
    const { text, pages } = await make(0, { before: ranges.before, after: { from: '2026-09-01', to: '' } })
    expect(pages).toBe(1)
    expect(text).toContain('Achtung')
    expect(text).not.toContain('Alle Spieler')
  })
})
