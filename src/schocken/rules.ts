// Schocken: the dice game with three dice and 13 discs. Value and rank of a throw, discs it gives
// and the cash penalties. Defaults follow the house rules of our regulars' table:
//   Schock aus (1-1-1) > Jule (1-2-4, 7 discs) > Schock 6 … Schock 4 > 5-5-5 > Schock 3 > General
//   (three of a kind) > Schock 2 > Straßen (4-5-6 > 3-4-5 > 2-3-4 > 1-2-3) > Hausnummer > 1-2-2.

export type ComboKind = 'schockAus' | 'jule' | 'schock' | 'general' | 'street' | 'number' | 'oneTwoTwo'

export interface ThrowValue {
  /** Dice sorted ascending, e.g. "116" */
  key: string
  /** Higher = better */
  rank: number
  /** Discs the loser of the round gets */
  discs: number
  name: string
  kind: ComboKind
}

const SPECIAL: Record<string, Omit<ThrowValue, 'key'>> = {
  '111': { rank: 100, discs: 13, name: 'Schock aus', kind: 'schockAus' },
  '124': { rank: 99, discs: 7, name: 'Jule', kind: 'jule' },
  '116': { rank: 98, discs: 6, name: 'Schock 6', kind: 'schock' },
  '115': { rank: 97, discs: 5, name: 'Schock 5', kind: 'schock' },
  '114': { rank: 96, discs: 4, name: 'Schock 4', kind: 'schock' },
  '555': { rank: 95, discs: 3, name: 'Fünfer-General', kind: 'general' },
  '113': { rank: 94, discs: 3, name: 'Schock 3', kind: 'schock' },
  '666': { rank: 93.6, discs: 3, name: 'General 6', kind: 'general' },
  '444': { rank: 93.4, discs: 3, name: 'General 4', kind: 'general' },
  '333': { rank: 93.3, discs: 3, name: 'General 3', kind: 'general' },
  '222': { rank: 93.2, discs: 3, name: 'General 2', kind: 'general' },
  '112': { rank: 92, discs: 2, name: 'Schock 2', kind: 'schock' },
  '456': { rank: 91, discs: 2, name: 'Straße 4-5-6', kind: 'street' },
  '345': { rank: 90.8, discs: 2, name: 'Straße 3-4-5', kind: 'street' },
  '234': { rank: 90.6, discs: 2, name: 'Straße 2-3-4', kind: 'street' },
  '123': { rank: 90.4, discs: 2, name: 'Straße 1-2-3', kind: 'street' },
  '122': { rank: -1, discs: 1, name: '1-2-2', kind: 'oneTwoTwo' },
}

export class SchockError extends Error {}

/** "642", "6 4 2" or "6-4-2" → "246"; null if it is not three dice 1–6. */
export function rollKey(input: string): string | null {
  const digits = input.replace(/[\s,.\-/]/g, '')
  if (!/^[1-6]{3}$/.test(digits)) return null
  return digits.split('').sort().join('')
}

export function throwValue(input: string): ThrowValue {
  const key = rollKey(input)
  if (!key) throw new SchockError('Drei Würfel von 1 bis 6 eingeben, z. B. 642.')
  const special = SPECIAL[key]
  if (special) return { key, ...special }
  // Hausnummer: highest die first, e.g. 6-5-2 → 652
  const high = key.split('').reverse().join('')
  return { key, rank: Number(high) / 1000, discs: 1, name: `Hausnummer ${high}`, kind: 'number' }
}

/** The throws offered as quick buttons, best first. */
export const QUICK_ROLLS = ['111', '124', '116', '115', '114', '555', '113', '666', '444', '333', '222', '112', '456', '345', '234', '123', '122']

export interface Penalties {
  /** Cents for a Schock aus */
  schockAus: number
  /** Cents for a Schock aus served in one throw (or with "Bauchstich") */
  schockAusServed: number
  /** Cents for 5-5-5 */
  fiveGeneral: number
  /** Cents for 1-2-2 */
  oneTwoTwo: number
}

export const DEFAULT_PENALTIES: Penalties = { schockAus: 100, schockAusServed: 200, fiveGeneral: 100, oneTwoTwo: 100 }

/** Cash penalty of a throw in cents (0 = none). */
export function penaltyOf(v: ThrowValue, served: boolean, p: Penalties): number {
  if (v.key === '111') return served ? p.schockAusServed : p.schockAus
  if (v.key === '555') return p.fiveGeneral
  if (v.key === '122') return p.oneTwoTwo
  return 0
}

/** "1,50 €" */
export const euro = (cents: number) => (cents / 100).toLocaleString('de-AT', { style: 'currency', currency: 'EUR' })

/** Rule overview for the "Regeln" tab: combos with discs, best first. */
export function ruleTable(): ThrowValue[] {
  return [...QUICK_ROLLS.map(throwValue)].sort((a, b) => b.rank - a.rank)
}
