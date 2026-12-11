import { useRef, type PointerEvent, type ReactNode } from 'react'
import { PITCH_LENGTH, PITCH_WIDTH, type TagDirection } from '../../teams/matchTagData'
import {
  BOX_DEPTH,
  BOX_WIDTH,
  CENTRE_CIRCLE,
  clampPoint,
  GOAL_AREA_DEPTH,
  GOAL_AREA_WIDTH,
  GOAL_WIDTH,
  PENALTY_SPOT,
  type PitchPoint,
} from '../../teams/tagPitch'

const M = 3 // margin around the pitch in metres (room for the goals)
const L = PITCH_LENGTH
const W = PITCH_WIDTH

/**
 * Own drawing of a pitch for tagging places (SVG, metres as units). Tap/click picks a place on
 * the screen pitch; `direction` shows where the own team plays on screen.
 */
export function TagPitch({
  direction,
  marker,
  onPick,
  label,
  children,
}: {
  direction: TagDirection
  /** Place shown as a dot (screen metres) */
  marker?: PitchPoint | null
  onPick?: (point: PitchPoint) => void
  label: string
  /** Drawn on the grass below the lines (metres) */
  children?: ReactNode
}) {
  const ref = useRef<SVGSVGElement>(null)
  const boxY = (W - BOX_WIDTH) / 2
  const areaY = (W - GOAL_AREA_WIDTH) / 2
  const goalY = (W - GOAL_WIDTH) / 2

  function handle(e: PointerEvent<SVGSVGElement>) {
    const svg = ref.current
    const matrix = svg?.getScreenCTM()
    if (!svg || !matrix || !onPick) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    onPick(clampPoint({ x: p.x, y: p.y }))
  }

  const line = { stroke: 'rgba(255,255,255,0.85)', strokeWidth: 0.45, fill: 'none' }
  return (
    <svg
      ref={ref}
      viewBox={`${-M} ${-M} ${L + 2 * M} ${W + 2 * M}`}
      className={`block w-full touch-none select-none ${onPick ? 'cursor-crosshair' : ''}`}
      role={onPick ? 'button' : 'img'}
      aria-label={label}
      onPointerUp={onPick ? handle : undefined}
    >
      <rect x={-M} y={-M} width={L + 2 * M} height={W + 2 * M} fill="#14532d" rx={1.5} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={(i * L) / 7} y={0} width={L / 14} height={W} fill="rgba(255,255,255,0.04)" />
      ))}
      {children}
      <rect x={0} y={0} width={L} height={W} {...line} />
      <line x1={L / 2} y1={0} x2={L / 2} y2={W} {...line} />
      <circle cx={L / 2} cy={W / 2} r={CENTRE_CIRCLE} {...line} />
      <circle cx={L / 2} cy={W / 2} r={0.4} fill="white" />
      {[0, 1].map((side) => {
        const x = (d: number) => (side === 0 ? d : L - d)
        const rx = (d: number) => (side === 0 ? 0 : L - d)
        return (
          <g key={side}>
            <rect x={rx(BOX_DEPTH)} y={boxY} width={BOX_DEPTH} height={BOX_WIDTH} {...line} />
            <rect x={rx(GOAL_AREA_DEPTH)} y={areaY} width={GOAL_AREA_DEPTH} height={GOAL_AREA_WIDTH} {...line} />
            <circle cx={x(PENALTY_SPOT)} cy={W / 2} r={0.4} fill="white" />
            <rect x={side === 0 ? -2 : L} y={goalY} width={2} height={GOAL_WIDTH} fill="rgba(255,255,255,0.35)" stroke="white" strokeWidth={0.3} />
          </g>
        )
      })}
      <text x={L / 2} y={W - 2} textAnchor="middle" fontSize={3.6} fontWeight={700} fill="rgba(255,255,255,0.75)">
        {direction === 'right' ? 'Wir spielen ▶' : '◀ Wir spielen'}
      </text>
      {marker && (
        <g>
          <circle cx={marker.x} cy={marker.y} r={2.4} fill="#f59e0b" stroke="white" strokeWidth={0.6} />
          <circle cx={marker.x} cy={marker.y} r={0.6} fill="white" />
        </g>
      )}
    </svg>
  )
}
