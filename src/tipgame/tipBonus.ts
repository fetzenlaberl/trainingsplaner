// Special tips of a tip game ("Sondertipps"): questions for the whole season such as the champion,
// the relegated teams or the top scorer. Each right answer gives the question's points; a question
// can have several right answers (e.g. two relegated teams, separated by ";").

import type { TipGame } from './tipGame'

export interface BonusQuestion {
  id: string
  question: string
  /** Points per right answer, 1–50 */
  points: number
  /** Right answer(s), several separated by ";" – empty = not known yet */
  answer: string
  /** Tips may be given until this day (YYYY-MM-DD), empty = no deadline */
  until: string
  /** Tip per player id (several answers separated by ";") */
  tips: Record<string, string>
}

export const MAX_BONUS = 30
export const MAX_BONUS_POINTS = 50
const MAX_TEXT = 120

/** Ready-made questions to pick from. */
export const BONUS_PRESETS: { question: string; points: number }[] = [
  { question: 'Wer wird Meister?', points: 5 },
  { question: 'Wer steigt ab? (mehrere mit ; trennen)', points: 3 },
  { question: 'Wer wird Torschützenkönig?', points: 5 },
  { question: 'Wer gewinnt den Pokal?', points: 5 },
  { question: 'Wer gewinnt die Champions League?', points: 5 },
  { question: 'Wer wird Weltmeister / Europameister?', points: 5 },
]

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

export function createBonus(id: string, question = '', points = 5): BonusQuestion {
  return { id, question, points, answer: '', until: '', tips: {} }
}

/** Checked list for loading; tips of unknown players are dropped. */
export function bonusFromData(value: unknown, playerIds: Set<string>): BonusQuestion[] {
  const out: BonusQuestion[] = []
  for (const q of Array.isArray(value) ? value : []) {
    if (!isRecord(q) || typeof q.id !== 'string' || out.length >= MAX_BONUS || out.some((x) => x.id === q.id)) continue
    const question = text(q.question, MAX_TEXT)
    if (!question) continue
    const tips: Record<string, string> = {}
    if (isRecord(q.tips))
      for (const [playerId, t] of Object.entries(q.tips)) {
        const tip = text(t, MAX_TEXT)
        if (tip && playerIds.has(playerId)) tips[playerId] = tip
      }
    const points = typeof q.points === 'number' && Number.isInteger(q.points) && q.points >= 1 && q.points <= MAX_BONUS_POINTS ? q.points : 5
    out.push({ id: q.id, question, points, answer: text(q.answer, MAX_TEXT), until: typeof q.until === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(q.until) ? q.until : '', tips })
  }
  return out
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** "A; B" → ["a", "b"] (folded, without doubles) */
export const answerItems = (s: string): string[] => [...new Set(s.split(/[;\n]/).map(fold).filter(Boolean))]

/** Right items of one tip (at most as many as there are answers). Null while the answer is open. */
export function bonusHits(q: BonusQuestion, tip: string | undefined): number | null {
  const answers = answerItems(q.answer)
  if (!answers.length) return null
  if (!tip) return 0
  return answerItems(tip)
    .slice(0, answers.length)
    .filter((t) => answers.includes(t)).length
}

/** Special tip points per player id (only questions with an answer). */
export function bonusPoints(game: Pick<TipGame, 'bonus' | 'players'>): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(game.players.map((p) => [p.id, 0]))
  for (const q of game.bonus ?? [])
    for (const p of game.players) {
      const hits = bonusHits(q, q.tips[p.id])
      if (hits) out[p.id] += hits * q.points
    }
  return out
}

export function withBonus(game: TipGame, q: BonusQuestion, now: number): TipGame {
  const list = game.bonus ?? []
  const bonus = list.some((x) => x.id === q.id) ? list.map((x) => (x.id === q.id ? q : x)) : [...list, q].slice(0, MAX_BONUS)
  return { ...game, bonus, updatedAt: now }
}

export function withoutBonus(game: TipGame, id: string, now: number): TipGame {
  const bonus = (game.bonus ?? []).filter((x) => x.id !== id)
  const next: TipGame = { ...game, bonus, updatedAt: now }
  if (!bonus.length) delete next.bonus
  return next
}

export function withBonusTip(game: TipGame, id: string, playerId: string, tip: string, now: number): TipGame {
  return {
    ...game,
    bonus: (game.bonus ?? []).map((q) => {
      if (q.id !== id) return q
      const tips = { ...q.tips }
      const t = tip.slice(0, MAX_TEXT)
      if (t.trim()) tips[playerId] = t
      else delete tips[playerId]
      return { ...q, tips }
    }),
    updatedAt: now,
  }
}

/** Tips can still be given (no deadline, or the deadline day has not passed). `today` as YYYY-MM-DD. */
export const bonusOpen = (q: BonusQuestion, today: string) => !q.until || today <= q.until
