import { RPE_LABELS, RPE_VALUES } from '../teams/effort'
import { inputClass } from './ui'

/** Exertion 1–10 as a compact choice ("–" = not given). */
export function RpeSelect({
  value,
  onChange,
  label,
  placeholder = '–',
}: {
  value: number | undefined
  onChange: (value: number | null) => void
  label: string
  placeholder?: string
}) {
  return (
    <select
      className={`${inputClass} w-auto py-1 text-sm`}
      aria-label={label}
      title="Anstrengung 1 (sehr leicht) bis 10 (maximal)"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
    >
      <option value="">{placeholder}</option>
      {RPE_VALUES.map((v) => (
        <option key={v} value={v}>
          {RPE_LABELS[v] ? `${v} · ${RPE_LABELS[v]}` : v}
        </option>
      ))}
    </select>
  )
}
