import { describe, expect, it } from 'vitest'
import { matchesTemplate, MAX_RECENT, parseRecent, withRecent } from './recentTemplates'

describe('recent templates', () => {
  it('keeps the last ones first without duplicates', () => {
    const t = (key: string) => ({ kind: 'extra' as const, key, name: key, hint: '' })
    let list = withRecent([], t('a'))
    list = withRecent(list, t('b'))
    list = withRecent(list, t('a'))
    expect(list.map((r) => r.key)).toEqual(['a', 'b'])
    for (let i = 0; i < 10; i++) list = withRecent(list, t(`x${i}`))
    expect(list).toHaveLength(MAX_RECENT)
    expect(parseRecent([{ kind: 'nope', key: 'k', name: 'n' }, { kind: 'fango', key: 'k', name: 'n' }])).toEqual([{ kind: 'fango', key: 'k', name: 'n', hint: '' }])
  })

  it('finds templates by every word', () => {
    expect(matchesTemplate({ name: 'Rondo 4 gegen 2', hint: 'im Quadrat' }, 'rondo quadrat')).toBe(true)
    expect(matchesTemplate({ name: 'Rondo 4 gegen 2' }, 'pressing')).toBe(false)
  })
})
