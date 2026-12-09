import { describe, expect, it } from 'vitest'
import { coachingPoints, hasSections, parseSections, sectionsText, withSection } from './drillSections'
import { drillFromData, emptyDrill, parseDrill, serializeDrill } from './serialize'
import { currentDrill, stateFromDrill } from '../store/drillHelpers'
import { drillSearchText } from '../library/libraryFind'

describe('drill sections', () => {
  it('keeps only filled, known parts', () => {
    expect(parseSections({ procedure: 'A passt zu B', coaching: '  ', foo: 'x', easier: 3 })).toEqual({ procedure: 'A passt zu B' })
    expect(parseSections({ coaching: '' })).toBeUndefined()
    expect(parseSections('text')).toBeUndefined()
    expect(hasSections({})).toBe(false)
    expect(withSection({ coaching: 'a' }, 'coaching', '')).toEqual({})
    expect(withSection({}, 'harder', 'Zwei Kontakte')).toEqual({ harder: 'Zwei Kontakte' })
  })

  it('lists coaching points one per line without bullet signs', () => {
    expect(coachingPoints({ coaching: '- Kopf hoch\n\n• Offene Stellung\n2) Tempo' })).toEqual(['Kopf hoch', 'Offene Stellung', 'Tempo'])
    expect(coachingPoints(undefined)).toEqual([])
  })

  it('is saved with the drill, older files have none, and the search finds it', () => {
    const drill = { ...emptyDrill(), sections: { organisation: '20 × 15 m', coaching: 'Erster Kontakt nach vorne' } }
    const loaded = parseDrill(serializeDrill(drill))
    expect(loaded.sections).toEqual(drill.sections)
    expect(drillFromData(emptyDrill()).sections).toBeUndefined()
    const state = stateFromDrill(loaded)
    expect(currentDrill({ ...state, sections: { coaching: '' } }).sections).toBeUndefined()
    expect(currentDrill(state).sections).toEqual(drill.sections)
    expect(drillSearchText(loaded)).toContain('Erster Kontakt')
    expect(sectionsText(drill.sections)).toBe('20 × 15 m\nErster Kontakt nach vorne')
  })
})

describe('split an old description', () => {
  it('moves parts under known headings into the sections and keeps the introduction', async () => {
    const { splitDescription } = await import('./drillSections')
    const NL = '\n'
    const text = ['Rondo zum Aufwärmen.', 'Aufbau: 12 × 12 m Quadrat', 'Ablauf – Außen passen, innen jagen.', 'Coaching-Punkte', '- Kopf hoch', '- Offene Stellung', 'Varianten:', 'Zwei Kontakte', 'Leichter: mehr Platz'].join(NL)
    const result = splitDescription(text, { coaching: 'Tempo' })
    expect(result.description).toBe('Rondo zum Aufwärmen.')
    expect(result.moved).toEqual(['organisation', 'procedure', 'coaching', 'easier', 'harder'])
    expect(result.sections).toEqual({
      organisation: '12 × 12 m Quadrat',
      procedure: 'Außen passen, innen jagen.',
      coaching: ['Tempo', '- Kopf hoch', '- Offene Stellung'].join(NL),
      easier: 'mehr Platz',
      harder: 'Zwei Kontakte',
    })
  })

  it('changes nothing without headings; a sentence with a colon is not a heading', async () => {
    const { splitDescription } = await import('./drillSections')
    const text = 'Spieler A passt zu B. Wichtig: flach spielen.'
    expect(splitDescription(text)).toEqual({ description: text, sections: {}, moved: [] })
  })
})
