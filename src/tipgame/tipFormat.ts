import type { Score } from './tipGame'

/** Colour of a tip's points: exact = green, right tendency = light green, wrong = grey. */
export function pointsClass(points: number | null, exact: boolean, tendency: boolean): string {
  if (points === null) return 'text-slate-500'
  if (exact) return 'bg-emerald-600 text-white'
  if (tendency) return 'bg-emerald-900/70 text-emerald-100'
  return 'bg-slate-800 text-slate-400'
}

export const scoreText = (s: Score | null | undefined) => (s ? `${s.home}:${s.away}` : '–')
