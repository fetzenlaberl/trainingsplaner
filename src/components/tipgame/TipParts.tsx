import { useEffect, useState } from 'react'
import type { StandingGroup, TablePlace } from '../../tipgame/fixtureSources'
import { loadTablesFromFeed, placeTitle } from '../../tipgame/fixtures'
import type { Score, TipTeam } from '../../tipgame/tipGame'
import { MAX_GOALS } from '../../tipgame/tipGame'

/** Current tables of the big competitions (from spiele/woche.json; empty offline or before the first load). */
export function useTables(): Record<string, StandingGroup[]> {
  const [tables, setTables] = useState<Record<string, StandingGroup[]>>({})
  useEffect(() => {
    let alive = true
    void loadTablesFromFeed().then((t) => alive && setTables(t))
    return () => {
      alive = false
    }
  }, [])
  return tables
}

/** Small "3." with the place in the table; tap/hover shows table, points and goals. */
export function PlaceTag({ place }: { place: TablePlace | null | undefined }) {
  if (!place) return null
  const title = placeTitle(place)
  return (
    <span className="shrink-0 rounded bg-slate-800 px-1 text-[10px] font-semibold tabular-nums text-slate-300" title={title} aria-label={title}>
      {place.row.rank}.
    </span>
  )
}

/** Dark text on light team colours */
function textOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
  return r * 0.299 + g * 0.587 + b * 0.114 > 160 ? '#0f172a' : '#ffffff'
}

/** Own simple crest: a shield in the team colour with the short name. */
export function TeamBadge({ team, size = 28 }: { team: TipTeam | undefined; size?: number }) {
  const color = team?.color ?? '#64748b'
  const short = team?.short ?? '?'
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 40 46" aria-hidden="true" className="shrink-0">
      <path d="M20 2 L37 8 V22 C37 33 30 40 20 44 C10 40 3 33 3 22 V8 Z" fill={color} stroke="#0f172a" strokeWidth="2" />
      <path d="M20 6 L33 10.5 V22 C33 30.5 28 36 20 39.5 Z" fill="#ffffff" opacity="0.14" />
      <text x="20" y="27" textAnchor="middle" fontSize={short.length > 3 ? 10 : 12} fontWeight="700" fontFamily="system-ui, sans-serif" fill={textOn(color)}>
        {short}
      </text>
    </svg>
  )
}

/** Name with crest */
export function TeamName({ team, align = 'left', place }: { team: TipTeam | undefined; align?: 'left' | 'right'; place?: TablePlace | null }) {
  return (
    <span className={`flex min-w-0 items-center gap-1.5 ${align === 'right' ? 'flex-row-reverse text-right' : ''}`}>
      <TeamBadge team={team} size={22} />
      <span className="truncate">{team?.name ?? '?'}</span>
      <PlaceTag place={place} />
    </span>
  )
}

const goalInput =
  'h-10 w-11 rounded-md border border-slate-600 bg-slate-800 text-center text-base font-semibold text-white tabular-nums focus:border-emerald-500 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none'

/** Two goal fields "2 : 1": typing one goal sets the other to 0 until it is typed; emptying a field clears the score. */
export function ScoreInput({ value, onChange, label, disabled = false }: { value: Score | null | undefined; onChange: (s: Score | null) => void; label: string; disabled?: boolean }) {
  const set = (side: 'home' | 'away', raw: string) => {
    const n = raw === '' ? null : Math.min(MAX_GOALS, Math.max(0, Math.floor(Number(raw))))
    if (n !== null && Number.isNaN(n)) return
    if (n === null) return onChange(null)
    onChange(side === 'home' ? { home: n, away: value?.away ?? 0 } : { home: value?.home ?? 0, away: n })
  }
  return (
    <span role="group" aria-label={label} className="flex items-center gap-1">
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={MAX_GOALS}
        aria-label={`${label} – Tore Heim`}
        className={goalInput}
        value={value ? value.home : ''}
        disabled={disabled}
        onFocus={(e) => e.target.select()}
        onChange={(e) => set('home', e.target.value)}
      />
      <span className="font-bold text-slate-400">:</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={MAX_GOALS}
        aria-label={`${label} – Tore Gast`}
        className={goalInput}
        value={value ? value.away : ''}
        disabled={disabled}
        onFocus={(e) => e.target.select()}
        onChange={(e) => set('away', e.target.value)}
      />
    </span>
  )
}

/** Name of a competition as a small label, in its chosen color (settings → "Farben der Wettbewerbe"). */
export function CompetitionChip({ name, color, className = '' }: { name: string; color?: string; className?: string }) {
  return (
    <span
      className={`w-fit max-w-full truncate rounded px-1 text-[11px] ${color ? 'font-semibold' : 'bg-slate-800 text-slate-300'} ${className}`}
      style={color ? { background: color, color: textOn(color) } : undefined}
    >
      {name}
    </span>
  )
}
