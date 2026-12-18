import { describe, expect, it } from 'vitest'
import { newsParts, newsStamp } from './tipNews'

describe('newsParts', () => {
  it('makes web addresses clickable and keeps trailing punctuation outside', () => {
    expect(newsParts('Gruppe: https://chat.whatsapp.com/abc123, bitte beitreten.')).toEqual([
      { text: 'Gruppe: ' },
      { text: 'https://chat.whatsapp.com/abc123', href: 'https://chat.whatsapp.com/abc123' },
      { text: ',' },
      { text: ' bitte beitreten.' },
    ])
  })
  it('adds https:// to addresses without it', () => {
    expect(newsParts('chat.whatsapp.com/xyz')[0].href).toBe('https://chat.whatsapp.com/xyz')
    expect(newsParts('www.beispiel.at')[0].href).toBe('https://www.beispiel.at')
  })
  it('never links other schemes', () => {
    expect(newsParts('javascript:alert(1)').every((p) => !p.href)).toBe(true)
  })
  it('changes the stamp with the text', () => {
    expect(newsStamp('a')).not.toBe(newsStamp('b'))
  })
})

describe('news in the tip game', () => {
  it('travels to fellow players and survives loading', async () => {
    const { createTipGame, tipGameFromData } = await import('./tipGame')
    const { publicGameData } = await import('./online')
    const game = { ...createTipGame('g1', 0, '2026'), news: '  Gruppe: https://wa.me/1  ' }
    expect(publicGameData(game).news).toBe('Gruppe: https://wa.me/1')
    expect(tipGameFromData(JSON.parse(JSON.stringify(game)))?.news).toBe('Gruppe: https://wa.me/1')
    expect(publicGameData({ ...game, news: ' ' })).not.toHaveProperty('news')
  })
})
