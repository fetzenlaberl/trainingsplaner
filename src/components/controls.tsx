import { useEffect, useRef } from 'react'
import { useDrillStore, type DrillContent } from '../store/drillStore'
import { inputClass } from './ui'

/** Text field that edits live and records one undo step when typing is finished. */
export function LabelInput({
  value,
  onChange,
  placeholder,
  caption = 'Beschriftung',
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  caption?: string
}) {
  const snapshot = useDrillStore((s) => s.snapshot)
  const pushHistory = useDrillStore((s) => s.pushHistory)
  const beforeRef = useRef<DrillContent | null>(null)

  return (
    <label className="flex items-center gap-1.5 text-sm text-slate-400">
      {caption}
      <input
        className={`${inputClass} w-28`}
        value={value}
        placeholder={placeholder}
        maxLength={24}
        onFocus={() => {
          beforeRef.current = snapshot()
        }}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          if (beforeRef.current) pushHistory(beforeRef.current)
          beforeRef.current = null
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
        }}
      />
    </label>
  )
}

/** Row of round color buttons. */
export function ColorSwatches({
  label,
  colors,
  value,
  onSelect,
  custom = false,
}: {
  label: string
  /** swatch: CSS background for the button when the value is not a plain color */
  colors: { value: string; name: string; swatch?: string }[]
  value: string
  onSelect: (color: string) => void
  /** Offer "Eigene Farbe …" at the end */
  custom?: boolean
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      <span className="text-sm text-slate-400">{label}</span>
      {colors.map((c) => (
        <button
          key={c.value}
          type="button"
          title={c.name}
          aria-label={`${label}: ${c.name}`}
          aria-pressed={value === c.value}
          onClick={() => onSelect(c.value)}
          className={`h-7 w-7 rounded-full border-2 ${
            value === c.value ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'
          }`}
          style={{ background: c.swatch ?? c.value }}
        />
      ))}
      {custom && <CustomColorSwatch label={label} value={value} known={colors.some((c) => c.value === value)} onSelect={onSelect} />}
    </div>
  )
}

const RAINBOW = 'conic-gradient(#ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ec4899, #ef4444)'
const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v)

/**
 * "Eigene Farbe …": a swatch that opens the color chooser of the device. The color is taken when
 * the chooser closes (one undo step), not on every move inside it.
 */
export function CustomColorSwatch({ label, value, known, onSelect, className = 'h-7 w-7' }: { label: string; value: string; known: boolean; onSelect: (color: string) => void; className?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  const onSelectRef = useRef(onSelect)
  useEffect(() => {
    onSelectRef.current = onSelect
  })
  useEffect(() => {
    const input = ref.current
    if (!input) return
    const take = () => onSelectRef.current(input.value)
    input.addEventListener('change', take)
    return () => input.removeEventListener('change', take)
  }, [])
  const own = !known && isHex(value)
  return (
    <label
      title={own ? `Eigene Farbe ${value}` : 'Eigene Farbe …'}
      className={`relative cursor-pointer overflow-hidden rounded-full border-2 ${className} ${own ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
      style={{ background: own ? value : RAINBOW }}
    >
      <input
        ref={ref}
        type="color"
        aria-label={`${label}: eigene Farbe`}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        defaultValue={isHex(value) ? value : '#808080'}
      />
    </label>
  )
}
