import { UI_THEMES, useUiTheme } from '../settings/uiTheme'

/** Hell / Mittel / Dunkel as three buttons (phone; on tablet and PC the choice is in "⋯"). */
export function UiThemePicker() {
  const theme = useUiTheme((s) => s.theme)
  const setTheme = useUiTheme((s) => s.setTheme)
  return (
    <div role="radiogroup" aria-label="Darstellung" className="flex gap-1.5">
      {UI_THEMES.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          onClick={() => setTheme(value)}
          className={`min-h-10 rounded-md px-4 text-sm font-medium ${
            theme === value ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
