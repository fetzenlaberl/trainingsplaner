import { BALL_HEIGHT_LABELS, BALL_HEIGHTS } from '../lines/ballHeight'
import type { BallHeight } from '../model/types'

const HINTS: Record<BallHeight, string> = {
  flat: 'Flach am Boden',
  mid: 'Halbhoch, z. B. Chip über den Gegner (bis 3 m)',
  high: 'Hoch, z. B. langer Ball oder Flanke (bis 12 m)',
}

/** Small sample: ground line with an arc above it (none for flat). */
function HeightIcon({ height }: { height: BallHeight }) {
  const top = height === 'high' ? 1.5 : height === 'mid' ? 6 : 11
  return (
    <svg width={30} height={14} viewBox="0 0 30 14" aria-hidden>
      <line x1={3} y1={12} x2={27} y2={12} stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
      {height !== 'flat' && <path d={`M3 12 Q15 ${2 * top - 12} 27 12`} fill="none" stroke="currentColor" strokeWidth={1.2} opacity={0.8} />}
    </svg>
  )
}

/** Choice of the ball flight height of passes and shots ('' = several lines with different heights). */
export function BallHeightPicker({ value, onChange }: { value: BallHeight | ''; onChange: (height: BallHeight) => void }) {
  return (
    <div role="group" aria-label="Ballhöhe" className="flex items-center gap-0.5 rounded-lg bg-slate-800 p-1">
      {BALL_HEIGHTS.map((height) => (
        <button
          key={height}
          type="button"
          title={HINTS[height]}
          aria-pressed={value === height}
          onClick={() => onChange(height)}
          className={`flex min-h-8 items-center gap-1.5 rounded-md px-2 text-sm ${
            value === height ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'
          }`}
        >
          <HeightIcon height={height} />
          {BALL_HEIGHT_LABELS[height]}
        </button>
      ))}
    </div>
  )
}
