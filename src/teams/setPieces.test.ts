import { describe, expect, it } from 'vitest'
import { tagFromData } from './matchTagData'
import { isGoalTag, tagToastText } from './matchTags'
import { tagLabel } from './tagActions'
import { comparisonRows, playRows } from './tagStats'
import { parseTagCommand } from './tagVoice'

const ctx = { onPitch: [{ id: 'p10', number: '10' }], keeperIds: [], scouting: false, opponents: [] }
const base = { id: 't', side: 'own', playerId: 'p10', half: 1, minute: '5', createdAt: 1 }

describe('set piece tags', () => {
  it('reads action, result and variant; unknown variants fall away', () => {
    expect(tagFromData({ ...base, action: 'corner', result: 'shot', variant: 'inswing' })).toMatchObject({ action: 'corner', variant: 'inswing' })
    expect(tagFromData({ ...base, action: 'corner', result: 'shot', variant: 'direct' })?.variant).toBeUndefined()
    expect(tagFromData({ ...base, action: 'pass', result: 'plus', variant: 'short' })?.variant).toBeUndefined()
    expect(tagFromData({ ...base, action: 'penalty', result: 'saved' })).not.toBeNull()
    expect(tagFromData({ ...base, action: 'corner', result: 'nope' })).toBeNull()
  })

  it('labels with the variant', () => {
    expect(tagLabel('corner', 'shot', 'inswing')).toBe('Ecke Innenschwinger Abschluss')
    expect(tagLabel('corner', 'cleared')).toBe('Ecke geklärt')
    expect(tagToastText({ players: [{ playerId: 'p10', number: '10' }] as never, opponentPlayers: undefined }, tagFromData({ ...base, action: 'throwin', result: 'kept', variant: 'long' })!)).toBe('✓ 10 Einwurf lang behalten')
  })

  it('makes a goal of penalty and free-kick goals, not of a corner', () => {
    expect(isGoalTag({ action: 'penalty', result: 'goal' })).toBe(true)
    expect(isGoalTag({ action: 'freekick', result: 'goal' })).toBe(true)
    expect(isGoalTag({ action: 'corner', result: 'goalAfter' })).toBe(false)
    expect(isGoalTag({ action: 'penalty', result: 'saved' })).toBe(false)
  })

  it('understands spoken set pieces', () => {
    expect(parseTagCommand('10 Ecke Innenschwinger Abschluss', ctx).ok).toBe(false) // Abschluss is the action "Schuss"
    expect(parseTagCommand('10 Ecke Innenschwinger geklärt', ctx)).toMatchObject({ ok: true, command: { action: 'corner', result: 'cleared', variant: 'inswing' } })
    expect(parseTagCommand('10 Einwurf lang behalten', ctx)).toMatchObject({ ok: true, command: { action: 'throwin', result: 'kept', variant: 'long' } })
    expect(parseTagCommand('10 Strafstoß verschossen', ctx)).toMatchObject({ ok: true, command: { action: 'penalty', result: 'missed' } })
    expect(parseTagCommand('10 Freistoß kurz Tor', ctx)).toMatchObject({ ok: true, command: { action: 'freekick', result: 'goal', variant: 'short' } })
    expect(parseTagCommand('10 Ecke direkt gefährlich', ctx).ok).toBe(false)
  })

  it('counts set pieces per variant with a success share', () => {
    const t = (id: string, extra: Record<string, unknown>) => tagFromData({ ...base, id, action: 'corner', ...extra })!
    const rows = comparisonRows([
      t('a', { result: 'shot', variant: 'inswing' }),
      t('b', { result: 'cleared', variant: 'inswing' }),
      t('c', { result: 'goalAfter' }),
      t('d', { result: 'cleared', side: 'opponent', playerId: null, variant: 'short' }),
    ])
    const row = (key: string) => rows.find((r) => r.key === key)!
    expect(row('corner').own).toBe(3)
    expect(row('corner-v-inswing')).toMatchObject({ own: 2, opponent: 0 })
    expect(row('corner-v-none')).toMatchObject({ own: 1, opponent: 0 })
    expect(row('corner-v-short')).toMatchObject({ own: 0, opponent: 1 })
    expect(row('corner-success')).toMatchObject({ own: 67, opponent: 0 })
  })

  it('keeps the play of a set piece and counts per play', () => {
    const t = (id: string, extra: Record<string, unknown>) => tagFromData({ ...base, id, action: 'corner', playId: 'lib1', playTitle: 'Ecke 1: kurz', ...extra })!
    expect(t('a', { result: 'shot' })).toMatchObject({ playId: 'lib1', playTitle: 'Ecke 1: kurz' })
    expect(tagFromData({ ...base, action: 'pass', result: 'plus', playId: 'lib1' })?.playId).toBeUndefined()
    const rows = playRows([t('a', { result: 'shot' }), t('b', { result: 'cleared' }), t('c', { result: 'goalAfter' }), t('d', { result: 'cleared', side: 'opponent', playerId: null })])
    expect(rows).toEqual([{ playId: 'lib1', title: 'Ecke 1: kurz', action: 'corner', total: 3, good: 2, goals: 1 }])
  })
})
