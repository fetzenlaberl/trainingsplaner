import { describe, expect, it } from 'vitest'
import { newCommands, remoteLink, remoteTokenFrom } from './remote'

describe('remote control', () => {
  it('reads the token of its own link only', () => {
    const token = 'abcDEF123-_abcDEF123-_abcDEF1234'
    const link = remoteLink(token, 'https://example.org/app/?x=1#alt')
    expect(link).toBe(`https://example.org/app/#fernbedienung=${token}`)
    expect(remoteTokenFrom(new URL(link).hash)).toBe(token)
    expect(remoteTokenFrom('#schockrunde=K7M2QX')).toBeNull()
    expect(remoteTokenFrom('#fernbedienung=kurz')).toBeNull()
  })

  it('runs every command once and in order', () => {
    const list = [{ n: 1, a: 'next' }, { n: 2, a: 'black' }, { n: 3, a: 'explode' }, { n: 4, a: 'previous' }]
    expect(newCommands(list, 1)).toEqual({ actions: ['black', 'previous'], last: 4 })
    expect(newCommands(list, 4)).toEqual({ actions: [], last: 4 })
    expect(newCommands(null, 2)).toEqual({ actions: [], last: 2 })
  })
})
