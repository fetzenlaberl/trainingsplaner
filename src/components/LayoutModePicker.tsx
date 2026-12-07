import { chooseLayout, useLayoutMode } from '../hooks/useIsPhone'
import { LAYOUT_MODES } from '../settings/layoutMode'

/** Automatisch / Handy / Tablet-PC as buttons (phone; on tablet and PC the choice is in "⋯"). */
export function LayoutModePicker() {
  const mode = useLayoutMode()
  return (
    <div role="radiogroup" aria-label="Ansicht" className="flex flex-wrap gap-1.5">
      {LAYOUT_MODES.map(({ value, label, hint }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={mode === value}
          title={hint}
          onClick={() => chooseLayout(value)}
          className={`min-h-10 rounded-md px-3 text-sm font-medium ${mode === value ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
