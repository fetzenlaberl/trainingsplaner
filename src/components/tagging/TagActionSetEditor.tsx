import { moveAction, orderedActions, toggleAction, type TagActionSet } from '../../teams/tagActionSet'

/** Buttons of the team's action set: show/hide and order (↑ ↓). At least one action stays. */
export function TagActionSetEditor({ set, onChange }: { set: TagActionSet | null | undefined; onChange: (set: TagActionSet | null) => void }) {
  const actions = orderedActions(set)
  const visible = actions.filter((a) => !set?.hidden.includes(a.id)).length
  return (
    <div className="flex flex-col gap-1">
      <ul className="flex flex-col gap-1">
        {actions.map((a, i) => {
          const shown = !set?.hidden.includes(a.id)
          return (
            <li key={a.id} className="flex items-center gap-2 rounded-lg bg-slate-800/70 px-2">
              <label className={`flex min-h-11 flex-1 items-center gap-3 ${shown ? 'text-slate-100' : 'text-slate-500'}`}>
                <input type="checkbox" className="h-5 w-5" checked={shown} disabled={shown && visible <= 1} onChange={() => onChange(toggleAction(set, a.id))} />
                {a.label}
                {a.teamOnly && <span className="text-xs text-slate-500">Mannschaft</span>}
              </label>
              <button
                type="button"
                aria-label={`${a.label} nach oben`}
                disabled={i === 0}
                onClick={() => onChange(moveAction(set, a.id, -1))}
                className="min-h-10 min-w-10 rounded-md bg-slate-700 disabled:opacity-30"
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`${a.label} nach unten`}
                disabled={i === actions.length - 1}
                onClick={() => onChange(moveAction(set, a.id, 1))}
                className="min-h-10 min-w-10 rounded-md bg-slate-700 disabled:opacity-30"
              >
                ↓
              </button>
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-slate-400">
        Gilt für alle Spiele dieser Mannschaft. Ausgeblendet heißt nur: kein Knopf. Sprachbefehle, Liste und Auswertung kennen weiter alle Aktionen.
      </p>
      {set && (
        <button type="button" className="self-start min-h-10 rounded-lg bg-slate-800 px-3 text-sm" onClick={() => onChange(null)}>
          Alle Aktionen wie vorgegeben
        </button>
      )}
    </div>
  )
}
