import { useRef, useState, type PointerEvent } from 'react'
import { FORMATIONS } from '../../teams/formations'
import { formationPoints } from '../../questionnaire/pitchSlots'
import type { PitchMark } from '../../questionnaire/questionnaire'
import { buttonClass, inputClass } from '../ui'

const W = 68
const L = 105

function Lines() {
  const line = { fill: 'none', stroke: '#e2e8f0', strokeWidth: 0.5 }
  return (
    <g>
      <rect x={0.5} y={0.5} width={W - 1} height={L - 1} {...line} />
      <line x1={0.5} y1={L / 2} x2={W - 0.5} y2={L / 2} {...line} />
      <circle cx={W / 2} cy={L / 2} r={9.15} {...line} />
      <rect x={13.84} y={0.5} width={40.32} height={16.5} {...line} />
      <rect x={24.84} y={0.5} width={18.32} height={5.5} {...line} />
      <rect x={13.84} y={L - 17} width={40.32} height={16.5} {...line} />
      <rect x={24.84} y={L - 6} width={18.32} height={5.5} {...line} />
      <rect x={30.34} y={-1} width={7.32} height={1.5} {...line} />
      <rect x={30.34} y={L - 0.5} width={7.32} height={1.5} {...line} />
    </g>
  )
}

/**
 * One of the two pitches of the sheet ("eigener Ballbesitz" / "Gegnerballbesitz"): the player puts his
 * own symbol (initials) where he wants to play and fixes it, or picks a system and highlights his place in it.
 */
export function PitchPick({ title, possession, initials, mark, onChange }: { title: string; possession: 'own' | 'opp'; initials: string; mark: PitchMark | null; onChange: (m: PitchMark | null) => void }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [dragging, setDragging] = useState(false)
  const m: PitchMark = mark ?? { x: 0.5, y: 0.5, formation: '', slot: -1, fixed: false }
  const points = formationPoints(m.formation, possession)

  function toPitch(e: PointerEvent): { x: number; y: number } | null {
    const svg = svgRef.current
    if (!svg) return null
    const r = svg.getBoundingClientRect()
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }
  }

  function place(e: PointerEvent) {
    if (m.fixed || m.formation) return
    const p = toPitch(e)
    if (p) onChange({ ...m, x: p.x, y: p.y })
  }

  const shownX = (m.slot >= 0 && points[m.slot] ? points[m.slot].x : m.x) * W
  const shownY = (m.slot >= 0 && points[m.slot] ? points[m.slot].y : m.y) * L
  const placed = mark !== null && (m.formation ? m.slot >= 0 : true)

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <h4 className="text-sm font-semibold text-white">{title}</h4>
      <svg
        ref={svgRef}
        viewBox={`-2 -2 ${W + 4} ${L + 4}`}
        className={`w-full touch-none rounded-md bg-emerald-800 ${m.fixed || m.formation ? '' : 'cursor-crosshair'}`}
        role="img"
        aria-label={`${title}: Spielfeld`}
        onPointerDown={(e) => {
          if (m.fixed || m.formation) return
          ;(e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId)
          setDragging(true)
          place(e)
        }}
        onPointerMove={(e) => dragging && place(e)}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <Lines />
        {points.map((p, i) => (
          <g key={i} onClick={() => !m.fixed && onChange({ ...m, slot: i })} className={m.fixed ? '' : 'cursor-pointer'}>
            <circle cx={p.x * W} cy={p.y * L} r={m.slot === i ? 0 : 3.6} fill="#94a3b8" stroke="#0f172a" strokeWidth={0.4} />
            {m.slot !== i && (
              <text x={p.x * W} y={p.y * L + 1.2} textAnchor="middle" fontSize={3.2} fill="#0f172a">
                {p.label}
              </text>
            )}
          </g>
        ))}
        {placed && (
          <g pointerEvents="none">
            <circle cx={shownX} cy={shownY} r={5} fill="#facc15" stroke="#fff" strokeWidth={m.fixed ? 1.2 : 0.6} />
            <text x={shownX} y={shownY + 1.8} textAnchor="middle" fontSize={5} fontWeight="bold" fill="#0f172a">
              {initials || '?'}
            </text>
          </g>
        )}
      </svg>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className={`${inputClass} min-w-0 flex-1`}
          aria-label={`${title}: System wählen`}
          disabled={m.fixed}
          value={m.formation}
          onChange={(e) => onChange({ ...m, formation: e.target.value, slot: -1 })}
        >
          <option value="">Frei platzieren</option>
          {FORMATIONS.map((f) => (
            <option key={f.key} value={f.key}>
              System {f.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`${buttonClass} ${m.fixed ? '' : 'bg-emerald-700 hover:bg-emerald-600'}`}
          disabled={!mark || (m.formation !== '' && m.slot < 0)}
          onClick={() => onChange({ ...m, fixed: !m.fixed })}
        >
          {m.fixed ? '🔓 Lösen' : '📌 Fixieren'}
        </button>
        {mark && !m.fixed && (
          <button type="button" className={buttonClass} onClick={() => onChange(null)}>
            Zurücksetzen
          </button>
        )}
      </div>
      <p className="text-xs text-slate-400">
        {m.formation ? 'Tippe im System auf deine Position, sie wird hervorgehoben.' : 'Tippe oder ziehe auf das Feld, dort spielst du am liebsten.'}
      </p>
    </div>
  )
}
