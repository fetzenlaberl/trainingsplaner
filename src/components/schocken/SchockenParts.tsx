// Small own graphics for Schocken: discs as plain circles and dice faces drawn as SVG.

const PIPS: Record<number, [number, number][]> = {
  1: [[2, 2]],
  2: [[1, 1], [3, 3]],
  3: [[1, 1], [2, 2], [3, 3]],
  4: [[1, 1], [3, 1], [1, 3], [3, 3]],
  5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]],
  6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]],
}

/** One die face (1–6). */
export function Die({ value, size = 20 }: { value: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 4 4" aria-hidden="true" className="shrink-0">
      <rect x="0.15" y="0.15" width="3.7" height="3.7" rx="0.7" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.12" />
      {(PIPS[value] ?? []).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.38" fill={value === 1 ? '#dc2626' : '#0f172a'} />
      ))}
    </svg>
  )
}

/** A covered cup instead of the dice. */
export function Cup({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="verdeckt" className="shrink-0">
      <path d="M5 4h14l-2 16H7z" fill="#7c2d12" stroke="#fdba74" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M6 8h12" stroke="#fdba74" strokeWidth="1" />
    </svg>
  )
}

/** Three dice of a throw such as "116" (shown highest first). */
export function Dice({ roll, size = 18 }: { roll: string; size?: number }) {
  const digits = roll.replace(/[^1-6]/g, '').slice(0, 3).split('').map(Number)
  if (digits.length !== 3) return null
  return (
    <span className="inline-flex gap-0.5" aria-label={`Wurf ${digits.join('-')}`}>
      {digits.map((d, i) => (
        <Die key={i} value={d} size={size} />
      ))}
    </span>
  )
}

/** A row of discs (filled = present). */
export function Discs({ count, of = 13, small = false }: { count: number; of?: number; small?: boolean }) {
  const s = small ? 'h-2.5 w-2.5' : 'h-4 w-4'
  return (
    <span className="inline-flex flex-wrap gap-0.5" aria-label={`${count} Scheiben`}>
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={`${s} rounded-full border ${i < count ? 'border-amber-200 bg-amber-400' : 'border-slate-700 bg-transparent'}`} />
      ))}
    </span>
  )
}
