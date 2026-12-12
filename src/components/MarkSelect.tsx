import { markColor, MAX_MARK } from '../teams/performance'
import { inputClass } from './ui'

const MARKS = Array.from({ length: MAX_MARK }, (_, i) => MAX_MARK - i)

/** Select with "–" and 10 … 1. */
export function MarkSelect({ value, label, onChange, wide = false }: { value: number | undefined; label: string; onChange: (n: number | null) => void; wide?: boolean }) {
  return (
    <select
      className={`${inputClass} h-9 py-0 text-sm tabular-nums ${wide ? 'w-24' : 'w-16 px-1'}`}
      aria-label={label}
      value={value ?? ''}
      style={value !== undefined ? { borderColor: markColor(value) } : undefined}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
    >
      <option value="">{wide ? 'Note –' : '–'}</option>
      {MARKS.map((n) => (
        <option key={n} value={n}>
          {wide ? `Note ${n}` : n}
        </option>
      ))}
    </select>
  )
}
