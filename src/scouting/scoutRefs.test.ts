import { describe, expect, it } from 'vitest'
import { createScout, scoutFromData } from './scout'
import { createReference, referenceConflicts, referenceMark, referencesFrom, sortedReferences } from './scoutRefs'
import { incomingPlayers, parseScoutFile, scoutsToFile, takeIncoming, DEFAULT_FILE_OPTIONS } from './scoutFile'

const keys = new Set(['passing', 'speed', 'finishing'])
const ref = (id: string, c: Partial<ReturnType<typeof createReference>> = {}) => ({ ...createReference(id, '2026-12-01'), ...c })

describe('Referenzen', () => {
  it('prüft beim Laden alles und lässt Unbekanntes weg', () => {
    const list = referencesFrom([{ id: 'a', date: 'gestern', source: 'Sektionsleiter', kind: 'XX', criteria: { passing: 2, quatsch: 3, speed: 9 }, reliability: 4, quote: '„Schnell“' }, { id: 'a' }, { noId: 1 }, 5], keys)
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ date: '', kind: 'REF', criteria: { passing: 2, speed: 0 }, reliability: 4 })
  })

  it('erkennt widersprüchliche Einschätzungen ab 2 Noten Unterschied', () => {
    const list = [ref('a', { criteria: { passing: 2, speed: 5 } }), ref('b', { criteria: { passing: 4, speed: 4, finishing: 0 } })]
    expect(referenceConflicts(list)).toEqual([{ criterion: 'passing', low: 2, high: 4 }])
    expect(referenceMark(list, 'speed')).toBe(4.5)
    expect(referenceMark(list, 'finishing')).toBeNull()
  })

  it('sortiert neueste zuerst', () => {
    expect(sortedReferences([ref('a', { date: '2026-01-01' }), ref('b', { date: '2026-05-01' }), ref('c', { date: '' })]).map((r) => r.id)).toEqual(['b', 'a', 'c'])
  })

  it('bleibt beim Spieler, in der Datei nur mit „vertraulich“', () => {
    const p = { ...createScout('a', 1), name: 'Max', references: [ref('r1', { source: 'Trainer', quote: 'gut' })] }
    expect(scoutFromData(JSON.parse(JSON.stringify(p)))?.references).toHaveLength(1)
    expect(parseScoutFile(scoutsToFile([p], DEFAULT_FILE_OPTIONS))[0].references).toBeUndefined()
    expect(parseScoutFile(scoutsToFile([p], { ...DEFAULT_FILE_OPTIONS, private: true }))[0].references).toHaveLength(1)
  })

  it('führt beim Zusammenführen Referenzen beider Seiten zusammen', () => {
    const known = { ...createScout('a', 1), name: 'Max', references: [ref('r1')] }
    const incoming = { ...known, references: [ref('r2')], updatedAt: 9 }
    const [inc] = incomingPlayers([known], [incoming])
    expect(takeIncoming([known], inc, 10, () => 'n').references?.map((r) => r.id)).toEqual(['r1', 'r2'])
  })
})
