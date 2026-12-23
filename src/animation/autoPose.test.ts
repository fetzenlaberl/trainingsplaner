import { describe, expect, it } from 'vitest'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'
import type { Item, ItemType, Line, LineType, Pace, Scene } from '../model/types'
import { frameAt } from './interpolate'
import { withPacedDurations } from './pace'

const item = (id: string, x: number, real?: string, type: ItemType = 'player'): Item => ({
  id, type, x, y: 10, rotation: 0, size: type === 'ball' ? 1 : 1.6, shape: 'circle', color: '#dc2626', label: '', name: '', highlight: false, ...(real ? { real: { id: real } } : {}),
})
const ball = (x: number) => item('ball', x, undefined, 'ball')
const line = (type: LineType, x1: number, x2: number): Line => ({
  id: type, type, points: [{ x: x1, y: 10 }, { x: x2, y: 10 }], smooth: false, color: '#fff', pattern: 'solid', weight: 'medium', step: null,
})
const scenes = (a: Item[], b: Item[], pace: Pace = 'run', lines: Line[] = []): Scene[] =>
  withPacedDurations([{ durationMs: 1000, pace, items: a, lines, zones: [] }, { durationMs: 1000, items: b, lines: [], zones: [] }], false)
const pose = (s: Scene[], ms: number, id = 'a', on = true) => frameAt(s, ms, { pose: on, face: true }).items.find((i) => i.id === id)!

describe('"Haltung automatisch"', () => {
  it('runs or sprints on the way and stands before and after', () => {
    const run = scenes([item('a', 0, 'P_stehen'), item('b', 0, 'Q_stehen')], [item('a', 10, 'P_stehen'), item('b', 30, 'Q_stehen')])
    expect(pose(run, 0).real?.id).toBe('P_stehen')
    expect(pose(run, 1000).real?.id).toBe('P_traben')
    // The short way is done: he waits, the other one still runs.
    expect(pose(run, 3000).real?.id).toBe('P_stehen')
    expect(pose(run, 3000, 'b').real?.id).toBe('Q_traben')
    expect(pose(run, 1000, 'a', false).real?.id).toBe('P_stehen')
    expect(pose(scenes([item('a', 0, 'F_stehen')], [item('a', 30, 'F_stehen')], 'sprint'), 1000).real?.id).toBe('F_sprint')
  })

  it('dribbles with the ball', () => {
    expect(pose(scenes([item('a', 0, 'P_stehen'), ball(2)], [item('a', 20, 'P_stehen'), ball(22)]), 1500).real?.id).toBe('P_dribbeln')
  })

  it('passes, receives and shoots, looking along the way of the ball', () => {
    const start = [item('a', 40, 'P_stehen'), item('c', 12, 'Q_stehen'), ball(38)]
    const end = [item('a', 40, 'P_stehen'), item('c', 12, 'Q_stehen'), ball(14)]
    const pass = scenes(start, end)
    expect(pose(pass, 200).real?.id).toBe('P_passen')
    expect(pose(pass, 200).rotation).toBeCloseTo(180)
    expect(pose(pass, 900).real?.id).toBe('P_stehen')
    expect(pose(pass, pass[0].durationMs - 100, 'c').real?.id).toBe('Q_annahme')
    expect(pose(pass, pass[0].durationMs - 100, 'c').rotation).toBeCloseTo(0)
    expect(pose(scenes(start, end, 'run', [line('shot', 38, 14)]), 200).real?.id).toBe('P_schuss')
  })

  it('keeps a pose chosen by hand, goalkeepers, normal players and the drill itself', () => {
    const s = scenes([item('a', 0, 'P_jubel'), item('k', 0, 'K_tw_bereit'), item('n', 0)], [item('a', 20, 'P_stehen'), item('k', 20, 'K_tw_bereit'), item('n', 20)])
    expect(['a', 'k', 'n'].map((id) => pose(s, 1000, id).real?.id)).toEqual(['P_jubel', 'K_tw_bereit', undefined])
    expect(s[0].items[0].real).toEqual({ id: 'P_jubel' })
  })

  it('is on in new drills, saved, and off in older files', () => {
    expect(parseDrill(serializeDrill(emptyDrill())).autoPose).toBe(true)
    const { autoPose: _off, ...old } = emptyDrill()
    expect(parseDrill(serializeDrill(old)).autoPose).toBeUndefined()
  })
})
