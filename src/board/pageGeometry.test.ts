import { describe, expect, it } from 'vitest'
import { emptyDrill } from '../model/serialize'
import { newPage } from './board'
import { PAPER_PX_PER_METER } from './elements'
import { drillBackground, pageField, pagePxPerMeter } from './pageGeometry'

describe('page geometry', () => {
  it('measures meters on pitch pages and uses a fixed scale on paper', () => {
    expect(pagePxPerMeter(newPage({ kind: 'grid' }))).toBe(PAPER_PX_PER_METER)
    // The full pitch with its margin fills the page width minus the page margin.
    const ppm = pagePxPerMeter(newPage({ kind: 'pitch', fieldType: 'full', color: 'grass' }))
    expect(ppm).toBeGreaterThan(12)
    expect(ppm).toBeLessThan(1500 / 105)
  })

  it('copies one scene of a drill as background', () => {
    const drill = emptyDrill()
    drill.title = 'Rondo'
    drill.scenes = [drill.scenes[0], { ...drill.scenes[0], caption: 'Zwei' }]
    const bg = drillBackground(drill, 1)
    expect(bg).toMatchObject({ kind: 'drill', title: 'Rondo · Szene 2' })
    const field = pageField(newPage(bg))!
    expect(field.scene?.caption).toBe('Zwei')
    expect(pageField(newPage({ kind: 'drill', title: 'kaputt', file: '{' }))).toBeNull()
  })
})
