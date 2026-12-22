import { describe, expect, it } from 'vitest'
import type { MatchTag } from './matchTagData'
import { tagFromData } from './matchTagData'
import { canHaveAssistPlace, canHaveGoalZone, dropAssistPlace, goalZoneCounts, setAssistPlace, setGoalZone } from './tagGoal'
import { updateTag } from './matchTags'

const base = { id: 't1', side: 'own', playerId: null, action: 'shot', result: 'goal', half: 1, minute: '12', createdAt: 1 }
const tag = (extra: Record<string, unknown> = {}) => tagFromData({ ...base, ...extra }) as MatchTag

describe('goal details of a tag', () => {
  it('keeps a goal zone and assist place of an own goal', () => {
    const t = tag({ goalZone: 'tl', assistX: 80, assistY: 10 })
    expect(t).toMatchObject({ goalZone: 'tl', assistX: 80, assistY: 10 })
  })

  it('drops them where they make no sense', () => {
    expect(tag({ result: 'wide', goalZone: 'tl' }).goalZone).toBeUndefined()
    expect(tag({ goalZone: 'xx' }).goalZone).toBeUndefined()
    expect(tag({ side: 'opponent', assistX: 80, assistY: 10 }).assistX).toBeUndefined()
    expect(tag({ result: 'onTarget', assistX: 80, assistY: 10 }).assistX).toBeUndefined()
    expect(tag({ assistX: 500, assistY: 10 }).assistX).toBeUndefined()
  })

  it('knows which tags can have them', () => {
    expect(canHaveGoalZone({ action: 'shot', result: 'onTarget' })).toBe(true)
    expect(canHaveGoalZone({ action: 'shot', result: 'wide' })).toBe(false)
    expect(canHaveGoalZone({ action: 'pass', result: 'plus' })).toBe(false)
    expect(canHaveAssistPlace({ action: 'shot', result: 'goal', side: 'own' })).toBe(true)
    expect(canHaveAssistPlace({ action: 'shot', result: 'goal', side: 'opponent' })).toBe(false)
  })

  it('sets and removes the zone and the assist place', () => {
    const t = tag()
    const m = { tags: [t] }
    expect(setGoalZone(m, 't1', 'br').tags![0].goalZone).toBe('br')
    expect(setGoalZone({ tags: setGoalZone(m, 't1', 'br').tags }, 't1', null).tags![0].goalZone).toBeUndefined()
    expect(setAssistPlace(m, 't1', { x: 70, y: 5 }).tags![0]).toMatchObject({ assistX: 70, assistY: 5 })
    expect(dropAssistPlace(tag({ assistX: 80, assistY: 10 })).assistX).toBeUndefined()
  })

  it('removes the zone when the result no longer fits', () => {
    const t = tag({ result: 'onTarget', goalZone: 'mm' })
    expect(updateTag({ tags: [t] }, 't1', { result: 'wide' }).tags![0].goalZone).toBeUndefined()
  })

  it('counts shots and goals per zone', () => {
    const r = goalZoneCounts([tag({ goalZone: 'tl' }), tag({ id: 't2', result: 'onTarget', goalZone: 'tl' }), tag({ id: 't3', result: 'onTarget' }), tag({ id: 't4', result: 'wide' })])
    expect(r.zones.tl).toEqual({ shots: 2, goals: 1 })
    expect(r.unknown).toBe(1)
  })
})
