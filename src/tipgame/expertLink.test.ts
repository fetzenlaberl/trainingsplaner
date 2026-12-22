import { describe, expect, it } from 'vitest'
import { applyExpertPull, expertLink, expertRound, expertTokenFromHash, linkState, reportExpertPull } from './expertLink'
import { expertNameOf } from './tipExpert'
import { tipGameFromData } from './tipGame'

const TOKEN = 'abcDEF123_-abcDEF123_-abcDEF12'

function sample() {
  return tipGameFromData({
    id: 'g1',
    name: 'Runde',
    teams: [
      { id: 't1', name: 'Rapid' },
      { id: 't2', name: 'Austria' },
    ],
    days: [
      { id: 'd1', name: 'Tag 1', matches: [{ id: 'm1', home: 't1', away: 't2', date: '2999-01-01', time: '20:00' }] },
      { id: 'd2', name: 'Tag 2', matches: [{ id: 'm2', home: 't2', away: 't1' }] },
    ],
  })!
}

describe('expert link', () => {
  it('reads the token from the address', () => {
    expect(expertTokenFromHash(`#experte=${TOKEN}`)).toBe(TOKEN)
    expect(expertTokenFromHash('#experte=kurz')).toBeNull()
    expect(expertTokenFromHash('#tipprunde=K7M2QX')).toBeNull()
  })

  it('builds the short link with the preview version', () => {
    expect(expertLink(TOKEN, 'https://x.github.io/app/index.html')).toBe(`https://x.github.io/app/experte/?v3#${TOKEN}`)
  })

  it('tells open, used and expired links apart', () => {
    const base = { id: 'a', day: null, created: '2026-12-18T10:00:00Z', expires: '2026-12-20T10:00:00Z', used: null, name: null }
    const now = Date.parse('2026-12-19T10:00:00Z')
    expect(linkState(base, now)).toBe('open')
    expect(linkState({ ...base, used: '2026-12-18T11:00:00Z' }, now)).toBe('used')
    expect(linkState(base, Date.parse('2026-12-21T10:00:00Z'))).toBe('expired')
  })

  it('shows only the current match day to the expert, no tips', () => {
    const game = tipGameFromData({
      id: 'g1',
      name: 'Runde',
      teams: [
        { id: 't1', name: 'Rapid' },
        { id: 't2', name: 'Austria' },
      ],
      days: [
        { id: 'd0', name: 'Vorbei', matches: [{ id: 'm0', home: 't1', away: 't2', date: '2000-01-01', time: '20:00' }] },
        { id: 'd1', name: 'Aktuell', matches: [{ id: 'm1', home: 't1', away: 't2', date: '2999-01-01', time: '20:00' }] },
        { id: 'd2', name: 'Spaeter', matches: [{ id: 'm2', home: 't2', away: 't1', date: '2999-02-01' }] },
      ],
    })!
    const open = { now: 'x', game: 'g1', day: null, expires: 'x', data: { name: 'Runde', teams: game.teams, days: game.days } }
    const now = '2026-12-18T20:00'
    const g = expertRound(open, now)!
    expect(g.days.map((d) => d.id)).toEqual(['d1'])
    expect(g.tips).toEqual({})
    expect(expertRound({ ...open, day: 'd2' }, now)!.days.map((d) => d.id)).toEqual(['d2'])
  })

  it('takes the sent tips as expert tips, switches the expert on and names the match day', () => {
    const { game, changed } = applyExpertPull(sample(), { name: ' Toni ', tips: [{ m: 'm1', h: 2, a: 1 }, { m: 'zz', h: 1, a: 1 }] }, 50)
    expect(changed).toBe(1)
    expect(game.expert).toEqual({ name: 'Experte', tips: { m1: { home: 2, away: 1 } }, bonus: 3, days: { d1: 'Toni' } })
    expect(expertNameOf(game, game.days[0])).toBe('Toni')
    // the other week stays the calculator
    expect(expertNameOf(game, game.days[1])).toBe('Experte_Tag2')
    expect(game.updatedAt).toBe(50)
  })

  it('a different expert each week, the name per tip wins', () => {
    const one = applyExpertPull(sample(), { name: 'Toni', tips: [{ m: 'm1', h: 2, a: 1 }] }, 1).game
    const two = applyExpertPull(one, { name: 'Toni', tips: [{ m: 'm2', h: 0, a: 0, n: 'Susi' }] }, 2).game
    expect(two.expert?.days).toEqual({ d1: 'Toni', d2: 'Susi' })
  })

  it('overwrites an older (calculated) expert tip and keeps the others', () => {
    const g0 = { ...sample(), expert: { name: 'Experte', tips: { m1: { home: 0, away: 0 }, m2: { home: 1, away: 1 } } } }
    const { game, changed } = applyExpertPull(g0, { name: 'Toni', tips: [{ m: 'm1', h: 3, a: 1 }] }, 7)
    expect(changed).toBe(1)
    expect(game.expert?.tips).toEqual({ m1: { home: 3, away: 1 }, m2: { home: 1, away: 1 } })
    expect(game.expert?.days).toEqual({ d1: 'Toni' })
  })

  it('remembers up to which server time the link tips were fetched', () => {
    const { game } = applyExpertPull(sample(), { name: 'Toni', tips: [{ m: 'm1', h: 2, a: 1 }] }, 5, '2026-12-18T20:00:00.000Z')
    expect(game.expert?.fetched).toBe('2026-12-18T20:00:00.000Z')
    const back = tipGameFromData(JSON.parse(JSON.stringify(game)))
    expect(back?.expert?.fetched).toBe('2026-12-18T20:00:00.000Z')
    expect(tipGameFromData({ ...JSON.parse(JSON.stringify(game)), expert: { ...game.expert, fetched: 'nonsense' } })?.expert?.fetched).toBeUndefined()
  })

  it('reports what the server holds against this tip game', () => {
    const g0 = { ...sample(), expert: { name: 'Experte', tips: { m1: { home: 1, away: 1 } } } }
    const r = reportExpertPull(g0, { name: 'Ivanov', tips: [{ m: 'm1', h: 2, a: 1 }, { m: 'm2', h: 0, a: 0, n: 'Susi' }, { m: 'weg', h: 1, a: 1 }] })
    expect(r).toEqual({ total: 3, known: 2, unknown: 1, differing: 2, names: ['Ivanov', 'Susi'] })
  })

  it('changes nothing when nothing is new', () => {
    const g0 = { ...sample(), expert: { name: 'Experte', tips: { m1: { home: 2, away: 1 } }, days: { d1: 'Toni' } } }
    const r = applyExpertPull(g0, { name: 'Toni', tips: [{ m: 'm1', h: 2, a: 1 }] }, 9)
    expect(r.game).toBe(g0)
    expect(applyExpertPull(g0, { name: null, tips: [] }, 9).game).toBe(g0)
  })
})

