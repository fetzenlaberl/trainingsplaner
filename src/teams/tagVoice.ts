// Voice and text commands for live tagging, e.g. "10 Pass plus", "zehn Zweikampf minus",
// "Gegner Pressing erfolgreich", "7 Schuss daneben Strafraum", "T Ballgewinn".
// Pure function: the words are read in any order; unknown words make the command fail, so a
// misheard sentence never becomes a wrong tag.

import type { TagSide } from './matchTagData'
import { TAG_ACTIONS, type TagActionDef, type TagActionId } from './tagActions'

export interface VoicePlayer {
  id: string
  number: string
}

export interface VoiceContext {
  /** Own players on the pitch */
  onPitch: VoicePlayer[]
  /** Own goalkeepers (squad position TW) */
  keeperIds: string[]
  /** Scouting: single opponent players can be named ("Gegner 9 …") */
  scouting: boolean
  opponents: VoicePlayer[]
}

export type VoicePlace = 'box' | 'outside'

export const PLACE_NOTES: Record<VoicePlace, string> = { box: 'Strafraum', outside: 'außerhalb' }

export interface VoiceCommand {
  side: TagSide
  playerId: string | null
  action: TagActionId
  result: string
  place: VoicePlace | null
  /** Way a set piece is taken ('Ecke kurz'), if named */
  variant?: string
}

export type VoiceResult = { ok: true; command: VoiceCommand } | { ok: false; error: string }

/** Lower case, umlauts as ae/oe/ue, ß as ss, + and − as words of their own. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/\+/g, ' plus ')
    .replace(/[−–-]/g, ' minus ')
    .replace(/[.,;:!?„“"'()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Words that belong together and may come apart in speech recognition. */
const PHRASES: [RegExp, string][] = [
  [/\bball (gewinn|eroberung|verlust)\b/g, 'ball$1'],
  [/\bauf (das |s )?tor\b/g, 'aufstor'],
  [/\baufs tor\b/g, 'aufstor'],
  [/\blanger? ball\b/g, 'langerball'],
  [/\bgross chance\b/g, 'grosschance'],
  [/\bvor (dem )?gegentor\b/g, 'gegentor'],
  [/\bspiel verlagerung\b/g, 'spielverlagerung'],
  [/\bzwei kampf\b/g, 'zweikampf'],
  [/\bnicht gelungen\b/g, 'misslungen'],
]

const FILLER = new Set(['und', 'der', 'die', 'das', 'den', 'ein', 'eine', 'einen', 'von', 'mit', 'vom', 'im', 'aus', 'dem', 'nummer', 'nr', 'spieler', 'war', 'ist', 'hat', 'ok', 'okay', 'bitte'])

const ACTION_WORDS: Record<string, TagActionId> = {
  pass: 'pass',
  passspiel: 'pass',
  abspiel: 'pass',
  zuspiel: 'pass',
  zweikampf: 'duel',
  duell: 'duel',
  schuss: 'shot',
  torschuss: 'shot',
  abschluss: 'shot',
  ballgewinn: 'recovery',
  balleroberung: 'recovery',
  ballverlust: 'loss',
  flanke: 'cross',
  angriff: 'attack',
  spielverlagerung: 'switch',
  verlagerung: 'switch',
  pressing: 'press',
  grosschance: 'chance',
  torchance: 'chance',
  rettungstat: 'rescue',
  rettung: 'rescue',
  glanztat: 'keeper',
  torwartparade: 'keeper',
  ecke: 'corner',
  eckball: 'corner',
  freistoss: 'freekick',
  strafstoss: 'penalty',
  einwurf: 'throwin',
  fehler: 'error',
  patzer: 'error',
}

const PLUS = ['plus', 'gut', 'gelungen', 'positiv', 'gewonnen', 'angekommen']
const MINUS = ['minus', 'schlecht', 'misslungen', 'negativ', 'verloren', 'fehlpass']

