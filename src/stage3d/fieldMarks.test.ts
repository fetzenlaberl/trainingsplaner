import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { fieldSize, type FieldType } from '../field/dimensions'
import { DEFAULT_PITCH_STYLE, type PitchStyle } from '../field/pitchStyle'
import { fieldLayout } from './field'
import { fieldMarkLabels, fieldMarks } from './fieldMarks'

/** Bounds (x1, x2, y1, y2 on the field) of the areas and lines, without labels (these need a canvas). */
function marks(style: Partial<PitchStyle>, type: FieldType = 'full') {
  const group = fieldMarks(type, { ...DEFAULT_PITCH_STYLE, ...style }, fieldSize(type, style.area), false)
  const meshes = group.children as THREE.Mesh[]
  const bounds = (m: THREE.Mesh) => {
    const b = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position as THREE.BufferAttribute)
    return [b.min.x, b.max.x, b.min.z, b.max.z].map((v) => Math.round(v * 10) / 10)
  }
  const isLine = (m: THREE.Mesh) => m.position.y === 0.007
  return { areas: meshes.filter((m) => !isLine(m)).map(bounds), lines: meshes.filter(isLine).map(bounds) }
}

describe('marks on the 3D turf', () => {
  it('is empty without marks', () => {
    expect(marks({})).toEqual({ areas: [], lines: [] })
  })

  it('draws a plain grid as lines at the thirds', () => {
    expect(marks({ grid: 'thirds' })).toEqual({ areas: [], lines: [[34.9, 70.1, 0, 68]] })
  })

  it('draws a colored grid as areas', () => {
    expect(marks({ grid: 'pressThirds' }).areas).toEqual([[0, 35, 0, 68], [35, 70, 0, 68], [70, 105, 0, 68]])
    expect(marks({ grid: 'zones18' }).areas).toHaveLength(18)
  })

  it('stretches a grid to a small field', () => {
    expect(marks({ grid: 'pressThirds' }, 'futsal').areas[2]).toEqual([26.7, 40, 0, 20])
  })

  it('puts the funnel in front of the own goal', () => {
    expect(marks({ marks: { funnel: 'center' } }).areas).toEqual([[16.5, 35, 0, 68]])
    expect(marks({ marks: { funnel: 'center', dir: 'left' } }).areas).toEqual([[70, 88.5, 0, 68]])
    expect(marks({ marks: { funnel: 'wide' } }).areas).toHaveLength(2)
  })

  it('lays the half-spaces along the visible part', () => {
    expect(marks({ marks: { halfSpaces: true } }).areas).toEqual([[0, 105, 13.8, 24.8], [0, 105, 43.2, 54.2]])
    expect(marks({ marks: { halfSpaces: true } }, 'halfRight').areas[0].slice(0, 2)).toEqual([52.5, 105])
  })

  it('draws pressing zones and lines in both directions', () => {
    const right = marks({ marks: { pressZones: true, pressLines: true } })
    expect(right.areas).toEqual([[0, 35, 0, 68], [35, 70, 0, 68], [70, 105, 0, 68]])
    expect(right.lines.map((l) => (l[0] + l[1]) / 2)).toEqual([70, 52.5, 35].map((x) => expect.closeTo(x, 0)))
    const left = marks({ marks: { pressZones: true, pressLines: true, dir: 'left' } })
    expect(left.areas[0]).toEqual([70, 105, 0, 68])
    expect((left.lines[0][0] + left.lines[0][1]) / 2).toBeCloseTo(35, 0)
  })

  it('turns the functional zones with the attacking direction', () => {
    expect(marks({ marks: { functional: ['zone14'] } }).areas).toEqual([[72, 88.5, 24, 44]])
    expect(marks({ marks: { functional: ['zone14'], dir: 'left' } }).areas).toEqual([[16.5, 33, 24, 44]])
    expect(marks({ marks: { functional: ['cutback', 'red'] } }).areas).toHaveLength(4)
  })

  it('keeps own shifts and outlines', () => {
    const m = marks({ marks: { functional: ['zone14'], tweaks: { zone14: { mx: 3, my: -2, w: 1 } } } })
    expect(m.areas).toEqual([[75, 91.5, 22, 42]])
    expect(m.lines).toHaveLength(1)
  })

  it('shows retreat lines on the big pitch only, and no pressing marks on small fields', () => {
    expect(marks({ retreatLines: true }).lines).toEqual([[21.9, 83.1, 0, 68]])
    expect(marks({ retreatLines: true, marks: { pressZones: true } }, 'futsal')).toEqual({ areas: [], lines: [] })
    expect(marks({ retreatLines: true }, 'empty').lines).toEqual([])
  })

  it('counts own zone numbers like the flat view, also upright', () => {
    const labels = (orientation: 'landscape' | 'portrait') =>
      fieldMarkLabels('full', { ...DEFAULT_PITCH_STYLE, orientation, grid: 'thirds', gridLabelStyle: { kind: 'numbers', position: 'center', size: 'medium' } }, fieldSize('full'))
    const one = (o: 'landscape' | 'portrait') => labels(o).find((l) => l.text === '1')!
    expect(one('landscape').x).toBeLessThan(35)
    expect(one('portrait').x).toBeGreaterThan(70)
    expect(labels('portrait')).toHaveLength(3)
  })

  it('uses the size of the flat field for an empty field', () => {
    expect(fieldLayout('empty', undefined)).toMatchObject({ L: 105, W: 68, goals: [] })
  })
})
