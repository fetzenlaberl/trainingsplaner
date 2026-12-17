import { useContext, useEffect, useRef, useState } from 'react'
import { ballEraOf, isLogo, type BadgeStyle } from '../../tipgame/badges'
import type { StandingGroup, TablePlace } from '../../tipgame/fixtureSources'
import { loadTablesFromFeed, placeTitle } from '../../tipgame/fixtures'
import type { Score, TipTeam } from '../../tipgame/tipGame'
import { MAX_GOALS } from '../../tipgame/tipGame'
import { BallBadge } from './BallBadge'
import { LogoBadge } from './LogoBadge'
import { CompetitionEmblem } from './CompetitionEmblem'
import { BadgeStyleContext } from './badgeStyle'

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

/** Own simple crest: a shield in the team colour with the short name – or the chosen logo or ball. */
export function TeamBadge({ team, size = 28, style, tint }: { team: TipTeam | undefined; size?: number; style?: BadgeStyle; tint?: string }) {
  const look = useContext(BadgeStyleContext)
  const color = tint ?? (style ? undefined : look.tint) ?? team?.color ?? '#64748b'
  const short = team?.short ?? '?'
  const chosen = style ?? look.style
  if (isLogo(chosen)) return <LogoBadge logo={chosen} color={color} size={size} />
  const era = ballEraOf(chosen, team?.name ?? team?.id ?? '')
  if (era) return <BallBadge era={era} color={color} size={size} />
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
  'h-10 w-11 rounded-md border border-slate-600 bg-slate-800 text-center text-base font-semibold text-white tabular-nums focus:border-emerald-500 focus:outline-none'

/** Next home-goal field after `from` in the same list (for `autoNext`), null at the end. */
function nextHomeField(from: HTMLElement): HTMLInputElement | null {
  const scope = from.closest('ul, ol, table, section') ?? document
  const all = [...scope.querySelectorAll<HTMLInputElement>('input[data-goal="home"]')]
  return all.find((el) => !el.disabled && from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) ?? null
}

/**
 * Two goal fields "2 : 1": typing one goal sets the other to 0 until it is typed; emptying a field clears the score.
 * After a digit in the home field the cursor jumps to the away field; with `autoNext` a digit in the
 * away field jumps on to the home field of the next match. Two-digit goals: tap the field again and
 * add the second digit behind the first (a second tap puts the cursor at the end).
 */
export function ScoreInput({ value, onChange, label, disabled = false, autoNext = false }: { value: Score | null | undefined; onChange: (s: Score | null) => void; label: string; disabled?: boolean; autoNext?: boolean }) {
  const awayRef = useRef<HTMLInputElement>(null)
  const set = (side: 'home' | 'away', raw: string, el: HTMLInputElement) => {
    const digits = raw.replace(/[^0-9]/g, '')
    if (raw !== '' && digits === '') return
    const n = digits === '' ? null : Math.min(MAX_GOALS, Number(digits))
    if (n === null) return onChange(null)
    onChange(side === 'home' ? { home: n, away: value?.away ?? 0 } : { home: value?.home ?? 0, away: n })
    // jump only after a single digit (a second digit added behind the first stays put)
    if (digits.length !== 1) return
    const next = side === 'home' ? awayRef.current : autoNext ? nextHomeField(el) : null
    if (next)
      requestAnimationFrame(() => {
        next.focus()
        next.select()
      })
  }
  const field = (side: 'home' | 'away') => (
    <input
      ref={side === 'away' ? awayRef : undefined}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      maxLength={2}
      data-goal={side}
      aria-label={`${label} – Tore ${side === 'home' ? 'Heim' : 'Gast'}`}
      className={goalInput}
      value={value ? value[side] : ''}
      disabled={disabled}
      onFocus={(e) => e.target.select()}
      onChange={(e) => set(side, e.target.value, e.target)}
    />
  )
  return (
    <span role="group" aria-label={label} className="flex items-center gap-1">
      {field('home')}
      <span className="font-bold text-slate-400">:</span>
      {field('away')}
    </span>
  )
}

/** Name of a competition as a small label, in its chosen color (settings → "Farben der Wettbewerbe"). */
export function CompetitionChip({ name, color, className = '' }: { name: string; color?: string; className?: string }) {
  return (
    <span
      className={`inline-flex w-fit max-w-full items-center gap-1 rounded px-1 text-[11px] ${color ? 'font-semibold' : 'bg-slate-800 text-slate-300'} ${className}`}
      style={color ? { background: color, color: textOn(color) } : undefined}
    >
      {name && <CompetitionEmblem name={name} color={color} size={14} />}
      <span className="truncate">{name}</span>
    </span>
  )
}