/** Words for each result of an action (normalized). */
const RESULT_WORDS: Partial<Record<TagActionId, Record<string, string[]>>> = {
  pass: { plus: PLUS, minus: MINUS },
  duel: { plus: PLUS, minus: MINUS },
  cross: { plus: PLUS, minus: MINUS },
  shot: { goal: ['tor', 'treffer', 'goal'], onTarget: ['aufstor', 'gehalten', 'drauf', 'parade'], wide: ['daneben', 'vorbei', 'drueber', 'ueber'], blocked: ['geblockt', 'abgeblockt', 'block', 'blockiert'] },
  attack: { combination: ['kombination', 'kombiniert'], longBall: ['langerball', 'lang'], counter: ['konter', 'umschalten'] },
  press: { won: ['erfolgreich', 'gewonnen', 'plus', 'gut'], beaten: ['ueberspielt', 'minus', 'schlecht', 'erfolglos'] },
  chance: { created: ['herausgespielt', 'kreiert', 'vorbereitet', 'plus'], missed: ['vergeben', 'verschossen', 'minus'] },
  keeper: { save: ['gehalten', 'normal'], bigSave: ['elfer', 'elfmeter', 'gross'] },
  corner: { shot: ['gefaehrlich', 'abgeschlossen', 'kopfball'], goalAfter: ['tor', 'treffer', 'torerfolg'], cleared: ['geklaert', 'verteidigt', 'abgewehrt'] },
  freekick: { goal: ['tor', 'treffer'], shot: ['gefaehrlich', 'abgeschlossen'], cleared: ['geklaert', 'verteidigt', 'abgewehrt'] },
  penalty: { goal: ['tor', 'treffer'], saved: ['gehalten', 'parade'], missed: ['verschossen', 'daneben', 'vorbei'] },
  throwin: { kept: ['behalten', 'plus', 'gut', 'gelungen'], lost: ['verloren', 'minus', 'schlecht'] },
  error: { toGoal: ['gegentor', 'tor'], penalty: ['elfer', 'elfmeter'] },
}

/** Words for the ways of taking a set piece (normalized). */
const VARIANT_WORDS: Partial<Record<TagActionId, Record<string, string[]>>> = {
  corner: { short: ['kurz', 'kurze'], inswing: ['innenschwinger', 'innen'], outswing: ['aussenschwinger', 'aussen'] },
  freekick: { direct: ['direkt', 'direkter'], cross: ['hereingabe', 'hoch'], short: ['kurz', 'kurzer'] },
  throwin: { short: ['kurz', 'kurzer'], long: ['lang', 'langer', 'weit'] },
}

const ANY_VARIANT = new Set(Object.values(VARIANT_WORDS).flatMap((r) => Object.values(r!).flat()))

function variantFor(action: TagActionDef, word: string): string | null {
  const words = VARIANT_WORDS[action.id]
  if (!words) return null
  for (const [id, list] of Object.entries(words)) if (list.includes(word)) return id
  return null
}

const PLACE_WORDS: Record<string, VoicePlace> = {
  strafraum: 'box',
  sechzehner: 'box',
  ausserhalb: 'outside',
  draussen: 'outside',
  distanz: 'outside',
  fernschuss: 'outside',
}

const KEEPER_WORDS = new Set(['t', 'tw', 'torwart', 'tormann', 'goalie', 'keeper'])
const OPPONENT_WORDS = new Set(['gegner', 'gegners'])
const OWN_WORDS = new Set(['wir', 'uns', 'team', 'mannschaft'])

const UNITS = ['', 'ein', 'zwei', 'drei', 'vier', 'fuenf', 'sechs', 'sieben', 'acht', 'neun']
const SMALL: Record<string, number> = {
  eins: 1,
  zwei: 2,
  zwo: 2,
  drei: 3,
  vier: 4,
  fuenf: 5,
  sechs: 6,
  sieben: 7,
  acht: 8,
  neun: 9,
  zehn: 10,
  elf: 11,
  zwoelf: 12,
  dreizehn: 13,
  vierzehn: 14,
  fuenfzehn: 15,
  sechzehn: 16,
  siebzehn: 17,
  achtzehn: 18,
  neunzehn: 19,
}
const TENS: Record<string, number> = { zwanzig: 20, dreissig: 30, vierzig: 40, fuenfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 }

/** "10", "zehn", "einundzwanzig" … → 1–99; null for anything else. */
export function numberWord(word: string): number | null {
  if (/^\d{1,2}$/.test(word)) {
    const n = Number(word)
    return n >= 1 ? n : null
  }
  if (word in SMALL) return SMALL[word]
  if (word in TENS) return TENS[word]
  const m = /^([a-z]+)und([a-z]+)$/.exec(word)
  if (m && m[2] in TENS) {
    const unit = UNITS.indexOf(m[1])
    if (unit > 0) return TENS[m[2]] + unit
  }
  return null
}

const byNumber = (players: VoicePlayer[], n: number) => players.find((p) => Number.parseInt(p.number, 10) === n)

function resultFor(action: TagActionDef, word: string): string | null {
  const words = RESULT_WORDS[action.id]
  if (!words) return null
  for (const [id, list] of Object.entries(words)) if (list.includes(word)) return id
  return null
}

/** Words that are a result of some action (to know them before the action is known). */
const ANY_RESULT = new Set(Object.values(RESULT_WORDS).flatMap((r) => Object.values(r!).flat()))

function resultHint(action: TagActionDef): string {
  return action.results.map((r) => r.label || r.short).join(', ')
}

