import { useState } from 'react'
import type { Match } from '../../teams/match'
import {
  MIN_RATING_MINUTES,
  pointsText,
  ratingBand,
  ratingsNow,
  ratingText,
  ROLE_LABELS,
  START_RATING,
  type PlayerMatchRating,
} from '../../teams/matchRating'
import type { Position } from '../../teams/team'

/** Coloured rating chip ("7,2"), grey dash without a rating. */
export function RatingChip({ rating, small = false }: { rating: number | null; small?: boolean }) {
  const size = small ? 'px-1 text-[10px]' : 'min-w-10 px-1.5 py-0.5 text-sm'
  if (rating === null) return <span className={`inline-block rounded bg-slate-700 text-center font-bold text-slate-300 ${size}`}>–</span>
  const band = ratingBand(rating)
  return (
    <span className={`inline-block rounded text-center font-bold text-white tabular-nums ${size}`} style={{ backgroundColor: band.color }} title={band.name}>
      {ratingText(rating)}
    </span>
  )
}

/** "Touchline-Note" of the own players: calculated from tags, events and score; tap a row for the moments behind it. */
export function MatchRatingTable({ match, positions }: { match: Match; positions: Record<string, Position | null> }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const rows = ratingsNow(match, positions, Date.now())
  if (rows.length === 0) return null
  return (
    <div>
      <h4 className="mb-1 text-sm font-semibold text-slate-200">Touchline-Note (nur Trainerteam)</h4>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-slate-400">
            <th className="py-1 text-left font-normal">Spieler</th>
            <th className="w-12 py-1 text-left font-normal">Rolle</th>
            <th className="w-12 py-1 text-right font-normal">Min.</th>
            <th className="w-16 py-1 text-right font-normal">Note</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <RatingRow key={r.playerId} row={r} open={openId === r.playerId} onToggle={() => setOpenId(openId === r.playerId ? null : r.playerId)} />
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-xs text-slate-500">
        Start {ratingText(START_RATING)}, jede getaggte Schlüsselaktion zählt plus oder minus, gewichtet nach Rolle (Position im Kader). Note ab {MIN_RATING_MINUTES} Minuten,
        Skala 3,0–10,0. Zeile antippen zeigt, woraus die Note besteht.
      </p>
    </div>
  )
}

function RatingRow({ row, open, onToggle }: { row: PlayerMatchRating; open: boolean; onToggle: () => void }) {
  return (
    <>
      <tr className="cursor-pointer border-t border-slate-800 text-slate-200 hover:bg-slate-800/60" onClick={onToggle} aria-expanded={open}>
        <td className="py-1.5 pr-2">
          <span className="mr-1 text-slate-400 tabular-nums">{row.number || '–'}</span>
          {row.name}
        </td>
        <td className="py-1.5 text-xs text-slate-400">{row.role ? ROLE_LABELS[row.role] : '–'}</td>
        <td className="py-1.5 text-right text-slate-400 tabular-nums">{row.minutes ?? '?'}</td>
        <td className="py-1.5 text-right">
          <RatingChip rating={row.rating} />
        </td>
      </tr>
      {open && (
        <tr className="bg-slate-800/40">
          <td colSpan={4} className="px-2 py-1.5 text-xs text-slate-300">
            {row.items.length === 0 ? (
              <span className="text-slate-400">Keine Schlüsselaktion erfasst – Note bleibt beim Startwert.</span>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {row.items.map((i) => (
                  <li key={i.key} className="flex">
                    <span className="mr-auto">
                      {i.count > 1 ? `${i.count}× ` : ''}
                      {i.label}
                    </span>
                    <span className={`tabular-nums ${i.points < 0 ? 'text-red-300' : 'text-emerald-300'}`}>{pointsText(i.points)}</span>
                  </li>
                ))}
              </ul>
            )}
            {row.rating === null && <p className="mt-1 text-slate-400">Weniger als {MIN_RATING_MINUTES} Minuten gespielt: keine Note.</p>}
          </td>
        </tr>
      )}
    </>
  )
}
