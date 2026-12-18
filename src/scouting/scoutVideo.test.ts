import { describe, expect, it } from 'vitest'
import { createScout, scoutFromData } from './scout'
import { agoText, appendSentence, cleanUrl, parseTime, staleScouts, timeText, videoLink, videosFrom } from './scoutVideo'

describe('Spieler im Fokus phase 6', () => {
  it('reads and writes moments of a video', () => {
    expect(parseTime('12:34')).toBe(754)
    expect(parseTime('1:02:03')).toBe(3723)
    expect(parseTime('95')).toBe(95)
    expect(parseTime('95s')).toBe(95)
    expect(parseTime('')).toBeNull()
    expect(parseTime('12:75')).toBeNull()
    expect(parseTime('abc')).toBeNull()
    expect(timeText(754)).toBe('12:34')
    expect(timeText(3723)).toBe('1:02:03')
  })

  it('opens videos at the moment', () => {
    expect(cleanUrl('youtu.be/abc')).toBe('https://youtu.be/abc')
    expect(cleanUrl('javascript:alert(1)')).toBeNull()
    expect(cleanUrl('ftp://x.at/v')).toBeNull()
    expect(videoLink({ url: 'https://www.youtube.com/watch?v=abc', at: 754 })).toBe('https://www.youtube.com/watch?v=abc&t=754s')
    expect(videoLink({ url: 'https://youtu.be/abc', at: 60 })).toBe('https://youtu.be/abc?t=60s')
    expect(videoLink({ url: 'https://vimeo.com/123', at: 60 })).toBe('https://vimeo.com/123#t=60s')
    expect(videoLink({ url: 'https://cloud.example.at/spiel.mp4', at: 60 })).toBe('https://cloud.example.at/spiel.mp4#t=60')
    expect(videoLink({ url: 'https://youtu.be/abc', at: null })).toBe('https://youtu.be/abc')
    expect(videosFrom([{ url: 'youtu.be/x', at: 30, label: ' Tor ' }, { url: 'javascript:1' }, 'x', { url: 'https://a.at/v', at: -2 }])).toEqual([
      { url: 'https://youtu.be/x', at: 30, label: 'Tor' },
      { url: 'https://a.at/v', at: null, label: '' },
    ])
  })

  it('keeps videos in a report when loading', () => {
    const p = { ...createScout('s1', 1), name: 'Max', reports: [{ id: 'r', date: '2026-12-01', match: '', minutes: null, position: null, mark: 3, areas: {}, notes: '', observer: '', videos: [{ url: 'https://youtu.be/x', at: 5, label: '' }] }] }
    const back = scoutFromData(JSON.parse(JSON.stringify(p)))
    expect(back?.reports?.[0].videos).toEqual([{ url: 'https://youtu.be/x', at: 5, label: '' }])
    expect(scoutFromData({ ...p, reports: [{ ...p.reports[0], videos: undefined }] })?.reports?.[0].videos).toBeUndefined()
  })

  it('lists players nobody watched for a long time', () => {
    const day = Date.UTC(2026, 9, 1)
    const base = { ...createScout('a', day), name: 'Anna' }
    const seen = (id: string, name: string, date: string) => ({ ...createScout(id, day), name, reports: [{ id: `r${id}`, date, match: '', minutes: null, position: null, mark: 0, areas: {}, notes: '', observer: '' }] })
    const players = [
      base,
      seen('b', 'Ben', '2026-12-10'),
      seen('c', 'Cem', '2026-10-20'),
      { ...seen('d', 'Dora', '2026-09-01'), status: 'dropped' as const },
      { ...seen('e', 'Emil', '2026-09-01'), visits: [{ id: 'v', date: '2026-12-20', time: '', match: '', place: '', notes: '' }] },
    ]
    expect(staleScouts(players, '2026-12-18', 6).map((s) => [s.player.name, s.last, s.days])).toEqual([
      ['Anna', null, 78],
      ['Cem', '2026-10-20', 59],
    ])
    expect(staleScouts(players, '2026-12-18', 12).map((s) => s.player.name)).toEqual([])
    expect(agoText(59)).toBe('vor 8 Wochen')
    expect(agoText(1)).toBe('vor 1 Tag')
  })

  it('adds dictated sentences', () => {
    expect(appendSentence('', 'starker linker Fuß')).toBe('Starker linker Fuß.')
    expect(appendSentence('Schnell.', 'gutes Kopfballspiel!')).toBe('Schnell. Gutes Kopfballspiel!')
    expect(appendSentence('x', '  ')).toBe('x')
  })
})
