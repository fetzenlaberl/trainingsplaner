import { describe, expect, it } from 'vitest'
import { clampStep, DEFAULT_STEP_STYLE, MAX_STEP, nextStep, parseStepStyle, renumberSteps, sameStep, stepStyleOf, withStepStyle } from './steps'
import type { Line } from '../model/types'
import { useDrillStore } from '../store/drillStore'

describe('steps', () => {
  it('repeats the step of the last numbered line', () => {
    expect(sameStep([])).toBe(1)
    expect(sameStep([{ step: 3 }, { step: 1 }, { step: null }])).toBe(1)
  })

  it('continues after the highest step', () => {
    expect(nextStep([])).toBe(1)
    expect(nextStep([{ step: 2 }, { step: null }, { step: 5 }])).toBe(6)
  })

  it('never goes beyond the maximum', () => {
    expect(nextStep([{ step: MAX_STEP }])).toBe(MAX_STEP)
    expect(clampStep(0)).toBe(1)
    expect(clampStep(3.6)).toBe(4)
  })

  it('closes gaps in order and keeps unnumbered lines unchanged', () => {
    const lines = [{ step: 4 }, { step: null }, { step: 2 }, { step: 9 }]
    expect(renumberSteps(lines).map((l) => l.step)).toEqual([2, null, 1, 3])
  })

  it('keeps the drawing order for equal numbers', () => {
    expect(renumberSteps([{ step: 3 }, { step: 3 }]).map((l) => l.step)).toEqual([1, 2])
  })
})

describe('step number look', () => {
  const line = { id: 'l', type: 'pass', points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], smooth: false, color: '#fff', pattern: 'solid', weight: 'medium', step: 1 } as Line

  it('fills in defaults and stores the default look as nothing', () => {
    expect(stepStyleOf(line)).toEqual(DEFAULT_STEP_STYLE)
    const grey = withStepStyle(line, { fill: '#9ca3af' })
    expect(grey.stepStyle).toEqual({ ...DEFAULT_STEP_STYLE, fill: '#9ca3af' })
    expect(withStepStyle(grey, { fill: DEFAULT_STEP_STYLE.fill }).stepStyle).toBeUndefined()
    expect(parseStepStyle({ size: 0.1 })?.size).toBe(0.6)
    expect(parseStepStyle('x')).toBeUndefined()
  })

  it('changes the chosen lines in all scenes, or every line', () => {
    const store = useDrillStore.getState()
    store.newDrill()
    const a = store.addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff', { numbered: true })
    const b = store.addLine('run', { x: 0, y: 5 }, { x: 10, y: 5 }, '#fff', { numbered: true })
    // A copy of the line in a second scene (same id) changes too.
    const first = useDrillStore.getState().scenes[0]
    useDrillStore.setState({ scenes: [first, { ...first, lines: first.lines.filter((l) => l.id === a) }] })
    useDrillStore.getState().setLinesStepStyle([a], { shape: 'square' })
    const scenes = () => useDrillStore.getState().scenes
    expect(scenes().map((s) => s.lines.find((l) => l.id === a)?.stepStyle?.shape)).toEqual(['square', 'square'])
    expect(scenes()[0].lines.find((l) => l.id === b)?.stepStyle).toBeUndefined()
    useDrillStore.getState().setLinesStepStyle('all', { at: 'end' })
    expect(scenes()[0].lines.find((l) => l.id === b)?.stepStyle?.at).toBe('end')
  })
})
