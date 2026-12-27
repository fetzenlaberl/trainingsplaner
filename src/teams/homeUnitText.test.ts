import { describe, expect, it } from 'vitest'
import { detectUnit, parseHomeDoc, sectionsText, textToPages, unitInfoFromTitle, unitTextFrom } from './homeUnitText'
import { WINTER_PLAN } from './homeUnitText.fixture'

const doc = parseHomeDoc(WINTER_PLAN)
const textFor = (title: string, date: string) => {
  const d = detectUnit(doc, title, date)
  return { d, t: unitTextFrom(doc, { kind: d.kind, kraft: d.kraft, week: d.week, date, calendar: d.calendar }) }
}

describe('unit info from the title', () => {
  it('reads kind, strength and week', () => {
    expect(unitInfoFromTitle('A + Kraft · W1')).toEqual({ kind: 'A', kraft: true, week: 1 })
    expect(unitInfoFromTitle('B – Kraft W3')).toMatchObject({ kind: 'B', week: 3 })
    expect(unitInfoFromTitle('DP1')).toMatchObject({ kind: 'DP1' })
    expect(unitInfoFromTitle('Heimprogramm')).toEqual({ kind: undefined, kraft: false, week: undefined })
  })
})

describe('reading the winter plan', () => {
  it('finds weekly goals, calendar, run text, strength table and groups', () => {
    expect(doc.weekGoals).toEqual({ 1: 'Rhythmus finden', 2: 'Umfang steigern', 3: 'Belastung stabilisieren', 4: 'frisch ins Mannschaftstraining' })
    expect(doc.calendar).toHaveLength(12)
    expect(doc.calendar.find((c) => c.day === '28.12')).toMatchObject({ text: '25–30 Min. locker', week: 1, kind: 'A', kraft: true })
    expect(doc.calendar.find((c) => c.day === '10.01')?.text).toBe('13:00 Hallenturnier Krems; DP1 nach Bedarf')
    expect(doc.run.A?.text).toMatch(/^gleichmäßig bei RPE 3–4/)
    expect(doc.run.cooldown?.label).toBe('Auslaufen')
    expect(doc.strength?.rows.map((r) => r.name)).toEqual(['Kniebeuge', 'Ausfallschritt rückwärts', 'Wadenheben', 'Unterarmstütz', 'Seitstütz', 'Glute Bridge'])
    expect(doc.strength?.rows[1].cells).toEqual([
      { head: 'Aufbau', value: '1 × 6/Bein' },
      { head: 'Standard', value: '2 × 8/Bein' },
      { head: 'Plus', value: '3 × 8/Bein' },
    ])
    expect(doc.groups.map((g) => g.name)).toEqual(['Aufbau', 'Standard', 'Plus'])
    expect(doc.stretching).toMatch(/^Sonntags empfohlen/)
  })

  it('makes goal and notes for "A + Kraft · W1"', () => {
    const { d, t } = textFor('A + Kraft · W1', '2026-12-28')
    expect(d).toMatchObject({ kind: 'A', week: 1, kraft: true })
    expect(t.goal).toBe('Rhythmus finden')
    const keys = t.sections.map((s) => s.key)
    expect(keys).toEqual(['run', 'strength', 'groups', 'hints'])
    const notes = sectionsText(t.sections)
    expect(notes).toContain('Kalender: 25–30 Min. locker')
    expect(notes).toContain('• Kniebeuge: Aufbau 1 × 8 · Standard 2 × 10–12 · Plus 3 × 12')
    expect(notes).toContain('• Plus: 35–45 Min. locker')
    expect(notes).toContain('Mindestens 48 Stunden')
  })

  it('takes the week part of the B run and the day hints', () => {
    const { t } = textFor('B + Kraft · W1', '2026-12-30')
    expect(t.sections[0].text).toMatch(/20 Min\. locker, dann 4 × 15 s zügig/)
    expect(t.sections[0].text).not.toMatch(/5 × \(30 s/)
    const w3 = textFor('B + Kraft · W3', '2027-01-14').t
    expect(w3.sections[0].text).toMatch(/5 × \(30 s zügig.*6 statt 5/)
    const day = textFor('A + Kraft · W3', '2027-01-11').t
    expect(sectionsText(day.sections)).toContain('Nach hoher Turnierbelastung A am 11.01. verkürzen')
  })

  it('finds kind and week from the date when the title says nothing', () => {
    const { d, t } = textFor('Heimprogramm', '2027-01-07')
    expect(d).toMatchObject({ kind: 'B', week: 2, kraft: true })
    expect(t.goal).toBe('Umfang steigern')
    const dp = textFor('Dehnen', '2027-01-03')
    expect(dp.d.kind).toBe('DP1')
    expect(dp.t.sections.map((s) => s.key)).toContain('stretching')
  })
})

describe('pasted text', () => {
  it('reads weekly goals from lines', () => {
    const d = parseHomeDoc(textToPages('Wochenziele\nW1: Rhythmus finden\nW2: Umfang steigern'))
    expect(d.weekGoals).toEqual({ 1: 'Rhythmus finden', 2: 'Umfang steigern' })
  })
})
