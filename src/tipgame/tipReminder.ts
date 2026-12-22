// Reminder "Noch nicht getippt": which matches a fellow player can still tip but has not tipped.
// Works without a server push: the round shows it as soon as it is opened.

import { started, type TipGame, type TipMatch } from './tipGame'

export interface OpenTips {
  /** Matches that have not kicked off and have no own tip (soonest first; matches without a time last) */
  matches: TipMatch[]
  /** The soonest of them with a known kick-off */
  next: TipMatch | null
}

const sortKey = (m: TipMatch) => (m.date ? `${m.date}T${m.time || '00:00'}` : '9999')

/** Open matches without a tip of that player; `now` as "YYYY-MM-DDTHH:MM". */
export function openTips(game: Pick<TipGame, 'days' | 'tips'>, player: string, now: string): OpenTips {
  const matches = game.days
    .flatMap((d) => d.matches)
    .filter((m) => !m.result && !started(m, now) && !game.tips[m.id]?.[player])
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
  return { matches, next: matches.find((m) => m.date) ?? null }
}

/** "heute 15:30", "morgen 20:45", "Sa 12.01. 15:30" – with `today` as "YYYY-MM-DD". */
export function whenText(m: Pick<TipMatch, 'date' | 'time'>, today: string): string {
  const time = m.time ? ` ${m.time}` : ''
  if (m.date === today) return `heute${time}`
  const t = new Date(`${today}T12:00:00`)
  t.setDate(t.getDate() + 1)
  const tomorrow = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
  if (m.date === tomorrow) return `morgen${time}`
  const [y, mo, d] = m.date.split('-').map(Number)
  const day = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(y, mo - 1, d).getDay()]
  return `${day} ${String(d).padStart(2, '0')}.${String(mo).padStart(2, '0')}.${time}`
}