describe('openMatchCount', () => {
  it('counts only matches that have not started', async () => {
    const { openMatchCount } = await import('./expertLink')
    const g = sample()
    expect(openMatchCount(g, null, '2026-12-21T21:48')).toBe(2)
    expect(openMatchCount(g, 'd1', '3000-01-01T00:00')).toBe(0)
    expect(openMatchCount(g, 'd2', '3000-01-01T00:00')).toBe(1)
  })
})

describe('expertMailto', () => {
  it('encodes subject, text and link for the mail program', async () => {
    const { expertMailto, expertMessage } = await import('./expertLink')
    const g = sample()
    const link = expertLink(TOKEN, 'https://x.github.io/app/')
    const url = expertMailto(g, link, '2026-12-25T18:00:00Z', 'Spieltag 1', 'a.b@x.at')
    expect(url.startsWith('mailto:a.b@x.at?subject=')).toBe(true)
    const q = new URLSearchParams(url.slice(url.indexOf('?') + 1))
    expect(q.get('subject')).toContain('Runde')
    expect(q.get('body')).toBe(expertMessage(g, link, '2026-12-25T18:00:00Z', 'Spieltag 1').replace(/\n/g, '\r\n'))
    expect(q.get('body')).toContain(link)
    expect(expertMailto(g, link, '2026-12-25T18:00:00Z').startsWith('mailto:?subject=')).toBe(true)
  })
})
