import { describe, expect, it } from 'vitest'
import { createTeam, type TeamPlayer } from './team'
import type { PlayerTalk } from './playerTalks'
import { talkPdf, talkSigners } from './talkPdf'

const talk: PlayerTalk = { id: 'a', date: '2026-12-01', people: ['player', 'parents'], discussed: 'Schulstress', agreed: '- Mehr reden\n- Linker Fuss' }
const player: TeamPlayer = {
  id: 'p',
  name: 'Ben Muster',
  number: '4',
  position: null,
  starter: false,
  profile: { strengths: '', weaknesses: 'Kopfballschwach', goals: [], ratings: [], observations: [{ id: 'o', date: '2026-11-30', text: 'Wirkte muede' }], talks: [talk] },
}
const team = { ...createTeam(1, '#dc2626'), name: 'Testteam', players: [player] }
const read = async (t: PlayerTalk, discussed?: boolean) => {
  const { blob, fileName } = await talkPdf(team, player, t, discussed)
  return { fileName, text: new TextDecoder('latin1').decode(await blob.arrayBuffer()) }
}

describe('talk sheet', () => {
  it('prints agreements, but what was discussed only when asked and observations never', async () => {
    const plain = await read(talk)
    expect(plain.fileName).toBe('Gesprächsblatt Ben Muster 2026-12-01.pdf')
    for (const t of ['Ben Muster', 'Mehr reden', 'Linker Fuss', 'Unterschrift Eltern']) expect(plain.text).toContain(t)
    expect(plain.text).not.toContain('Schulstress')
    const full = await read(talk, true)
    expect(full.text).toContain('Schulstress')
    for (const t of ['Wirkte muede', 'Kopfballschwach']) expect(full.text).not.toContain(t)
  })

  it('continues long talks on a second page and works without agreements', async () => {
    expect((await read({ ...talk, agreed: Array.from({ length: 60 }, (_, i) => `Punkt ${i}`).join('\n') })).text).toContain('Seite 2 von')
    expect((await read({ ...talk, agreed: '' })).text).toContain('Unterschrift Trainer')
  })

  it('lets everybody sign who took part, the coach always', () => {
    expect(talkSigners(talk)).toEqual(['Spieler', 'Eltern', 'Trainer'])
    expect(talkSigners({ ...talk, people: ['staff'] })).toEqual(['Trainer'])
  })
})
