import { MARK_LEVELS, markColor, NOT_PLAYED } from '../teams/performance'
import { inputClass } from './ui'

/** Dark text on the light colours (yellow, grey), white on the others. */
const textOn = (n: number) => (n === 3 || n === NOT_PLAYED ? '#0f172a' : '#ffffff')

/**
 * Select with "–" and 5 … 1 (with `zero` also "0 nicht eingesetzt" or `zeroName`), filled with the colour of
 * the chosen mark: blue very good, green good, yellow average, orange weak, red total failure,
 * grey not played.
 */
export function MarkSelect({
  value,
  label,
  onChange,
  wide = false,
  zero = false,
  zeroName = 'nicht eingesetzt',
}: {
  value: number | undefined
  label: string
  onChange: (n: number | null) => void
  wide?: boolean
  zero?: boolean
  /** Name of the grey 0 */
  zeroName?: string
}) {
  const levels = zero ? MARK_LEVELS : MARK_LEVELS.filter((l) => l.mark !== NOT_PLAYED)
  return (
    <select
      className={`${inputClass} h-9 py-0 text-sm font-semibold tabular-nums ${wide ? 'w-40' : 'w-16 px-1'}`}
      aria-label={label}
      title={value === undefined ? 'noch keine Note' : value === NOT_PLAYED ? zeroName : MARK_LEVELS.find((l) => l.mark === value)?.name}
      value={value ?? ''}
      style={value !== undefined ? { backgroundColor: markColor(value), borderColor: markColor(value), color: textOn(value) } : undefined}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
    >
      <option value="" style={{ backgroundColor: '#1e293b', color: '#e2e8f0' }}>
        {wide ? 'Note –' : '–'}
      </option>
      {levels.map((l) => (
        <option key={l.mark} value={l.mark} style={{ backgroundColor: l.color, color: textOn(l.mark) }}>
          {wide ? `${l.mark} – ${l.mark === NOT_PLAYED ? zeroName : l.name}` : l.mark}
        </option>
      ))}
    </select>
  )
}

/** "🏆" toggle for the Man of the Match (one per match or training). */
export function MotmButton({ active, name, onToggle, disabled = false }: { active: boolean; name: string; onToggle: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`Man of the Match: ${name}`}
      title={disabled ? 'Nicht eingesetzt – kann nicht Man of the Match sein' : active ? 'Man of the Match – nochmal tippen entfernt' : 'Zum Man of the Match machen'}
      disabled={disabled}
      onClick={onToggle}
      className={`flex h-9 min-w-9 items-center justify-center rounded-md px-1.5 text-base transition-colors disabled:opacity-30 ${
        active ? 'bg-amber-500 text-slate-900 shadow' : 'text-slate-500 grayscale hover:bg-slate-800 hover:grayscale-0'
      }`}
    >
      🏆
    </button>
  )
}
