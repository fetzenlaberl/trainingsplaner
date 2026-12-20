import { TEAM_GAMES, useViewStore } from '../store/viewStore'

/** Switch between the games of the "Teambuilding" tab (PC and tablet). */
export function TeambuildingBar() {
  const view = useViewStore((s) => s.view)
  const setView = useViewStore((s) => s.setView)
  return (
    <nav aria-label="Teambuilding" className="flex gap-1 border-b border-slate-700 bg-slate-900 px-3 py-1.5">
      {TEAM_GAMES.map((g) => (
        <button
          key={g.view}
          type="button"
          aria-current={g.view === view ? 'page' : undefined}
          onClick={() => setView(g.view)}
          className={`min-h-9 rounded-md px-3 text-sm font-semibold ${g.view === view ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
        >
          {g.label}
        </button>
      ))}
    </nav>
  )
}
