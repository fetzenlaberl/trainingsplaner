import { describe, expect, it } from 'vitest'
import { PITCH } from './dimensions'
import { cleanFunctional, cleanTweaks, marksAlpha, funnelLook, FUNNEL_DEFAULTS, FUNNEL_PRESETS, funnelSizes, hasMarks, marksLayout, marksRange } from './pitchMarks'

describe('pitch marks', () => {
  it('is only available on the big pitch and the half pitches', () => {
    expect(marksRange('full')).toEqual({ x0: 0, x1: PITCH.length })
    expect(marksRange('half')).toEqual({ x0: 0, x1: PITCH.length / 2 })
    expect(marksRange('halfRight')).toEqual({ x0: PITCH.length / 2, x1: PITCH.length })
    expect(marksRange('futsal')).toBeNull()
    expect(marksLayout({ pressLines: true }, 'penalty').lines).toEqual([])
  })

  it('knows whether anything is on', () => {
    expect(hasMarks(undefined)).toBe(false)
    expect(hasMarks({ dir: 'left' })).toBe(false)
    expect(hasMarks({ funnel: 'wide' })).toBe(true)
  })

  it('puts the three lines at the thirds and the middle, red in the attack', () => {
    const { lines } = marksLayout({ pressLines: true }, 'full')
    expect(lines.map((l) => l.points[0])).toEqual([(2 * PITCH.length) / 3, PITCH.length / 2, PITCH.length / 3])
    expect(lines.map((l) => l.color)).toEqual(['#eb3b3b', '#f2c94c', '#22c55e'])
    const left = marksLayout({ pressLines: true, dir: 'left' }, 'full').lines
    expect(left[0].points[0]).toBeCloseTo(PITCH.length / 3)
    expect(left[2].points[0]).toBeCloseTo((2 * PITCH.length) / 3)
  })

  it('numbers the zones from the attacking third', () => {
    const { areas, labels } = marksLayout({ pressZones: true }, 'full')
    expect(areas).toHaveLength(3)
    expect(labels.map((l) => l.text)).toEqual(['Pressingzone 3', 'Pressingzone 2', 'Pressingzone 1'])
    expect(labels[2].x).toBeGreaterThan(labels[0].x)
    const left = marksLayout({ pressZones: true, dir: 'left' }, 'full').labels
    expect(left[2].x).toBeLessThan(left[0].x)
  })

  it('draws the funnel as a trapezoid or two wedges, narrow at the own penalty area', () => {
    const center = marksLayout({ funnel: 'center' }, 'full').areas
    expect(center).toHaveLength(1)
    expect(center[0].points).toHaveLength(8)
    const xs = center[0].points.filter((_, i) => i % 2 === 0)
    expect(Math.min(...xs)).toBeCloseTo(PITCH.penaltyAreaDepth)
    expect(Math.max(...xs)).toBeCloseTo(PITCH.length / 3)
    expect(marksLayout({ funnel: 'wide' }, 'full').areas).toHaveLength(2)
  })

  it('keeps everything on the pitch', () => {
    for (const fieldType of ['full', 'half', 'halfRight'] as const) {
      for (const dir of ['right', 'left'] as const) {
        const layout = marksLayout({ dir, pressLines: true, pressZones: true, funnel: 'center' }, fieldType)
        const all = [...layout.areas.map((a) => a.points), ...layout.lines.map((l) => l.points)].flat()
        expect(all.every((v) => v >= 0 && v <= PITCH.length)).toBe(true)
      }
    }
  })

  it('sets the funnel depth, end and width, kept in range', () => {
    expect(funnelSizes({})).toEqual(FUNNEL_DEFAULTS)
    expect(funnelSizes({ funnelDepth: 1000, funnelEnd: 99, funnelWidth: 1 })).toEqual({ depth: PITCH.length, end: 30, width: 2 })
    expect(funnelSizes({ funnelDepth: 10, funnelEnd: 20 }).end).toBe(9)
    const [area] = marksLayout({ funnel: 'center', funnelDepth: PITCH.length / 2, funnelEnd: 0, funnelWidth: PITCH.goalWidth }, 'full').areas
    expect(area.points).toEqual([PITCH.length / 2, 0, PITCH.length / 2, PITCH.width, 0, PITCH.width / 2 + PITCH.goalWidth / 2, 0, PITCH.width / 2 - PITCH.goalWidth / 2])
    const [left] = marksLayout({ dir: 'left', funnel: 'center', funnelDepth: 20, funnelEnd: 0 }, 'full').areas
    expect(left.points[0]).toBe(PITCH.length - 20)
    expect(left.points[4]).toBe(PITCH.length)
  })

  it('offers the corner presets with 5 and 16 m beside each post', () => {
    const corner = FUNNEL_PRESETS.filter((p) => p.label.startsWith('Ecke'))
    expect(corner.map((p) => (p.width - PITCH.goalWidth) / 2)).toEqual([5, 16])
    expect(corner.every((p) => p.end === 0)).toBe(true)
  })

  it('has a funnel from the halfway line to the goal area', () => {
    const preset = FUNNEL_PRESETS.find((p) => p.label === 'Mittellinie bis 5-m-Raum')
    expect(preset).toEqual({ label: 'Mittellinie bis 5-m-Raum', depth: PITCH.length / 2, end: PITCH.goalAreaDepth, width: PITCH.goalAreaWidth })
  })

  it('colors the funnel and sets its opacity, with sane fallbacks', () => {
    expect(funnelLook({})).toEqual({ color: '#f59e0b', alpha: 0.5 })
    expect(funnelLook({ funnelColor: 'red', funnelAlpha: 5 })).toEqual({ color: '#f59e0b', alpha: 1 })
    const [area] = marksLayout({ funnel: 'center', funnelColor: '#2f80ed', funnelAlpha: 0.25 }, 'full').areas
    expect(area).toMatchObject({ color: '#2f80ed', opacity: 0.25 })
  })

  it('lays the half-spaces between the penalty and goal area sides over the visible length', () => {
    const { areas } = marksLayout({ halfSpaces: true }, 'full')
    expect(areas).toHaveLength(2)
    const mid = PITCH.width / 2
    expect(areas[0].points).toEqual([0, mid - PITCH.penaltyAreaWidth / 2, PITCH.length, mid - PITCH.penaltyAreaWidth / 2, PITCH.length, mid - PITCH.goalAreaWidth / 2, 0, mid - PITCH.goalAreaWidth / 2])
    const half = marksLayout({ halfSpaces: true }, 'half').areas[0].points
    expect(Math.max(...half.filter((_, i) => i % 2 === 0))).toBe(PITCH.length / 2)
  })

  it('colors the ball side and the far side', () => {
    const { areas, labels } = marksLayout({ ballSide: 'top' }, 'full')
    expect(areas.map((a) => a.color)).toEqual(['#eb3b3b', '#2f80ed'])
    expect(labels.map((l) => l.text)).toEqual(['Ballnah', 'Ballfern'])
    expect(labels[0].y).toBeLessThan(PITCH.width / 2)
    expect(marksLayout({ ballSide: 'bottom' }, 'full').labels[0].y).toBeGreaterThan(PITCH.width / 2)
  })

  it('places the functional zones at the attacked goal, mirrored for the other direction', () => {
    const zones = ['zone14', 'golden', 'cutback', 'red', 'rest'] as const
    for (const zone of zones) {
      const right = marksLayout({ functional: [zone] }, 'full').areas
      const left = marksLayout({ functional: [zone], dir: 'left' }, 'full').areas
      expect(right.length).toBeGreaterThan(0)
      expect(left.map((a) => a.points.filter((_, i) => i % 2 === 0).map((v) => PITCH.length - v).sort((p, q) => p - q))).toEqual(
        right.map((a) => a.points.filter((_, i) => i % 2 === 0).sort((p, q) => p - q)),
      )
    }
    const [zone14] = marksLayout({ functional: ['zone14'] }, 'full').areas
    expect(Math.max(...zone14.points.filter((_, i) => i % 2 === 0))).toBeCloseTo(PITCH.length - PITCH.penaltyAreaDepth)
  })

  it('cleans the zone list and the opacity', () => {
    expect(cleanFunctional(['rest', 'x', 'zone14', 'rest'])).toEqual(['zone14', 'rest'])
    expect(cleanFunctional('zone14')).toEqual([])
    expect(marksAlpha({})).toBe(0.5)
    expect(marksAlpha({ alpha: 0 })).toBe(0.1)
    expect(marksAlpha({ alpha: 3 })).toBe(1)
    const [zone] = marksLayout({ pressZones: true, alpha: 0.25 }, 'full').areas
    expect(zone.opacity).toBe(0.25)
  })
})

