import { describe, expect, it } from 'vitest'
import { defaultPhaseOptions, phaseOfPlayDrill } from './phaseOfPlay'
import { LANE_LINES, materialText, PHASE_RULES, pointsText } from './phaseOfPlayRules'
import { fullText } from './phaseOfPlayTestText'

const lineXs = (drill: ReturnType<typeof phaseOfPlayDrill>) => drill.scenes[0].lines.map((l) => Math.round(l.points[0].x))

describe('Phase-of-Play rules, zones, material and coaching', () => {
  it('keeps the old scoring text by default', () => {
    expect(pointsText(undefined)).toBe(
      'Punkte: 1 Punkt pro Treffer. 2 Punkte, wenn der Angriff über eine Verlagerung kam. Nach Ballgewinn 8 Sekunden Zeit für den Konter.',
    )
    expect(fullText(phaseOfPlayDrill(defaultPhaseOptions('twoThirds')))).toContain('Verlagerung kam')
  })

  it('writes every chosen rule into the description and leaves out the others', () => {
    const drill = phaseOfPlayDrill({ ...defaultPhaseOptions('twoThirds'), rules: ['twoTouch', 'lineBreak'] })
    for (const rule of PHASE_RULES) {
      if (rule.value === 'twoTouch' || rule.value === 'lineBreak') expect(fullText(drill)).toContain(rule.text)
      else expect(fullText(drill)).not.toContain(rule.text)
    }
    expect(pointsText([])).toBe('Punkte: 1 Punkt pro Treffer.')
  })

  it('draws 5 corridors as four fixed lines along the area', () => {
    const drill = phaseOfPlayDrill({ ...defaultPhaseOptions('twoThirds'), zones: 'lanes' })
    const lanes = drill.scenes[0].lines.filter((l) => l.points[0].y === l.points[1].y)
    expect(lanes.map((l) => l.points[0].y)).toEqual(LANE_LINES)
    for (const lane of lanes) expect(lane.locked).toBe(true)
    expect(fullText(drill)).toContain('5 Korridore')
  })

  it('draws thirds of a small area and no doubled third lines on a large one', () => {
    expect(lineXs(phaseOfPlayDrill({ ...defaultPhaseOptions('ownThird'), zones: 'thirds' }))).toEqual([12, 23])
    expect(lineXs(phaseOfPlayDrill({ ...defaultPhaseOptions('full'), zones: 'thirds' }))).toEqual([35, 70])
  })

  it('draws offside lines 20 m in front of the big goals (both only on a long area)', () => {
    expect(lineXs(phaseOfPlayDrill({ ...defaultPhaseOptions('full'), zones: 'offside', target: 'goal', counter: 'goal' }))).toEqual([35, 70, 85, 20])
    expect(lineXs(phaseOfPlayDrill({ ...defaultPhaseOptions('finalThird'), zones: 'offside', target: 'goal', counter: 'goal' }))).toEqual([20])
  })

  it('lists the material that was drawn', () => {
    const drill = phaseOfPlayDrill({
      ...defaultPhaseOptions('middleThird'),
      target: 'miniGoals',
      targetCount: 3,
      counter: 'coneGoals',
      counterCount: 2,
      jokers: 2,
    })
    const material = fullText(drill).split('\n').find((l) => l.startsWith('Material:'))!
    expect(material).toContain('3 Minitore')
    expect(material).toContain('davon 4 für Hütchentore')
    expect(material).toContain('2 × grau')
    expect(material).toContain('10 Bälle')
    expect(materialText([], [], [])).toBe('Material: 10 Bälle (beim Torwart bzw. Aufbauspieler).')
  })

  it('gives coaching points that fit the block height, and all three in a sequence', () => {
    const high = fullText(phaseOfPlayDrill({ ...defaultPhaseOptions('twoThirds'), block: 'high' }))
    const low = fullText(phaseOfPlayDrill({ ...defaultPhaseOptions('finalThird'), block: 'low' }))
    expect(high).toContain('Gegen hohen Block')
    expect(high).not.toContain('Gegen tiefen Block')
    expect(low).toContain('Gegen tiefen Block')
    const sequence = fullText(phaseOfPlayDrill({ ...defaultPhaseOptions('twoThirds'), sequence: true, jokers: 1 }))
    for (const text of ['Gegen hohen Block', 'Gegen mittleren Block', 'Gegen tiefen Block', 'Joker aktiv']) expect(sequence).toContain(text)
    expect(sequence).not.toContain('Gegenpressing')
    const six = fullText(phaseOfPlayDrill({ ...defaultPhaseOptions('twoThirds'), sequence: true, phases: 6 }))
    for (const text of ['Spieleröffnung:', 'Abschluss:', 'Umschalten nach Ballverlust:']) expect(six).toContain(text)
  })
})
