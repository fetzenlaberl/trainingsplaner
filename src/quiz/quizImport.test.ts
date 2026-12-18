import { describe, expect, it } from 'vitest'
import { mergeQuiz, quizFromData, emptyQuiz } from './quizStorage'
import { numberOf, questionFile, readQuestions, splitLine, templateCsv } from './quizImport'

let n = 0
const id = () => `q${++n}`
const none = { own: [], estimates: [] }

describe('own quiz questions from a file', () => {
  it('reads CSV from Excel with header, category column, quotes and estimates', () => {
    const csv = [
      'Thema;Frage;Richtige Antwort;Falsch 1;Falsch 2;Falsch 3',
      'Verein;"Wer schoss 1998 das Tor; das alle kennen?";Max;Moritz;Hans;Franz',
      'Gründungsjahr?;1946;1950;1932;1961',
      'Wie viele Zuschauer kamen?;2.400',
      'kaputt;nur;drei',
      'Frage;gleich;gleich;anders;noch',
    ].join('\r\n')
    const r = readQuestions(csv, none, id)
    expect(r.questions.map((q) => [q.cat, q.q, q.answers[0]])).toEqual([
      ['Verein', 'Wer schoss 1998 das Tor; das alle kennen?', 'Max'],
      ['Eigene', 'Gründungsjahr?', '1946'],
    ])
    expect(r.estimates).toEqual([{ q: 'Wie viele Zuschauer kamen?', value: 2400 }])
    expect(r.bad).toEqual(['kaputt;nur;drei', 'Frage;gleich;gleich;anders;noch'])
  })

  it('reads the template and leaves out questions that are already there', () => {
    const first = readQuestions(templateCsv(), none, id)
    expect(first.questions).toHaveLength(2)
    expect(first.estimates).toHaveLength(1)
    const again = readQuestions(templateCsv(), { own: first.questions, estimates: first.estimates }, id)
    expect([again.questions.length, again.estimates.length, again.doubles]).toEqual([0, 0, 3])
    expect(readQuestions('A?;1;2;3;4\na ?;5;6;7;8', none, id).doubles).toBe(1)
  })

  it('opens its own question file and simple JSON lists', () => {
    const r = readQuestions(templateCsv(), none, id)
    const back = readQuestions(questionFile(r.questions, r.estimates), none, id)
    expect(back.questions.map((q) => [q.cat, q.q, q.answers])).toEqual(r.questions.map((q) => [q.cat, q.q, q.answers]))
    expect(back.estimates).toEqual(r.estimates)
    const list = readQuestions(JSON.stringify([{ frage: 'X?', richtig: 'a', falsch1: 'b', falsch2: 'c', falsch3: 'd', thema: 'T' }, { frage: 'Y?' }]), none, id)
    expect(list.questions.map((q) => [q.cat, q.q])).toEqual([['T', 'X?']])
    expect(list.bad).toEqual(['Y?'])
  })

  it('splits lines and numbers', () => {
    expect(splitLine('"a;b";"c ""d""";e', ';')).toEqual(['a;b', 'c "d"', 'e'])
    expect([numberOf('2.400'), numberOf('2400'), numberOf('1,5'), numberOf('1.5'), numberOf('-3'), numberOf('etwa 5')]).toEqual([2400, 2400, 1.5, 1.5, -3, null])
  })

  it('keeps own estimates in the stored data and the backup', () => {
    const d = { ...emptyQuiz(), estimates: [{ q: 'A', value: 1 }, { q: '', value: 2 }, { q: 'B', value: Number.NaN }] }
    expect(quizFromData(JSON.parse(JSON.stringify(d))).estimates).toEqual([{ q: 'A', value: 1 }])
    expect(quizFromData({ own: [] }).estimates).toBeUndefined()
    const merged = mergeQuiz({ ...emptyQuiz(), estimates: [{ q: 'A', value: 1 }] }, { ...emptyQuiz(), estimates: [{ q: 'a', value: 9 }, { q: 'C', value: 3 }] })
    expect(merged.estimates).toEqual([
      { q: 'A', value: 1 },
      { q: 'C', value: 3 },
    ])
  })
})
