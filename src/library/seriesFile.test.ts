import { describe, expect, it } from 'vitest'
import { emptyDrill } from '../model/serialize'
import { createEntry } from './library'
import { addStep, createSeries, updateStep } from './series'
import { libraryForSeries, parseSeriesFile, seriesFromFile, SeriesFileError, seriesToFile } from './seriesFile'

let n = 0
const newEntry: typeof createEntry = (drill, thumbnail, now) => ({ ...createEntry(drill, thumbnail, now), id: `new${++n}` })

describe('drill series file', () => {
  const juggling = { ...createEntry({ ...emptyDrill(), title: 'Jonglieren' }, 'thumb', 1), id: 'e1' }
  const passes = { ...createEntry({ ...emptyDrill(), title: 'Wandpässe' }, null, 1), id: 'e2' }
  let series = { ...createSeries(1), title: 'Ballgefühl', description: 'vom Leichten zum Schweren' }
  series = addStep(addStep(addStep(addStep(series, 'e1', 1), 'e2', 1), 'gone', 1), 'e1', 1)
  series = updateStep(series, series.steps[1].id, { note: 'erst mit Gegner' }, 1)

  it('writes the series with each drill once, without missing drills', () => {
    const data = JSON.parse(seriesToFile(series, [juggling, passes]))
    expect(data).toMatchObject({ format: 'trainingsplaner-reihe', version: 1, series: { title: 'Ballgefühl', description: 'vom Leichten zum Schweren' } })
    expect(data.drills.map((d: { id: string }) => d.id)).toEqual(['e1', 'e2'])
    expect(data.series.steps).toEqual([
      { drill: 0, note: '' },
      { drill: 1, note: 'erst mit Gegner' },
      { drill: 0, note: '' },
    ])
  })

  it('reads a file back and rejects others', () => {
    const file = parseSeriesFile(seriesToFile(series, [juggling, passes]))
    expect(file.title).toBe('Ballgefühl')
    expect(file.drills.map((d) => d.drill.title)).toEqual(['Jonglieren', 'Wandpässe'])
    expect(file.steps.map((s) => s.drill)).toEqual([0, 1, 0])
    expect(() => parseSeriesFile('{')).toThrow(SeriesFileError)
    expect(() => parseSeriesFile('{"format":"trainingsplaner-heimprogramm"}')).toThrow('keine Übungsreihe')
    expect(() => parseSeriesFile('{"format":"trainingsplaner-reihe","version":2}')).toThrow('neueren Version')
    // A broken drill is left out with its steps.
    const broken = JSON.parse(seriesToFile(series, [juggling, passes]))
    broken.drills[1].drill = 'kaputt'
    expect(parseSeriesFile(JSON.stringify(broken)).steps.map((s) => s.drill)).toEqual([0, 0])
  })

  it('uses drills already in the library and adds the others', () => {
    const file = parseSeriesFile(seriesToFile(series, [juggling, passes]))
    const known = libraryForSeries(file, [{ ...juggling, id: 'mine' }], 5, newEntry)
    expect(known.ids[0]).toBe('mine')
    expect(known.added.map((e) => e.drill.title)).toEqual(['Wandpässe'])
    expect(known.ids[1]).toBe(known.added[0].id)
    const imported = seriesFromFile(file, known.ids, 5)
    expect(imported).toMatchObject({ title: 'Ballgefühl', createdAt: 5 })
    expect(imported.steps.map((s) => [s.entryId, s.note])).toEqual([
      ['mine', ''],
      [known.added[0].id, 'erst mit Gegner'],
      ['mine', ''],
    ])
  })
})
