import { GOAL_ZONES, type GoalZone } from '../../teams/matchTagData'
import { GOAL_ZONE_LABELS } from '../../teams/tagGoal'

/** The goal as 3 × 3 buttons, seen from the shooter. */
export function GoalZonePicker({ onPick, current }: { onPick: (zone: GoalZone) => void; current?: GoalZone }) {
  return (
    <div className="mx-auto grid w-full max-w-sm grid-cols-3 gap-1.5 rounded-lg border-4 border-slate-300 p-1.5" role="group" aria-label="Torecke">
      {GOAL_ZONES.map((z) => (
        <button
          key={z}
          type="button"
          aria-label={GOAL_ZONE_LABELS[z]}
          aria-pressed={current === z}
          onClick={() => onPick(z)}
          className={`min-h-16 rounded-md text-xs font-semibold ${current === z ? 'bg-emerald-600' : 'bg-slate-800 hover:bg-slate-700'}`}
        >
          {GOAL_ZONE_LABELS[z]}
        </button>
      ))}
    </div>
  )
}
