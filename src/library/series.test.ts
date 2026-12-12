import { describe, expect, it } from 'vitest'
import { parseBackup, serializeBackup } from './library'
import { addStep, createSeries, moveStep, removeStep, seriesFromData, seriesOfEntry, stepLabel, updateStep } from './series'

describe('drill series', () => {
  it('adds, notes, moves and removes steps', () => {
    let s = { ...createSeries(1), title: 'Spielaufbau U13' }
    s = addStep(addStep(addStep(s, 'a', 2), 'b', 3), 'c', 4)
    expect(s.steps.map((x) => x.entryId)).toEqual(['a', 'b', 'c'])
    s = updateStep(s, s.steps[1].id, { note: 'erst mit Gegner' }, 5)
    s = moveStep(s, 1, -1, 6)
    expect(s.steps.map((x) => x.entryId)).toEqual(['b', 'a', 'c'])
    expect(s.steps[0].note).toBe('erst mit Gegner')
    expect(moveStep(s, 0, -1, 7)).toBe(s)
    s = removeStep(s, s.steps[2].id, 8)
    expect(s.steps.map((x) => x.entryId)).toEqual(['b', 'a'])
    expect(s.updatedAt).toBe(8)
  })

  it('finds the series of a drill with the step number', () => {
    const a = addStep(addStep({ ...createSeries(1), title: 'Spielaufbau' }, 'x', 1), 'y', 1)
    const b = addStep({ ...createSeries(1), title: '' }, 'y', 1)
    const found = seriesOfEntry([a, b], 'y')
    expect(found.map((f) => stepLabel(f.series, f.step))).toEqual(['Spielaufbau · Schritt 2/2', 'Reihe · Schritt 1/1'])
    expect(seriesOfEntry([a, b], 'z')).toEqual([])
  })

  it('reads stored series and drops broken steps', () => {
    expect(seriesFromData({ id: 's' })).toBeNull()
    expect(
      seriesFromData({ id: 's', title: 'T', steps: [{ id: '1', entryId: 'a' }, { id: 2 }, 'x'], createdAt: 1, updatedAt: 2 }),
    ).toEqual({ id: 's', title: 'T', description: '', steps: [{ id: '1', entryId: 'a', note: '' }], createdAt: 1, updatedAt: 2 })
  })

  it('travels with the backup', () => {
    const series = addStep({ ...createSeries(1), title: 'Pressing' }, 'a', 1)
    const backup = parseBackup(serializeBackup({ entries: [], sessions: [], teams: [], days: [], series: [series] }))
    expect(backup.series).toEqual([series])
    expect(parseBackup(serializeBackup({ entries: [], sessions: [], teams: [], days: [] })).series).toEqual([])
  })
})
