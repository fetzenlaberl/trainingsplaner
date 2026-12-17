import { describe, expect, it } from 'vitest'
import { BUILT_IN, ESTIMATES } from './questions'
import { answerKey, CATEGORIES, createPubQuiz, nextStep, parseQuestions, pick, prevStep, pubTable, questionsToText, setJoker, show, soloScore, tiedForFirst, toggleMark } from './quiz'

function seeded(seed = 1) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

describe('question bank', () => {
  it('has unique ids, four different answers and only known categories', () => {
    const ids = new Set(BUILT_IN.map((q) => q.id))
    expect(ids.size).toBe(BUILT_IN.length)
    expect(BUILT_IN.length).toBeGreaterThanOrEqual(100)
    for (const q of BUILT_IN) {
      expect(new Set(q.answers).size, q.q).toBe(4)
      expect(CATEGORIES.some((c) => c.key === q.cat)).toBe(true)
    }
    expect(ESTIMATES.length).toBeGreaterThan(0)
  })
})

describe('single choice', () => {
  it('keeps track of the right answer after shuffling', () => {
    const s = show(BUILT_IN[0], seeded(3))
    expect(s.options[s.right]).toBe(BUILT_IN[0].answers[0])
    expect(soloScore({ questions: [s], picks: [s.right], seconds: 0, startedAt: 0 })).toBe(1)
  })
  it('brings fresh questions first', () => {
    const wm = BUILT_IN.filter((q) => q.cat === 'wm')
    const recent = wm.slice(0, wm.length - 2).map((q) => q.id)
    const got = pick(BUILT_IN, ['wm'], 2, seeded(), recent).map((q) => q.id)
    expect(got.sort()).toEqual(wm.slice(-2).map((q) => q.id).sort())
  })
  it('reads own questions', () => {
    let n = 0
    const { questions, bad } = parseQuestions('# Verein\nWer ist Kapitän?; Max; Tom; Ali; Ben\nkaputt; a; b\nFrage | 1 | 2 | 3 | 4', () => `o${++n}`)
    expect(questions.map((q) => q.cat)).toEqual(['Verein', 'Verein'])
    expect(bad).toEqual(['kaputt; a; b'])
    expect(parseQuestions(questionsToText(questions), () => 'x').questions).toHaveLength(2)
  })
})

describe('pub quiz', () => {
  const make = () =>
    createPubQuiz('p', { teams: ['Rot', 'Blau', 'Grün'], rounds: 2, perRound: 3, cats: ['wm', 'at'], joker: true }, BUILT_IN, ESTIMATES, seeded(7), 1)

  it('builds rounds per category without repeats', () => {
    const p = make()
    expect(p.rounds.map((r) => r.name)).toEqual(['Weltmeisterschaften', 'Österreich'])
    const ids = p.rounds.flatMap((r) => r.questions.map((q) => q.id))
    expect(new Set(ids).size).toBe(6)
    expect(answerKey(p)).toContain('✔')
  })

  it('counts marks, the joker doubles one round, the estimate splits a tie', () => {
    let p = make()
    const [a, b, c] = p.rounds[0].questions
    p = toggleMark(p, a.id, 0)
    p = toggleMark(p, a.id, 1)
    p = toggleMark(p, b.id, 1)
    p = toggleMark(p, c.id, 1)
    p = toggleMark(p, p.rounds[1].questions[0].id, 0)
    p = setJoker(p, 0, 1)
    expect(pubTable(p).map((r) => [r.name, r.total, r.place])).toEqual([
      ['Rot', 3, 1],
      ['Blau', 3, 1],
      ['Grün', 0, 3],
    ])
    expect(tiedForFirst(p)).toEqual([0, 1])
    p = { ...p, guesses: { 0: p.estimate!.value + 10, 1: p.estimate!.value - 2 } }
    expect(pubTable(p).map((r) => [r.name, r.place])).toEqual([
      ['Blau', 1],
      ['Rot', 2],
      ['Grün', 3],
    ])
  })

  it('walks through ask, reveal, table and back', () => {
    let p = make()
    const steps: string[] = []
    for (let i = 0; i < 14; i += 1) {
      steps.push(`${p.step.round}${p.step.phase[0]}${p.step.index}`)
      p = { ...p, step: nextStep(p) }
    }
    expect(steps.slice(0, 8)).toEqual(['0a0', '0a1', '0a2', '0r0', '0r1', '0r2', '0t0', '1a0'])
    expect(p.step.phase).toBe('final')
    expect(prevStep(p)).toEqual({ round: 1, index: 0, phase: 'table' })
  })
})
