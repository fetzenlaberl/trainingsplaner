import { beforeEach, describe, expect, it } from 'vitest'
import type { Item, Line, Scene } from '../model/types'
import { useDrillStore } from './drillStore'

const item = (id: string, type: Item['type'], x: number, y: number): Item => ({ id, type, x, y, rotation: 0, size: 1, shape: 'circle', color: '#dc2626', label: '', name: '', highlight: false })
const pass = (id: string, from: [number, number], to: [number, number]): Line => ({
  id, type: 'pass', step: null, points: [{ x: from[0], y: from[1] }, { x: to[0], y: to[1] }], smooth: false, color: '#fff', pattern: 'solid', weight: 'medium',
})
const drawn: Scene = { durationMs: 2000, caption: 'Hallo', items: [item('ball', 'ball', 11, 10)], lines: [pass('2', [29, 10], [40, 30]), pass('1', [11, 10], [29, 10])], zones: [] }
const store = () => useDrillStore.getState()

describe('arrows without numbers that join', () => {
  beforeEach(() => useDrillStore.setState({ scenes: [drawn], sceneIndex: 0, past: [], future: [] }))

  it('get their numbers in one undo step', () => {
    store().numberJoinedLines()
    expect(store().scenes[0].lines.map((l) => [l.id, l.step])).toEqual([['2', 2], ['1', 1]])
    // numbered now: nothing left to do
    const { scenes } = store()
    store().numberJoinedLines()
    expect(store().scenes).toBe(scenes)
    store().undo()
    expect(store().scenes).toEqual([drawn])
  })

  it('become a series of scenes, caption only in the first', () => {
    store().addScenesFromSteps()
    expect(store().scenes.map((s) => s.lines.map((l) => l.id))).toEqual([['1'], ['2'], []])
    expect(store().scenes.map((s) => [s.items[0].x, s.items[0].y])).toEqual([[11, 10], [29, 10], [40, 30]])
    expect(store().scenes.map((s) => s.caption)).toEqual(['Hallo', undefined, undefined])
    store().undo()
    expect(store().scenes).toEqual([drawn])
  })
})
