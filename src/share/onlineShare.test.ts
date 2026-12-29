import { describe, expect, it } from 'vitest'
import { emptyDrill } from '../model/serialize'
import { drillFromPayload, drillPayload, parseOwnShares, shareTokenFromHash, shortLink, withoutShare, withShare, type OwnShare } from './onlineShare'

const TOKEN = 'abcdefghijklmnopqrstuvwxyz012345'

function share(id: string, expires: string): OwnShare {
  return { id, token: TOKEN, key: 'k', title: 'Rondo', created: '2026-12-25T10:00:00Z', expires }
}

describe('short link', () => {
  it('reads the token from the hash and refuses odd ones', () => {
    expect(shareTokenFromHash(`#teilen=${TOKEN}`)).toBe(TOKEN)
    expect(shareTokenFromHash('#teilen=kurz')).toBeNull()
    expect(shareTokenFromHash('#uebung=1.abc')).toBeNull()
  })

  it('builds the link on the short-link page next to the app', () => {
    expect(shortLink(TOKEN, 'https://x.github.io/trainingsplaner/')).toBe(`https://x.github.io/trainingsplaner/s/?v1#${TOKEN}`)
    expect(shortLink(TOKEN, 'https://x.github.io/trainingsplaner/index.html?a=1#uebung=1.abc')).toBe(`https://x.github.io/trainingsplaner/s/?v1#${TOKEN}`)
    expect(shortLink(TOKEN, 'https://x.github.io/trainingsplaner/', 'session')).toBe(`https://x.github.io/trainingsplaner/s/einheit/?v1#${TOKEN}`)
  })
})

describe('drill payload', () => {
  it('goes through the server unchanged and comes back as the same drill without names', () => {
    const drill = emptyDrill()
    drill.title = 'Rondo 4 gegen 2'
    drill.scenes[0].items = [{ id: 'p1', type: 'player', x: 10.123456, y: 20, rotation: 0, size: 1.5, shape: 'circle', color: '#dc2626', label: '7', name: 'Max Muster', highlight: false }]
    const { payload } = drillPayload(drill)
    const back = drillFromPayload(JSON.parse(JSON.stringify(payload)))
    expect(back.title).toBe('Rondo 4 gegen 2')
    expect(back.scenes[0].items[0].x).toBe(10.12)
    expect(back.scenes[0].items[0].name).toBe('')
  })

  it('says "Der Link" when the content is broken', () => {
    expect(() => drillFromPayload({ nothing: true })).toThrow(/^Der Link/)
  })
})

describe('own links list', () => {
  it('puts a changed link on top once and drops expired ones', () => {
    const now = Date.parse('2026-12-25T12:00:00Z')
    let list = withShare([], share('a', '2027-03-01T00:00:00Z'), now)
    list = withShare(list, share('b', '2027-03-01T00:00:00Z'), now)
    list = withShare(list, share('a', '2027-06-01T00:00:00Z'), now)
    expect(list.map((s) => s.id)).toEqual(['a', 'b'])
    expect(list[0].expires).toBe('2027-06-01T00:00:00Z')
    expect(withShare(list, share('c', '2026-01-01T00:00:00Z'), now).map((s) => s.id)).toEqual(['a', 'b'])
    expect(withoutShare(list, 'a').map((s) => s.id)).toEqual(['b'])
  })

  it('ignores broken storage', () => {
    expect(parseOwnShares('{"x":1}')).toEqual([])
    expect(parseOwnShares('kaputt')).toEqual([])
    expect(parseOwnShares(JSON.stringify([{ id: 1 }, share('a', '2027-01-01T00:00:00Z')]))).toHaveLength(1)
  })
})
