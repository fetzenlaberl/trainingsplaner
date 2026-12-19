import { describe, expect, it } from 'vitest'
import type { Zone } from '../model/types'
import { cleanName, parseMyZoneSets, withMyZoneSet, withoutMyZoneSet } from './myZoneSets'

const zone = (id: string): Zone => ({ id, shape: 'ellipse', x: 10, y: 20, width: 8, height: 8, rotation: 0, color: '#fff', fillColor: '#fff', fillOpacity: 0.2, dashed: false, label: 'A', goals: 0, corners: null })

describe('my zone sets', () => {
  it('cleans names', () => {
    expect(cleanName('  Mein   Pressing  ')).toBe('Mein Pressing')
    expect(cleanName('x'.repeat(100))).toHaveLength(40)
  })

  it('replaces a set of the same name and puts it first', () => {
    const a = withMyZoneSet([], 'xxxx', [zone('a')])
    const b = withMyZoneSet(a, 'yyyy', [zone('b')])
    const c = withMyZoneSet(b, 'xxxx', [zone('c'), zone('d')])
    expect(c.map((s) => s.name)).toEqual(['xxxx', 'yyyy'])
    expect(c[0].zones).toHaveLength(2)
    expect(withMyZoneSet(c, '  ', [zone('e')])).toBe(c)
    expect(withMyZoneSet(c, 'leer', [])).toBe(c)
  })

  it('removes a set', () => {
    expect(withoutMyZoneSet(withMyZoneSet([], 'xxxx', [zone('a')]), 'xxxx')).toEqual([])
  })

  it('ignores broken data', () => {
    expect(parseMyZoneSets('nope')).toEqual([])
    expect(parseMyZoneSets([{ name: 'ok', zones: [zone('a'), { id: 1 }] }, { name: '', zones: [zone('b')] }, { name: 'ok', zones: [zone('c')] }, { name: 'none', zones: [] }])).toEqual([{ name: 'ok', zones: [zone('a')] }])
  })
})
