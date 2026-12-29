import { strFromU8, inflateSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { createEntry, type LibraryEntry } from '../library/library'
import { emptyDrill } from '../model/serialize'
import type { Drill } from '../model/types'
import { boardBlock, createSession, drillBlock, freeBlock, type TrainingSession } from '../sessions/session'
import { fromBase64Url } from './shareLink'
import { libraryForSession, sessionFromPayload, sessionFromShared, sessionPayload } from './sessionShare'

function drill(title: string, x = 10.123456): Drill {
  const d = emptyDrill()
  d.title = title
  d.scenes[0].items = [{ id: 'p1', type: 'player', x, y: 20, rotation: 0, size: 1.5, shape: 'circle', color: '#dc2626', label: '7', name: 'Max Muster', highlight: false }]
  return d
}

const rondo: LibraryEntry = { ...createEntry(drill('Rondo'), null, 1), id: 'e1' }
const finish: LibraryEntry = { ...createEntry(drill('Torschuss'), null, 1), id: 'e2' }

function session(): TrainingSession {
  return {
    ...createSession(1, '2027-01-12'),
    title: 'Pressing',
    startTime: '18:30',
    place: 'Platz 2',
    team: 'Geheimteam',
    goal: 'Ball erobern',
    notes: 'Leo ist angeschlagen',
    blocks: [
      { ...drillBlock(rondo), durationMin: 15, phase: 'warmup', notes: 'auf Tom achten' },
      freeBlock('Trinkpause', 5),
      drillBlock(finish),
      drillBlock(rondo),
      boardBlock('n1', 'p1', 'Skizze'),
      { ...drillBlock(finish), drillId: 'deleted', title: 'Alte Übung' },
    ],
  }
}

const inside = (payload: Record<string, unknown>) => strFromU8(inflateSync(fromBase64Url(payload.packed as string)))
const travel = (payload: unknown) => sessionFromPayload(JSON.parse(JSON.stringify(payload)))

describe('session short link', () => {
  it('carries the plan with every drill once', () => {
    const shared = travel(sessionPayload(session(), [rondo, finish]).payload)
    expect(shared.plan).toMatchObject({ title: 'Pressing', date: '2027-01-12', startTime: '18:30', place: 'Platz 2', goal: 'Ball erobern', kind: 'training' })
    expect(shared.drills.map((d) => d.title)).toEqual(['Rondo', 'Torschuss'])
    expect(shared.blocks.map((b) => [b.title, b.drill])).toEqual([
      ['Rondo', 0],
      ['Trinkpause', null],
      ['Torschuss', 1],
      ['Rondo', 0],
      ['Skizze', null],
      ['Alte Übung', null],
    ])
    expect(shared.blocks[0]).toMatchObject({ durationMin: 15, phase: 'warmup' })
  })

  it('leaves out notes, player names and the team unless asked', () => {
    const text = inside(sessionPayload(session(), [rondo, finish]).payload)
    for (const secret of ['Leo', 'Tom', 'Max Muster', 'Geheimteam', 'e1']) expect(text).not.toContain(secret)
    const open = travel(sessionPayload(session(), [rondo, finish], { withNotes: true, withNames: true }).payload)
    expect(open.plan.notes).toBe('Leo ist angeschlagen')
    expect(open.blocks[0].notes).toBe('auf Tom achten')
    expect(open.drills[0].scenes[0].items[0].name).toBe('Max Muster')
  })

  it('refuses broken and newer content', () => {
    const { payload } = sessionPayload(session(), [rondo])
    expect(() => sessionFromPayload({ nothing: true })).toThrow('keine lesbare')
    expect(() => sessionFromPayload({ ...payload, packed: 'AAAA' })).toThrow('keine lesbare')
    expect(() => sessionFromPayload({ ...payload, version: 2 })).toThrow('neueren Version')
  })
})

describe('taking a shared session over', () => {
  it('uses own drills with the same content and adds the others', () => {
    const shared = travel(sessionPayload(session(), [rondo, finish]).payload)
    const other = { ...createEntry(drill('Torschuss', 30), null, 1), id: 'other' }
    const { ids, added } = libraryForSession(shared, [{ ...rondo, id: 'mine' }, other], 5)
    expect(ids[0]).toBe('mine')
    expect(added.map((e) => e.drill.title)).toEqual(['Torschuss'])
    // a second time nothing is added
    expect(libraryForSession(shared, [rondo, other, ...added], 6).added).toEqual([])

    const own = sessionFromShared(shared, ids, 5)
    expect(own).toMatchObject({ title: 'Pressing', date: '2027-01-12', team: '', createdAt: 5 })
    expect(own.blocks.map((b) => b.drillId)).toEqual(['mine', null, added[0].id, 'mine', null, null])
    expect(own.blocks[0].phase).toBe('warmup')
    expect(own.blocks[4].phase).toBeUndefined()
    expect(new Set(own.blocks.map((b) => b.id)).size).toBe(6)
  })
})
