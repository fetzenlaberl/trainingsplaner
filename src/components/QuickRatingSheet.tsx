import { useRef } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import {
  isMotm,
  MARK_LEVELS,
  markColor,
  markText,
  notPlayed,
  NOT_PLAYED,
  ratingTotal,
  teamAverage,
  withMotm,
  withScore,
  type Ratings,
} from '../teams/performance'
import { playerLabel, type TeamPlayer } from '../teams/team'

/** Dark text on the light colours (yellow, grey), white on the others. */
const textOn = (n: number) => (n === 3 || n === NOT_PLAYED ? '#0f172a' : '#ffffff')
/** 0 … 5 from left to right */
const LEVELS = [...MARK_LEVELS].sort((a, b) => a.mark - b.mark)

/**
 * "⚡ Schnell bewerten": full-screen sheet for the phone at the pitch – per player six big
 * coloured buttons 0–5 and 🏆. Every tap is stored at once (same ratings as "⭐ Bewertung").
 */
export function QuickRatingSheet({
  title,
  players,
  ratings,
  onChange,
  onClose,
  hints = {},
}: {
  title: string
  players: TeamPlayer[]
  ratings: Ratings | undefined
  onChange: (r: Ratings | null) => void
  onClose: () => void
  /** Short line per player id, e.g. "67 Min." */
  hints?: Record<string, string>
}) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const detailed = ratings?.detailed === true
  const rated = players.filter((p) => ratingTotal(ratings, p.id) !== null || notPlayed(ratings, p.id)).length
  const average = teamAverage(
    ratings,
    players.map((p) => p.id),
  )

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label="Schnell bewerten"
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex flex-col bg-slate-950 text-slate-100 outline-none"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <header className="flex items-center gap-2 border-b border-slate-800 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold">⚡ Schnell bewerten</h2>
          <p className="truncate text-xs text-slate-400">
            {title} · {rated} von {players.length} · Ø {markText(average)}
          </p>
        </div>
        <button type="button" className="min-h-11 rounded-lg bg-emerald-600 px-4 font-semibold" onClick={onClose}>
          Fertig
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        {detailed && (
          <p className="mb-2 rounded-lg bg-slate-800 px-3 py-2 text-sm text-slate-300">
            Diese Bewertung läuft mit Eigenschaften – die Punkte gibst du unter „⭐ Bewertung“ ein. Hier: „0“ für nicht eingesetzt und 🏆.
          </p>
        )}
        <ul className="mx-auto flex max-w-xl flex-col gap-2">
          {players.map((p) => {
            const score = ratings?.players[p.id]?.score
            const total = ratingTotal(ratings, p.id)
            const out = notPlayed(ratings, p.id)
            const name = playerLabel(p) || 'Ohne Namen'
            return (
              <li key={p.id} className={`rounded-xl border border-slate-800 bg-slate-900 p-2 ${out ? 'opacity-70' : ''}`}>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
                  {hints[p.id] && <span className="text-xs text-slate-400">{hints[p.id]}</span>}
                  {detailed && total !== null && (
                    <span className="text-sm font-bold tabular-nums" style={{ color: markColor(total) }}>
                      {markText(total)}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-pressed={isMotm(ratings, p.id)}
                    aria-label={`Man of the Match: ${name}`}
                    disabled={out}
                    onClick={() => onChange(withMotm(ratings, p.id))}
                    className={`flex h-11 min-w-11 items-center justify-center rounded-lg text-xl disabled:opacity-30 ${
                      isMotm(ratings, p.id) ? 'bg-amber-500 shadow' : 'bg-slate-800 grayscale'
                    }`}
                  >
                    🏆
                  </button>
                </div>
                <div role="group" aria-label={`Note ${name}`} className="grid grid-cols-6 gap-1">
                  {LEVELS.filter((l) => !detailed || l.mark === NOT_PLAYED).map((l) => {
                    const chosen = score === l.mark
                    return (
                      <button
                        key={l.mark}
                        type="button"
                        aria-pressed={chosen}
                        title={`${l.mark} – ${l.name}`}
                        onClick={() => onChange(withScore(ratings, p.id, chosen ? null : l.mark))}
                        className={`flex min-h-12 flex-col items-center justify-center rounded-lg text-lg leading-none font-bold transition-transform active:scale-95 ${
                          chosen ? 'ring-2 ring-white' : 'opacity-35'
                        }`}
                        style={{ backgroundColor: l.color, color: textOn(l.mark) }}
                      >
                        {l.mark}
                        <span className="mt-0.5 hidden text-[10px] font-medium sm:block">{l.name}</span>
                      </button>
                    )
                  })}
                </div>
              </li>
            )
          })}
        </ul>
        <p className="mx-auto mt-3 max-w-xl text-xs text-slate-500">
          5 sehr gut · 4 gut · 3 Durchschnitt · 2 schwach · 1 Totalversager · 0 nicht eingesetzt (zählt in keinem Schnitt). Nochmal tippen nimmt die Note weg. Alles wird sofort gespeichert.
        </p>
      </div>
    </div>
  )
}
