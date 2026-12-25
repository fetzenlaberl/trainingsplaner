import { describe, expect, it } from 'vitest'
import { clubFromData } from './club'
import { decryptForm, encryptForm, isEncryptedFormFile, mergeForms } from './formBackup'
import { emptyAnswer, emptyData, formFromData, type Answer, type FormData } from './questionnaire'
import { archiveSeason, compareSeasons, currentSeason, nextSeason } from './seasons'
import { WrongPasswordError } from '../library/backupCrypto'

const ans = (id: string, patch: Partial<Answer> = {}): Answer => ({ ...emptyAnswer(id, 1000, id), ...patch })

function form(): FormData {
  const f = emptyData()
  f.header = { ...f.header, club: 'SK Beispiel', season: '2026/27' }
  f.club = clubFromData({ principles: [{ code: 'P1', text: 'Hilf dem Ball' }] })
  f.answers = [
    ans('Anna', { values: ['Mut', 'Respekt'], role: 'leader', fitness: '6', dream: '5', principleRatings: { P1: 2 } }),
    ans('Ben', { values: ['Mut'], role: 'worker', fitness: '7', dream: '3', principleRatings: { P1: 3 } }),
  ]
  return f
}

describe('seasons', () => {
  it('names the next season', () => {
    expect(nextSeason('2026/27')).toBe('2027/28')
    expect(nextSeason('2099/00')).toBe('2100/01')
    expect(nextSeason('Herbst')).toBe('Herbst')
  })

  it('archives the answers and starts the next season', () => {
    const f = form()
    f.settings.table = [{ rank: 1, name: 'X', played: null, won: null, draw: null, lost: null, goals: '', diff: null, points: 3 }]
    const n = archiveSeason(f, 's1', 5)
    expect(n.answers).toEqual([])
    expect(n.archive).toHaveLength(1)
    expect(n.archive[0]).toMatchObject({ id: 's1', season: '2026/27', savedAt: 5 })
    expect(n.archive[0].answers).toHaveLength(2)
    expect(n.header.season).toBe('2027/28')
    expect(n.settings.table).toEqual([])
    expect(n.club.principles).toHaveLength(1)
    expect(formFromData(JSON.parse(JSON.stringify(n))).archive[0].answers).toHaveLength(2)
  })

  it('compares two seasons', () => {
    const old = archiveSeason(form(), 's1', 1).archive[0]
    const f = form()
    f.header.season = '2027/28'
    f.answers = [ans('Anna', { values: ['Mut', 'Respekt'], role: 'leader', fitness: '8', dream: '4', principleRatings: { P1: 4 } }), ans('Cleo', { values: ['Mut'], fitness: '5' })]
    const c = compareSeasons(old, currentSeason(f))
    expect(c.before.dream).toBe(4)
    expect(c.after.dream).toBe(4)
    expect(c.values.map((v) => v.name)).not.toContain('Mut')
    expect(c.values.find((v) => v.name === 'Respekt')).toBeUndefined()
    expect(c.roles.find((r) => r.name === 'Arbeiter')).toMatchObject({ before: 1, after: 0, delta: -1 })
    expect(c.principles[0]).toMatchObject({ code: 'P1', before: 2.5, after: 4, delta: 1.5 })
    expect(c.fitness).toEqual([{ player: 'Anna', before: 6, after: 8, delta: 2 }])
  })
})

describe('encrypted backup', () => {
  it('goes through a file with the right password only', async () => {
    const f = form()
    const text = await encryptForm(f, 'geheim123')
    expect(isEncryptedFormFile(text)).toBe(true)
    expect(text).not.toContain('Anna')
    const back = await decryptForm(text, 'geheim123')
    expect(back.answers.map((a) => a.player)).toEqual(['Anna', 'Ben'])
    await expect(decryptForm(text, 'falsch1234')).rejects.toBeInstanceOf(WrongPasswordError)
    await expect(encryptForm(f, 'kurz')).rejects.toThrow('mindestens')
  })

  it('merges sheets and seasons by id, newer first', () => {
    const here = archiveSeason(form(), 's1', 1)
    here.answers = [ans('x', { player: 'alt', updatedAt: 1 })]
    const backup = archiveSeason(form(), 's2', 2)
    backup.answers = [ans('x', { player: 'neu', updatedAt: 9 }), ans('y', { updatedAt: 3 })]
    const m = mergeForms(here, backup)
    expect(m.answers.map((a) => [a.id, a.player])).toEqual([['x', 'neu'], ['y', 'y']])
    expect(m.archive.map((s) => s.id)).toEqual(['s2', 's1'])
    expect(m.header).toEqual(here.header)
  })
})
