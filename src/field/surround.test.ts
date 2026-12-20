import { describe, expect, it } from 'vitest'
import { fieldSize, getViewport } from './dimensions'
import { boardLayout, boardSlot, boardStrips, parseSurround, readableRotation, surroundGap, trackBands } from './surround'
import { parsePitchStyle } from '../model/serialize'

const size = fieldSize('full')
const viewport = getViewport('full')

describe('pitch surround', () => {
  it('keeps the track out of the playing area and inside the view', () => {
    const gap = surroundGap(viewport, size)
    expect(gap).toBeGreaterThan(0)
    const bands = trackBands(viewport, size, gap)
    expect(bands).toHaveLength(4)
    for (const b of bands) {
      expect(b.x).toBeGreaterThanOrEqual(viewport.x - 1e-9)
      expect(b.y).toBeGreaterThanOrEqual(viewport.y - 1e-9)
      expect(b.x + b.width).toBeLessThanOrEqual(viewport.x + viewport.width + 1e-9)
      expect(b.y + b.height).toBeLessThanOrEqual(viewport.y + viewport.height + 1e-9)
      // No band reaches into the field plus gap
      const overlapX = Math.min(b.x + b.width, size.length + gap) - Math.max(b.x, -gap)
      const overlapY = Math.min(b.y + b.height, size.width + gap) - Math.max(b.y, -gap)
      expect(overlapX <= 1e-9 || overlapY <= 1e-9).toBe(true)
    }
  })

  it('puts boards on all four sides of the big pitch, inside the run-off', () => {
    const { offset, depth } = boardLayout(viewport, size)
    const strips = boardStrips(viewport, size, offset, depth, boardSlot(depth, 'SC MAUTERN', true))
    expect(strips.map((s) => s.rotation)).toEqual([0, 0, 90, -90])
    for (const s of strips) {
      expect(s.rect.y).toBeGreaterThanOrEqual(viewport.y - 1e-9)
      expect(s.rect.x).toBeGreaterThanOrEqual(viewport.x - 1e-9)
      expect(s.slots.length).toBeGreaterThan(0)
    }
  })

  it('turns labels so they never stand on their head', () => {
    expect(readableRotation(0, 0)).toBe(0)
    expect(readableRotation(0, 180)).toBe(180)
    expect(readableRotation(90, 0)).toBe(90)
    expect(readableRotation(-90, 0)).toBe(-90)
    expect(readableRotation(90, 90)).toBe(90)
    expect(readableRotation(-90, 90)).toBe(90)
  })

  it('reads and checks the surround from a file', () => {
    expect(parseSurround({ kind: 'boards', text: 'SC Mautern', crest: 'pic1' })).toEqual({ kind: 'boards', text: 'SC Mautern', crest: 'pic1' })
    expect(parseSurround({ kind: 'track', text: 'x' })).toEqual({ kind: 'track' })
    expect(parseSurround({ kind: 'wall' })).toBeUndefined()
    expect(parseSurround({ kind: 'boards', text: 'x'.repeat(80) })?.text).toHaveLength(40)
    const style = parsePitchStyle({ color: 'grassPro', grid: 'none', surround: { kind: 'boards', text: 'FC' } })
    expect(style.surround).toEqual({ kind: 'boards', text: 'FC' })
    expect(parsePitchStyle({ color: 'grassPro', grid: 'none' }).surround).toBeUndefined()
  })

  it('keeps text color and rounded corners, drops invalid or default values', () => {
    expect(parseSurround({ kind: 'boards', text: 'Fetzenlaberl.com', textColor: '#a3e635', rounded: true })).toEqual({ kind: 'boards', text: 'Fetzenlaberl.com', textColor: '#a3e635', rounded: true })
    expect(parseSurround({ kind: 'boards', textColor: 'red', rounded: 1 })).toEqual({ kind: 'boards' })
    expect(parseSurround({ kind: 'boards', textColor: '#F8FAFC' })).toEqual({ kind: 'boards' })
    expect(parseSurround({ kind: 'stadium', text: 'FC', textColor: '#facc15', rounded: true })).toEqual({ kind: 'stadium', text: 'FC', textColor: '#facc15' })
    expect(parseSurround({ kind: 'track', textColor: '#facc15' })).toEqual({ kind: 'track' })
  })
})
