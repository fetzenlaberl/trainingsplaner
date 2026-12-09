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
