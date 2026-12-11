import { describe, expect, it } from 'vitest'
import { addMinute, blockElapsed, countdownText, finishRun, goToBlock, pauseRun, remainingMs, reopenRun, resumeRun, runFromData, runSummary, startRun } from './liveTraining'

const blocks = [{ durationMin: 10 }, { durationMin: 5 }, { durationMin: 0 }]
const MIN = 60_000

describe('live training clock', () => {
  it('counts down the current block, pauses and goes on', () => {
    let run = startRun('s', 3, 0)
    expect(remainingMs(run, blocks, 3 * MIN)).toBe(7 * MIN)
    run = pauseRun(run, 3 * MIN)
    expect(blockElapsed(run, 9 * MIN)).toBe(3 * MIN)
    run = resumeRun(run, 10 * MIN)
    expect(remainingMs(run, blocks, 12 * MIN)).toBe(5 * MIN)
    run = addMinute(run)
    expect(remainingMs(run, blocks, 12 * MIN)).toBe(6 * MIN)
  })

  it('keeps the time of each block when switching and summing up', () => {
    let run = startRun('s', 3, 0)
    run = goToBlock(run, 1, 11 * MIN)
    expect(run.spentMs).toEqual([11 * MIN, 0, 0])
    expect(remainingMs(run, blocks, 17 * MIN)).toBe(-1 * MIN)
    run = goToBlock(run, 0, 17 * MIN)
    expect(blockElapsed(run, 18 * MIN)).toBe(12 * MIN)
    expect(goToBlock(run, 5, 18 * MIN)).toBe(run)
    run = finishRun(run, 18 * MIN)
    expect(run).toMatchObject({ spentMs: [12 * MIN, 6 * MIN, 0], since: null, finished: true })
    expect(resumeRun(run, 20 * MIN)).toBe(run)
  })

  it('shows the countdown and the overtime', () => {
    expect(countdownText(4 * MIN + 4100)).toBe('4:05')
    expect(countdownText(0)).toBe('0:00')
    expect(countdownText(-500)).toBe('0:00')
    expect(countdownText(-90_000)).toBe('+1:30')
  })

  it('reads a stored run only if it fits the session', () => {
    const run = goToBlock(startRun('s', 3, 0), 2, 1000)
    expect(runFromData(JSON.parse(JSON.stringify(run)), 's', 3)).toEqual(run)
    expect(runFromData(run, 'other', 3)).toBeNull()
    expect(runFromData(run, 's', 2)).toBeNull()
    expect(runFromData({ ...run, index: 7 }, 's', 3)).toBeNull()
    expect(runFromData('x', 's', 3)).toBeNull()
  })
})

describe('summary after the session', () => {
  it('compares planned and actual minutes per block and in total', () => {
    let run = startRun('s', 3, 0)
    run = goToBlock(run, 1, 12 * MIN + 20_000)
    run = finishRun(run, 16 * MIN)
    const titled = [{ title: 'Aufwärmen', durationMin: 10 }, { title: ' ', durationMin: 5 }, { title: 'Spiel', durationMin: 20 }]
    expect(runSummary(run, titled)).toEqual({
      rows: [
        { title: 'Aufwärmen', plannedMin: 10, actualMin: 12 },
        { title: 'Block', plannedMin: 5, actualMin: 4 },
        { title: 'Spiel', plannedMin: 20, actualMin: null },
      ],
      plannedMin: 35,
      actualMin: 16,
    })
    const again = reopenRun(run)
    expect(again.finished).toBeUndefined()
    expect(again.since).toBeNull()
  })
})
