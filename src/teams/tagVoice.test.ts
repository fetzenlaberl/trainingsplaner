import { describe, expect, it } from 'vitest'
import { normalize, numberWord, parseAlternatives, parseTagCommand, type VoiceContext } from './tagVoice'

const ctx: VoiceContext = {
  onPitch: [
    { id: 'p1', number: '1' },
    { id: 'p7', number: '7' },
    { id: 'p10', number: '10' },
    { id: 'p23', number: '23' },
  ],
  keeperIds: ['p1'],
  scouting: false,
  opponents: [],
}
const scouting: VoiceContext = { ...ctx, scouting: true, opponents: [{ id: 'o9', number: '9' }] }

const ok = (text: string, c = ctx) => {
  const r = parseTagCommand(text, c)
  if (!r.ok) throw new Error(`${text}: ${r.error}`)
  return r.command
}
const error = (text: string, c = ctx) => {
  const r = parseTagCommand(text, c)
  if (r.ok) throw new Error(`${text} should fail`)
  return r.error
}

describe('number words', () => {
  it('reads digits and German words from 1 to 99', () => {
    expect(numberWord('10')).toBe(10)
    expect(numberWord('0')).toBe(null)
    expect(numberWord('100')).toBe(null)
    expect(numberWord('eins')).toBe(1)
    expect(numberWord('zwo')).toBe(2)
    expect(numberWord('zehn')).toBe(10)
    expect(numberWord('zwoelf')).toBe(12)
    expect(numberWord('siebzehn')).toBe(17)
    expect(numberWord('zwanzig')).toBe(20)
    expect(numberWord('dreiundzwanzig')).toBe(23)
    expect(numberWord('einundneunzig')).toBe(91)
    expect(numberWord('neunundneunzig')).toBe(99)
    expect(numberWord('pass')).toBe(null)
  })

  it('normalizes umlauts, signs and punctuation', () => {
    expect(normalize('Überspielt, Außerhalb!')).toBe('ueberspielt ausserhalb')
    expect(normalize('10 Pass+')).toBe('10 pass plus')
    expect(normalize('Zweikampf −')).toBe('zweikampf minus')
  })
})

describe('commands for own players', () => {
  it('understands number, action and result in any order', () => {
    expect(ok('10 Pass plus')).toEqual({ side: 'own', playerId: 'p10', action: 'pass', result: 'plus', place: null })
    expect(ok('zehn Zweikampf minus')).toMatchObject({ playerId: 'p10', action: 'duel', result: 'minus' })
    expect(ok('Pass gelungen Nummer 7')).toMatchObject({ playerId: 'p7', action: 'pass', result: 'plus' })
    expect(ok('dreiundzwanzig Flanke +')).toMatchObject({ playerId: 'p23', action: 'cross', result: 'plus' })
    expect(ok('7 Zweikampf gewonnen')).toMatchObject({ result: 'plus' })
  })

  it('reads shots with result and place', () => {
    expect(ok('7 Schuss daneben Strafraum')).toMatchObject({ playerId: 'p7', action: 'shot', result: 'wide', place: 'box' })
    expect(ok('10 Schuss aufs Tor')).toMatchObject({ result: 'onTarget' })
    expect(ok('10 Schuss auf das Tor außerhalb')).toMatchObject({ result: 'onTarget', place: 'outside' })
    expect(ok('10 Schuss Tor')).toMatchObject({ result: 'goal' })
    expect(ok('10 Schuss geblockt')).toMatchObject({ result: 'blocked' })
  })

  it('needs no result for actions with one result, and splits words the recognizer cut', () => {
    expect(ok('10 Ballgewinn')).toMatchObject({ action: 'recovery', result: 'done' })
    expect(ok('10 Ball Verlust')).toMatchObject({ action: 'loss', result: 'done' })
    expect(error('10 Ballgewinn plus')).toBe('Ballgewinn hat kein Ergebnis.')
  })

  it('knows the goalkeeper', () => {
    expect(ok('T Ballgewinn')).toMatchObject({ playerId: 'p1', action: 'recovery' })
    expect(ok('Tormann Pass minus')).toMatchObject({ playerId: 'p1', result: 'minus' })
    expect(error('Torwart Pass plus', { ...ctx, keeperIds: [] })).toMatch(/Kein Torwart/)
  })

  it('refuses unclear commands instead of guessing', () => {
    expect(error('99 Pass plus')).toBe('Nr. 99 ist nicht auf dem Feld.')
    expect(error('Pass plus')).toMatch(/Welcher Spieler/)
    expect(error('10 Pass')).toMatch(/Ergebnis fehlt: gelungen, misslungen/)
    expect(error('10 Pass daneben')).toMatch(/Ergebnis passt nicht/)
    expect(error('10 Pass plus minus')).toBe('Bitte nur ein Ergebnis nennen.')
    expect(error('10 Pass Zweikampf plus')).toBe('Bitte nur eine Aktion nennen.')
    expect(error('10 7 Pass plus')).toBe('Bitte nur eine Nummer nennen.')
    expect(error('10 Pass plus Banane')).toBe('Nicht verstanden: „banane“')
    expect(error('10 plus')).toMatch(/Welche Aktion/)
    expect(error('10 Pass plus Strafraum')).toBe('Bei Pass gibt es keinen Ort.')
    expect(error('')).toBe('Kein Befehl.')
  })
})

