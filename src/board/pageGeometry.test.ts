import { describe, expect, it } from 'vitest'
import { emptyDrill } from '../model/serialize'
import { newPage } from './board'
import { PAPER_PX_PER_METER } from './elements'
import { drillBackground, pageAreas, pageField, pageFields, pagePxPerMeter } from './pageGeometry'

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

  it('places several pitches in their own cells, each with its color and line color', () => {
    const page = newPage({
      kind: 'pitches',
      layout: 'four',
      fields: [
        { fieldType: 'full', color: 'grass' },
        { fieldType: 'half', color: 'blue' },
        { fieldType: 'futsal', color: 'white', lineColor: '#111827' },
        { fieldType: 'penalty', color: 'black' },
      ],
    })
    const fields = pageFields(page)
    expect(fields).toHaveLength(4)
    expect(fields.map((f) => f.pitch.color)).toEqual(['grass', 'blue', 'white', 'black'])
    expect(fields[2].pitch.lineColor).toBe('#111827')
    expect(fields[0].pitch.lineColor).toBeUndefined()
    // Every field stays inside its cell, and the cells do not overlap.
    for (const f of fields) {
      expect(f.fit.x).toBeGreaterThanOrEqual(f.cell.x)
      expect(f.fit.y).toBeGreaterThanOrEqual(f.cell.y)
    }
    expect(fields[1].cell.x).toBeGreaterThan(fields[0].cell.x + fields[0].cell.width)
    expect(fields[2].cell.y).toBeGreaterThan(fields[0].cell.y + fields[0].cell.height)
  })

  it('turns fields upright in narrow cells and leaves room for notes on a tactics sheet', () => {
    const side = pageFields(newPage({ kind: 'pitches', layout: 'sideBySide', fields: [{ fieldType: 'full', color: 'grass' }, { fieldType: 'full', color: 'grass' }] }))
    expect(side.map((f) => f.orientation)).toEqual(['portrait', 'portrait'])
    const sheet = { kind: 'pitches' as const, layout: 'notes' as const, fields: [{ fieldType: 'full' as const, color: 'white' as const }] }
    const areas = pageAreas(sheet, 'portrait')
    expect(areas.header).toBeDefined()
    expect(areas.notes!.y).toBeGreaterThan(areas.header!.y + areas.header!.height)
    expect(areas.cells[0].y).toBeGreaterThan(areas.notes!.y + areas.notes!.height)
    expect(pageField(newPage(sheet, 'portrait'))!.orientation).toBe('landscape')
  })
})