export function parseTagCommand(text: string, ctx: VoiceContext): VoiceResult {
  let s = normalize(text)
  for (const [re, to] of PHRASES) s = s.replace(re, to)
  const words = s.split(' ').filter(Boolean)
  if (words.length === 0) return { ok: false, error: 'Kein Befehl.' }

  let opponent = false
  let own = false
  let keeper = false
  let number: number | null = null
  let actionId: TagActionId | null = null
  let place: VoicePlace | null = null
  const resultWords: string[] = []
  const variantWords: string[] = []
  const unknown: string[] = []

  for (const w of words) {
    if (OPPONENT_WORDS.has(w)) opponent = true
    else if (OWN_WORDS.has(w)) own = true
    else if (KEEPER_WORDS.has(w)) keeper = true
    else if (w in ACTION_WORDS) {
      if (actionId && actionId !== ACTION_WORDS[w]) return { ok: false, error: 'Bitte nur eine Aktion nennen.' }
      actionId = ACTION_WORDS[w]
    } else if (w in PLACE_WORDS) place = PLACE_WORDS[w]
    else if (ANY_RESULT.has(w)) resultWords.push(w)
    else if (ANY_VARIANT.has(w)) variantWords.push(w)
    else if (numberWord(w) !== null) {
      if (number !== null) return { ok: false, error: 'Bitte nur eine Nummer nennen.' }
      number = numberWord(w)
    } else if (!FILLER.has(w)) unknown.push(w)
  }

  if (unknown.length > 0) return { ok: false, error: `Nicht verstanden: „${unknown.join(' ')}“` }
  if (!actionId) return { ok: false, error: 'Welche Aktion? (z. B. Pass, Zweikampf, Schuss)' }
  const action = TAG_ACTIONS.find((a) => a.id === actionId)!

  // A word that is a result of another action but a variant here ("Einwurf lang") is a variant.
  for (const w of [...resultWords]) {
    if (resultFor(action, w) === null && variantFor(action, w) !== null) {
      resultWords.splice(resultWords.indexOf(w), 1)
      variantWords.push(w)
    }
  }
  let variant: string | undefined
  if (variantWords.length > 0) {
    const found = [...new Set(variantWords.map((w) => variantFor(action, w)))]
    if (found.includes(null)) return { ok: false, error: `Das passt nicht zu ${action.label}: ${variantWords.join(' ')}` }
    if (found.length > 1) return { ok: false, error: 'Bitte nur eine Art nennen.' }
    variant = found[0]!
  }

  // Result: actions with one result need none; otherwise exactly one matching word.
  let result: string | null = null
  if (action.results.length === 1) {
    if (resultWords.length > 0) return { ok: false, error: `${action.label} hat kein Ergebnis.` }
    result = action.results[0].id
  } else {
    const found = [...new Set(resultWords.map((w) => resultFor(action, w)))]
    if (found.includes(null)) return { ok: false, error: `Ergebnis passt nicht zu ${action.label}: ${resultHint(action)}?` }
    if (found.length === 0) return { ok: false, error: `Ergebnis fehlt: ${resultHint(action)}?` }
    if (found.length > 1) return { ok: false, error: 'Bitte nur ein Ergebnis nennen.' }
    result = found[0]
  }
  if (place && action.id !== 'shot' && !action.location) return { ok: false, error: `Bei ${action.label} gibt es keinen Ort.` }

  if (opponent && (own || keeper)) return { ok: false, error: 'Wir oder Gegner?' }
  const command = (side: TagSide, playerId: string | null): VoiceResult => ({ ok: true, command: { side, playerId, action: action.id, result: result!, place, ...(variant ? { variant } : {}) } })

  if (opponent) {
    if (number === null || action.teamOnly) return command('opponent', null)
    if (!ctx.scouting) return { ok: false, error: 'Einzelne Gegnerspieler nur bei Gegnerbeobachtung.' }
    const p = byNumber(ctx.opponents, number)
    return p ? command('opponent', p.id) : { ok: false, error: `Gegner ${number} ist nicht in der Liste.` }
  }

  if (action.teamOnly) return command('own', null)
  if (keeper && number !== null) return { ok: false, error: 'Torwart oder Nummer?' }
  if (keeper) {
    const k = ctx.onPitch.find((p) => ctx.keeperIds.includes(p.id))
    return k ? command('own', k.id) : { ok: false, error: 'Kein Torwart auf dem Feld (Position TW im Kader).' }
  }
  if (number === null) return { ok: false, error: 'Welcher Spieler? (Nummer nennen)' }
  const p = byNumber(ctx.onPitch, number)
  return p ? command('own', p.id) : { ok: false, error: `Nr. ${number} ist nicht auf dem Feld.` }
}

/** First alternative of the speech recognition that is a valid command, else the error of the first one. */
export function parseAlternatives(texts: string[], ctx: VoiceContext): VoiceResult & { text: string } {
  let first: (VoiceResult & { text: string }) | null = null
  for (const text of texts) {
    const r = { ...parseTagCommand(text, ctx), text }
    if (r.ok) return r
    first ??= r
  }
  return first ?? { ok: false, error: 'Nichts verstanden.', text: '' }
}