describe('team actions and the opponent', () => {
  it('tags team actions for us or the opponent', () => {
    expect(ok('Gegner Pressing erfolgreich')).toEqual({ side: 'opponent', playerId: null, action: 'press', result: 'won', place: null })
    expect(ok('Pressing überspielt')).toMatchObject({ side: 'own', playerId: null, result: 'beaten' })
    expect(ok('Wir Angriff Konter')).toMatchObject({ side: 'own', action: 'attack', result: 'counter' })
    expect(ok('Angriff langer Ball')).toMatchObject({ result: 'longBall' })
    expect(ok('Spielverlagerung')).toMatchObject({ action: 'switch', result: 'done' })
    expect(ok('10 Pressing erfolgreich')).toMatchObject({ side: 'own', playerId: null })
  })

  it('tags the opponent as a team, single opponent players only when scouting', () => {
    expect(ok('Gegner Zweikampf plus')).toMatchObject({ side: 'opponent', playerId: null, action: 'duel' })
    expect(error('Gegner 9 Zweikampf plus')).toMatch(/nur bei Gegnerbeobachtung/)
    expect(ok('Gegner 9 Zweikampf plus', scouting)).toMatchObject({ side: 'opponent', playerId: 'o9' })
    expect(ok('Gegner neun Schuss daneben', scouting)).toMatchObject({ playerId: 'o9', result: 'wide' })
    expect(error('Gegner 4 Pass plus', scouting)).toBe('Gegner 4 ist nicht in der Liste.')
    expect(error('Gegner Torwart Pass plus')).toBe('Wir oder Gegner?')
  })

  it('takes the first alternative of the recognizer that makes sense', () => {
    const r = parseAlternatives(['zehn Pass Bus', '10 Pass plus'], ctx)
    expect(r).toMatchObject({ ok: true, text: '10 Pass plus' })
    expect(parseAlternatives(['Banane'], ctx)).toMatchObject({ ok: false, error: 'Nicht verstanden: „banane“' })
  })
})

describe('key moments for the rating', () => {
  it('reads big chances, rescues, saves and errors', () => {
    expect(ok('7 Großchance vergeben')).toMatchObject({ playerId: 'p7', action: 'chance', result: 'missed' })
    expect(ok('10 gross chance herausgespielt')).toMatchObject({ playerId: 'p10', action: 'chance', result: 'created' })
    expect(ok('23 Rettungstat')).toMatchObject({ playerId: 'p23', action: 'rescue', result: 'done' })
    expect(ok('Torwart Glanztat Elfer')).toMatchObject({ playerId: 'p1', action: 'keeper', result: 'bigSave' })
    expect(ok('7 Fehler vor dem Gegentor')).toMatchObject({ playerId: 'p7', action: 'error', result: 'toGoal' })
    expect(ok('7 Fehler Elfmeter')).toMatchObject({ action: 'error', result: 'penalty' })
  })
})
