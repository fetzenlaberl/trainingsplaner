import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type DartsMatch } from '../darts/darts'
import { dartsFromData, emptyDarts, mergeDarts } from '../darts/dartsStorage'
import type { QuizQuestion } from '../quiz/quiz'
import { emptyQuiz, mergeQuiz, quizFromData } from '../quiz/quizStorage'
import { parseBackup, serializeBackup } from './library'
import { deviceOnlyCounts, deviceOnlyText } from './backupIO'

const question = (id: string): QuizQuestion => ({ id, cat: 'Eigene', q: `Frage ${id}?`, answers: ['a', 'b', 'c', 'd'], own: true })
const match = (id: string, createdAt: number): DartsMatch => ({ id, createdAt, settings: DEFAULT_SETTINGS, players: ['Anna', 'Ben'], legs: [{ throws: [] } as never], winner: 0 })

describe('quiz and darts in the backup', () => {
  it('merges quiz data without losing anything here', () => {
    const here = { ...emptyQuiz(), own: [question('q1')], best: { '10': 7 }, lastTeams: ['Blau'] }
    const backup = { ...emptyQuiz(), own: [{ ...question('q1'), q: 'anders?' }, question('q2')], best: { '10': 9, '20': 15 }, lastTeams: ['Rot'] }
    const m = mergeQuiz(here, backup)
    expect(m.own.map((q) => q.q)).toEqual(['Frage q1?', 'Frage q2?'])
    expect(m.best).toEqual({ '10': 9, '20': 15 })
    expect(m.lastTeams).toEqual(['Blau'])
  })

  it('merges darts matches, newest first, keeps the running match here', () => {
    const here = { ...emptyDarts(), match: match('run', 50), past: [match('a', 10)] }
    const backup = { ...emptyDarts(), match: match('other', 60), past: [match('a', 10), match('b', 30), match('run', 50)] }
    const m = mergeDarts(here, backup)
    expect(m.match?.id).toBe('run')
    expect(m.past.map((x) => x.id)).toEqual(['b', 'a'])
  })

  it('goes through a backup file and drops broken parts', () => {
    const quiz = { ...emptyQuiz(), own: [question('q1')], best: { '10': 8 } }
    const darts = { ...emptyDarts(), past: [match('a', 10)] }
    const text = serializeBackup({ entries: [], sessions: [], teams: [], days: [], quiz, darts })
    const back = parseBackup(text)
    expect(back.quiz).toEqual(quiz)
    expect(back.darts).toEqual(darts)
    expect(deviceOnlyText(deviceOnlyCounts({ ...back, teams: [] }))).toBe('1 eigene Quizfrage, 1 Darts-Spiel')
    // older backups have neither
    const old = parseBackup(serializeBackup({ entries: [], sessions: [], teams: [], days: [] }))
    expect([old.quiz, old.darts]).toEqual([undefined, undefined])
    expect(quizFromData({ own: [{ q: 1 }], best: { '10': 'x' } })).toEqual(emptyQuiz())
    expect(dartsFromData([1, 2])).toEqual(emptyDarts())
  })
})
