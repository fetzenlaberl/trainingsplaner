import { describe, expect, it } from 'vitest'
import { emptyAnswer, type Answer } from './questionnaire'
import { applyTransfer, hasTransferContent, planTransfer, profileWithAnswer, transferTexts } from './profileTransfer'
import { createTeam, type Team } from '../teams/team'

const answer = (patch: Partial<Answer> = {}): Answer => ({
  ...emptyAnswer('a1', 0, 'Anna Huber'),
  date: '2027-02-01',
  aims: '10 Tore',
  develop: 'Linker Fuß',
  improve: 'Kopfball',
  selfView: 'Schnell, Zweikampf schwach',
  fitness: '7',
  help: 'Immer da',
  captain: 'Ben',
  roommates: ['Ben', '', ''],
  commanders: ['Tom', '', ''] as unknown as Answer['commanders'],
  ...patch,
})

function team(): Team {
  const t = createTeam(0, '#fff')
  t.players = [
    { id: 'p1', name: 'Anna Huber', number: '1', position: null, starter: true },
    { id: 'p2', name: 'Ben Maier', number: '2', position: null, starter: false },
  ]
  return t
}

describe('profile transfer', () => {
  it('writes goals and one note, without other children', () => {
    const p = profileWithAnswer(undefined, answer(), '2026/27', '2027-03-01')
    expect(p.goals.map((g) => g.text)).toEqual(['Saisonziel 2026/27: 10 Tore', 'Verbessern: Linker Fuß · Kopfball'])
    expect(p.observations).toHaveLength(1)
    expect(p.observations?.[0]).toMatchObject({ id: 'tpex-a1', date: '2027-02-01' })
    expect(p.observations?.[0].text).toContain('Fitness (eigene Note): 7/10')
    expect(JSON.stringify(p)).not.toMatch(/Ben|Tom|Kapitän|Zimmer/)
  })

  it('updates instead of duplicating and keeps what the trainer changed', () => {
    const once = profileWithAnswer(undefined, answer(), '2026/27', 'x')
    once.goals[0] = { ...once.goals[0], due: '2027-06-01', doneAt: '2027-05-01' }
    const twice = profileWithAnswer(once, answer({ aims: '12 Tore' }), '2026/27', 'x')
    expect(twice.goals).toHaveLength(2)
    expect(twice.goals[0]).toMatchObject({ text: 'Saisonziel 2026/27: 12 Tore', due: '2027-06-01', doneAt: '2027-05-01' })
    expect(twice.observations).toHaveLength(1)
  })

  it('does nothing for an empty sheet', () => {
    const empty = emptyAnswer('z', 0, 'Zoe')
    expect(hasTransferContent(empty, '2026/27')).toBe(false)
    expect(transferTexts(empty, '2026/27')).toEqual({ aims: '', improve: '', note: '' })
  })

  it('assigns sheets to the squad and applies the profiles', () => {
    const t = team()
    const rows = planTransfer([answer(), answer({ id: 'a2', player: 'Unbekannt' }), answer({ id: 'a3', player: 'ben' })], t)
    expect(rows.map((r) => r.playerId)).toEqual(['p1', null, 'p2'])
    const next = applyTransfer(t, rows, '2026/27', '2027-03-01', 99)
    expect(next.players[0].profile?.goals).toHaveLength(2)
    expect(next.players[1].profile?.goals).toHaveLength(2)
    expect(next.updatedAt).toBe(99)
  })
})
