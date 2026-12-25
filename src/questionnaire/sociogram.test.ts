import { describe, expect, it } from 'vitest'
import { emptyAnswer, emptyData, type Answer } from './questionnaire'
import { buildSociogram, circleLayout, matchName } from './sociogram'

function form() {
  const f = emptyData()
  f.settings.squad = ['Anna Huber', 'Ben Maier', 'Tom Gruber', 'Zoe Klein']
  const a = (name: string, patch: Partial<Answer>) => ({ ...emptyAnswer(name, 0, name), ...patch })
  f.answers = [
    a('Anna Huber', { roommates: ['Ben', 'Tom Gruber', ''], commanders: ['ben maier', 'Tom', ''] as unknown as Answer['commanders'], captain: 'Ben Maier' }),
    a('Ben Maier', { roommates: ['Anna Huber', 'Fremder', ''], captain: 'Ben Maier', captain2: 'Anna' }),
  ]
  return f
}

describe('sociogram', () => {
  it('matches typed names to the listed ones', () => {
    const names = ['Anna Huber', 'Anna Klein', 'Ben Maier']
    expect(matchName(' ben ', names)).toBe('Ben Maier')
    expect(matchName('Anna Huber', names)).toBe('Anna Huber')
    expect(matchName('Anna', names)).toBeNull()
    expect(matchName('', names)).toBeNull()
  })

  it('counts the votes and finds pairs and players nobody chose', () => {
    const s = buildSociogram(form())
    const v = (n: string) => s.votes.find((x) => x.name === n)!
    expect(v('Ben Maier')).toMatchObject({ room: 1, command: 1, captain: 1 })
    expect(v('Anna Huber').room).toBe(1)
    expect(v('Anna Huber').captain).toBe(1)
    expect(s.mutualRoom).toEqual([['Anna Huber', 'Ben Maier']])
    expect(s.unchosen).toEqual(['Zoe Klein'])
    expect(s.unknown).toEqual(['Fremder'])
    expect(s.nodes).toContain('Fremder')
  })

  it('ignores a vote for oneself', () => {
    const s = buildSociogram(form())
    expect(s.edges.some((e) => e.from === e.to)).toBe(false)
  })

  it('lays the nodes on a circle', () => {
    const l = circleLayout(4)
    expect(l[0]).toEqual({ x: 0.5, y: 0.5 - 0.42 })
    expect(l).toHaveLength(4)
  })
})
