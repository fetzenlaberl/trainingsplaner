import { describe, expect, it } from 'vitest'
import { clubFromData } from './club'
import { draftManifest, manifestFromData, signerNames, topReasons } from './manifest'
import { emptyAnswer, emptyData, type Answer } from './questionnaire'

function form() {
  const f = emptyData()
  f.header = { ...f.header, club: 'SK Beispiel', team: 'Kampfmannschaft' }
  f.club = clubFromData({ tag: 'voigas Beispiel', mountain: { start: 14, min: 12, max: 9 }, principles: [{ code: 'P1', text: 'Hilf dem Ball' }, { code: 'P2', text: 'Kompakt' }], virtues: [{ name: 'Virtus', meaning: 'Mut' }], coach: { name: 'Trainer T', philosophy: 'Positionsspiel' } })
  const a = (id: string, patch: Partial<Answer>) => ({ ...emptyAnswer(id, 0, id), ...patch })
  f.answers = [
    a('Anna', { reasons: ['Freunde', 'Spaß', ''], dream: '5', minimum: '9', guessPlace: '6', values: ['Teamgeist', 'Mut'], valueNotes: { Teamgeist: 'Einer für alle' }, role: 'leader', captain: 'Ben', roommates: ['Ben', '', ''], principleRatings: { P1: 2, P2: 4 } }),
    a('Ben', { reasons: ['freunde', '', ''], dream: '3', minimum: '7', guessPlace: '4', values: ['Teamgeist'], role: 'worker', captain: 'Anna', principleRatings: { P1: 3, P2: 5 } }),
  ]
  return f
}

describe('manifest draft', () => {
  it('builds the paragraphs from the evaluation', () => {
    const m = draftManifest(form(), new Date(2027, 1, 10))
    const text = m.sections.map((s) => s.body).join('\n')
    expect(m.credit).toBe('erarbeitet im Februar 2027 in SK Beispiel (Trainer T)')
    expect(m.subtitle).toContain('SK Beispiel')
    expect(text).toContain('Uns motiviert: Freunde; Spaß.')
    expect(text).toContain('Teamgeist (2) – Einer für alle')
    expect(text).toContain('Mut (1)')
    expect(text).toContain('Platz 14')
    expect(text).toContain('Platz 4 an und als Minimalziel Platz 8')
    expect(text).toContain('1 × Anführer, 1 × Arbeiter')
    expect(text).toContain('P1: Hilf dem Ball')
    expect(text).toContain('Schwerpunkte der Vorbereitung')
    expect(m.declaration).toContain('(02/2027)')
    expect(m.slogan).toBe('voigas Beispiel')
  })

  it('never names single children', () => {
    const m = draftManifest(form())
    const all = JSON.stringify(m)
    expect(all).not.toMatch(/Kapitän|Zimmer|Kommando/)
  })

  it('counts equal reasons once, most named first', () => {
    expect(topReasons(['Freunde', ' freunde ', 'Spaß', 'Spaß', 'Spaß'])).toEqual(['Spaß', 'Freunde'])
  })

  it('lists the signers and repairs stored manifests', () => {
    const f = form()
    expect(signerNames(f)).toEqual(['Anna', 'Ben'])
    f.settings.squad = ['Zoe', 'Zoe', 'Adam']
    expect(signerNames(f)).toEqual(['Adam', 'Zoe'])
    expect(manifestFromData({ sections: [{ key: 'a', heading: 'h', body: 'b' }, 5], declaration: 3 })?.sections).toHaveLength(1)
    expect(manifestFromData({ sections: [] })).toBeNull()
  })
})