describe('mark labels with own text and place', () => {
  it('keeps the labels of neighbouring pressing lines apart', () => {
    const labels = marksLayout({ pressLines: true }, 'half').labels
    expect(new Set(labels.map((l) => l.y)).size).toBe(3)
  })

  it('applies own text and shift to a label', () => {
    const usual = marksLayout({ pressZones: true }, 'full').labels.find((l) => l.id === 'zone1')!
    const own = marksLayout({ pressZones: true, tweaks: { zone1: { text: 'Hoch pressen', dx: -3, dy: 2 } } }, 'full').labels.find((l) => l.id === 'zone1')!
    expect(own.text).toBe('Hoch pressen')
    expect(own.x).toBeCloseTo(usual.x - 3)
    expect(own.y).toBeCloseTo(usual.y + 2)
  })

  it('cleans tweaks: unknown labels, empty values and outliers drop out', () => {
    expect(cleanTweaks({ zone1: { text: '  Press  ', dx: 99, dy: 0 }, nope: { text: 'x' }, line1: {} })).toEqual({ zone1: { text: 'Press', dx: 60 } })
    expect(cleanTweaks(undefined)).toBeUndefined()
  })
})

describe('moving marks and line thickness', () => {
  it('moves a line without its label, and the label on its own', () => {
    const usual = marksLayout({ pressLines: true }, 'full')
    const own = marksLayout({ pressLines: true, tweaks: { line1: { mx: 4, my: 1 } } }, 'full')
    expect(own.lines[0].points[0]).toBeCloseTo(usual.lines[0].points[0] + 4)
    expect(own.lines[0].points[3]).toBeCloseTo(usual.lines[0].points[3] + 1)
    expect(own.labels[0].x).toBeCloseTo(usual.labels[0].x)
    expect(own.lines[1]).toEqual(usual.lines[1])
    const label = marksLayout({ pressLines: true, tweaks: { line1: { dx: 3 } } }, 'full')
    expect(label.labels[0].x).toBeCloseTo(usual.labels[0].x + 3)
    expect(label.lines[0].points).toEqual(usual.lines[0].points)
  })

  it('keeps the kind of line only when it differs from the usual one', () => {
    const t = cleanTweaks({ line1: { s: 'dotted', w: 2 }, line2: { s: 'dashed' }, zone14: { s: 'solid', w: 4 }, red: { s: 'dashed' } })!
    expect(t.line1).toEqual({ s: 'dotted', w: 2 })
    expect(t.line2).toBeUndefined()
    expect(t.zone14).toEqual({ w: 4 })
    expect(t.red).toEqual({ s: 'dashed' })
    expect(marksLayout({ pressLines: true, tweaks: t }, 'full').lines[0].stroke).toBe('dotted')
  })

  it('colors, hides and resizes marks and labels, with thick lines', () => {
    const t = cleanTweaks({ line1: { c: '#2F80ED', w: 12, ls: 2, lh: true }, line2: { c: 'blue', w: 5, ls: 1, lh: false }, near: { c: '#ffffff', ls: 9 } })!
    expect(t.line1).toEqual({ c: '#2f80ed', w: 12, ls: 2, lh: true })
    expect(t.line2).toBeUndefined()
    expect(t.near).toEqual({ ls: 3 })
    const layout = marksLayout({ pressLines: true, tweaks: t }, 'full')
    expect(layout.lines[0]).toMatchObject({ color: '#2f80ed', weight: 12 })
    expect(layout.labels.find((l) => l.id === 'line1')).toBeUndefined()
    expect(layout.labels.find((l) => l.id === 'line2')).toBeDefined()
    const big = marksLayout({ pressLines: true, tweaks: { line2: { ls: 2 } } }, 'full').labels.find((l) => l.id === 'line2')!
    expect(big.size).toBeCloseTo(6.4)
  })

  it('moves a zone and gives it an outline', () => {
    const usual = marksLayout({ functional: ['zone14'] }, 'full').areas[0]
    const own = marksLayout({ functional: ['zone14'], tweaks: { zone14: { mx: -5, w: 1.5 } } }, 'full').areas[0]
    expect(own.points[0]).toBeCloseTo(usual.points[0] - 5)
    expect(own.weight).toBe(1.5)
    expect(usual.weight).toBeUndefined()
  })

  it('moves the funnel', () => {
    const usual = marksLayout({ funnel: 'center' }, 'full').areas[0]
    const own = marksLayout({ funnel: 'center', tweaks: { funnel: { my: 2 } } }, 'full').areas[0]
    expect(own.points[1]).toBeCloseTo(usual.points[1] + 2)
  })

  it('cleans shifts and thickness: usual thickness and odd values drop out', () => {
    expect(cleanTweaks({ line1: { mx: 2, w: 1 }, zone14: { w: 1.5 }, half1: { w: 5 }, near: { mx: 5, w: 2.5 } })).toEqual({ line1: { mx: 2 }, zone14: { w: 1.5 } })
    expect(cleanTweaks({ line2: { w: 0 } })).toEqual({ line2: { w: 0 } })
    expect(cleanTweaks({ funnel: { my: 99 } })).toEqual({ funnel: { my: 60 } })
  })
})
