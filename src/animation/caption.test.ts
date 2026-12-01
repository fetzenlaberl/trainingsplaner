import { describe, expect, it } from 'vitest'
import type { Scene } from '../model/types'
import { captionAt, captionBand, cleanCaption, MAX_CAPTION_LENGTH, wrapCaption } from './caption'

const scene = (durationMs: number, caption?: string): Scene => ({ durationMs, items: [], lines: [], zones: [], ...(caption ? { caption } : {}) })

/** Every character is 10 px wide. */
const measure = (s: string) => s.length * 10

describe('scene captions', () => {
  it('keep one line without extra spaces and at most 200 characters', () => {
    expect(cleanCaption('  1. Pass\\n  in die   Tiefe ')).toBe('1. Pass\\n in die Tiefe')
    expect(cleanCaption('1. Pass\n  in die   Tiefe ')).toBe('1. Pass in die Tiefe')
    expect(cleanCaption('x'.repeat(300))).toHaveLength(MAX_CAPTION_LENGTH)
  })

  it('change with the scene being played, and show the selected scene when nothing plays', () => {
    const scenes = [scene(1000, 'Aufbau'), scene(2000), scene(1000, 'Abschluss')]
    expect(captionAt(scenes, 2, null)).toBe('Abschluss')
    expect(captionAt(scenes, 2, 0)).toBe('Aufbau')
    expect(captionAt(scenes, 0, 999)).toBe('Aufbau')
    expect(captionAt(scenes, 0, 1000)).toBe('')
    expect(captionAt(scenes, 0, 2999)).toBe('')
    expect(captionAt(scenes, 0, 3000)).toBe('Abschluss')
    expect(captionAt(scenes, 0, 99999)).toBe('Abschluss')
  })

  it('wrap into two lines and end longer captions with an ellipsis', () => {
    expect(wrapCaption('Pass in die Tiefe', 200, measure)).toEqual(['Pass in die Tiefe'])
    expect(wrapCaption('Pass in die Tiefe', 110, measure)).toEqual(['Pass in die', 'Tiefe'])
    const long = wrapCaption('eins zwei drei vier fünf sechs sieben', 100, measure)
    expect(long).toHaveLength(2)
    expect(long[1].endsWith('…')).toBe(true)
    expect(long.every((line) => measure(line) <= 100)).toBe(true)
  })

  it('make a band only when there is a caption, higher for two lines', () => {
    expect(captionBand('', 800, 500, measure)).toBeNull()
    const one = captionBand('kurz', 800, 500, measure)!
    const two = captionBand('ein ziemlich langer Text, der ganz sicher nicht in eine einzige Zeile passt, weil er so lang ist', 800, 500, measure)!
    expect(one.lines).toHaveLength(1)
    expect(two.lines).toHaveLength(2)
    expect(two.height).toBeGreaterThan(one.height)
  })
})
