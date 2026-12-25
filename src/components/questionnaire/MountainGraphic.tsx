import type { Mountain } from '../../questionnaire/club'

/** The goal mountain: flags for the starting place, the minimum and the maximum goal (all typed in, nothing fixed). */
export function MountainGraphic({ mountain, tag, motto }: { mountain: Mountain; tag: string; motto: string }) {
  const flags: { x: number; y: number; title: string; place: number | null; color: string }[] = [
    { x: 40, y: 150, title: mountain.startLabel, place: mountain.start, color: '#7c3aed' },
    { x: 170, y: 105, title: mountain.minLabel, place: mountain.min, color: '#a855f7' },
    { x: 215, y: 55, title: mountain.maxLabel, place: mountain.max, color: '#c084fc' },
  ]
  return (
    <svg viewBox="0 0 320 190" className="w-full rounded-lg bg-slate-800" role="img" aria-label="Zielberg">
      <polygon points="0,190 60,140 110,150 170,100 215,50 250,70 320,20 320,190" fill="#475569" />
      <polygon points="215,50 250,70 235,85 205,70" fill="#e2e8f0" opacity={0.8} />
      <path d="M40 160 C 90 150, 110 140, 170 112 S 205 85, 215 62" fill="none" stroke="#e9d5ff" strokeWidth={1.5} strokeDasharray="4 3" />
      {flags.map((f, i) => (
        <g key={i}>
          <line x1={f.x} y1={f.y} x2={f.x} y2={f.y - 24} stroke="#fde68a" strokeWidth={1.5} />
          <rect x={f.x} y={f.y - 36} width={78} height={26} rx={2} fill={f.color} stroke="#fde68a" strokeWidth={1} />
          <text x={f.x + 39} y={f.y - 25} textAnchor="middle" fontSize={7} fill="#fff">
            {f.title}
          </text>
          <text x={f.x + 39} y={f.y - 14} textAnchor="middle" fontSize={9} fontWeight="bold" fill="#fff">
            {f.place === null ? '–' : `Platz ${f.place}`}
          </text>
        </g>
      ))}
      {mountain.summit && (
        <text x={312} y={14} textAnchor="end" fontSize={7} fill="#cbd5e1">
          {mountain.summit}
        </text>
      )}
      {(tag || motto) && (
        <text x={6} y={12} fontSize={8} fontWeight="bold" fill="#f1f5f9">
          {[motto, tag].filter(Boolean).join(' · ')}
        </text>
      )}
    </svg>
  )
}
