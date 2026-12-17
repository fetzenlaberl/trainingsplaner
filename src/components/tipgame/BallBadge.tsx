import { useId } from 'react'
import { BALL_GEOMETRY } from '../../items/ballGeometry'
import type { BallEra } from '../../tipgame/badges'

// Balls through the eras, drawn by the app itself (SVG). Every ball sits on a circle of radius 17
// around (20, 20); light from the top left, soft shadow at the bottom right.

const R = 17
const C = 20

const toPath = (pts: number[], close: boolean) => {
  let d = ''
  for (let i = 0; i < pts.length; i += 2) d += `${i ? 'L' : 'M'}${(C + pts[i] * R).toFixed(2)} ${(C + pts[i + 1] * R).toFixed(2)}`
  return close ? `${d}Z` : d
}
const PENTAGONS = BALL_GEOMETRY.pentagons.map((p) => ({ d: toPath(p.points, true), facing: p.facing }))
const SEAMS = BALL_GEOMETRY.seams.map((s) => toPath(s, false))

/** Darker or lighter shade of a #rrggbb colour (f < 1 darker, > 1 lighter) */
function shade(hex: string, f: number): string {
  const ch = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
  const out = ch.map((c) => Math.round(f < 1 ? c * f : c + (255 - c) * (f - 1)))
  return `#${out.map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('')}`
}

/** Leather ball with a lace slit (1900, 1930) or without (1950): panels in groups of three. */
function Leather({ era, id }: { era: 'ball1900' | 'ball1930' | 'ball1950'; id: string }) {
  const [light, mid, dark, seam] =
    era === 'ball1900' ? ['#d9b07a', '#a8773f', '#5c3a18', '#4a2e12'] : era === 'ball1930' ? ['#9a6232', '#5e3818', '#2a1808', '#22140a'] : ['#ffd58a', '#f0a23a', '#9c5a12', '#8a4d0e']
  return (
    <>
      <defs>
        <radialGradient id={`${id}l`} cx="0.36" cy="0.32" r="0.75">
          <stop offset="0" stopColor={light} />
          <stop offset="0.55" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      </defs>
      <circle cx={C} cy={C} r={R} fill={`url(#${id}l)`} />
      <g fill="none" stroke={seam} strokeWidth="0.8" strokeLinecap="round" opacity="0.85">
        {era === 'ball1930' ? (
          // twelve panels in T shapes
          <>
            <path d="M3.4 16 Q20 10.5 36.6 16" />
            <path d="M3.4 24 Q20 29.5 36.6 24" />
            <path d="M20 13 V27" />
            <path d="M12 3.6 Q16.5 9 15.5 14.2" />
            <path d="M28 3.6 Q23.5 9 24.5 14.2" />
            <path d="M12 36.4 Q16.5 31 15.5 25.8" />
            <path d="M28 36.4 Q23.5 31 24.5 25.8" />
          </>
        ) : (
          // eighteen panels: a group of three from top to bottom, two groups across at the sides
          <>
            <path d="M14 4.4 Q10.5 20 14 35.6" />
            <path d="M26 4.4 Q29.5 20 26 35.6" />
            <path d="M20 3 V37" opacity="0.7" />
            <path d="M3.6 14.5 Q8.5 12.6 12.4 13.6" />
            <path d="M3.6 25.5 Q8.5 27.4 12.4 26.4" />
            <path d="M3 20 H11.8" opacity="0.7" />
            <path d="M36.4 14.5 Q31.5 12.6 27.6 13.6" />
            <path d="M36.4 25.5 Q31.5 27.4 27.6 26.4" />
            <path d="M37 20 H28.2" opacity="0.7" />
          </>
        )}
      </g>
      {era !== 'ball1950' ? (
        // lace: slit with crossing stitches
        <g>
          <rect x="18.6" y="6" width="2.8" height="10" rx="1.2" fill={dark} />
          <g stroke="#f1e3c4" strokeWidth="0.75" strokeLinecap="round">
            {[7.2, 9.2, 11.2, 13.2, 15].map((y) => (
              <path key={y} d={`M17.4 ${y} L22.6 ${y + 0.9}`} />
            ))}
          </g>
        </g>
      ) : (
        <circle cx="20" cy="9" r="0.9" fill={dark} />
      )}
    </>
  )
}

/** Classic 32-panel ball: pentagons black (1970) or in the team colour (1990). */
function Panels({ color, base = '#eef1f4', seam = '#8b95a1', id }: { color: string; base?: string; seam?: string; id: string }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}p`} cx="0.36" cy="0.32" r="0.75">
          <stop offset="0" stopColor={shade(base, 1.6)} />
          <stop offset="0.6" stopColor={base} />
          <stop offset="1" stopColor={shade(base, 0.75)} />
        </radialGradient>
      </defs>
      <circle cx={C} cy={C} r={R} fill={`url(#${id}p)`} />
      <g fill="none" stroke={seam} strokeWidth="0.5">
        {SEAMS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      {PENTAGONS.map((p, i) => (
        <path key={i} d={p.d} fill={shade(color, 0.75 + 0.25 * p.facing)} stroke={shade(color, 0.55)} strokeWidth="0.4" strokeLinejoin="round" />
      ))}
    </>
  )
}

/** "Fetzenlaberl": a ball of cloth scraps tied together, lumpy patches with coarse stitches. */
function Rag({ id }: { id: string }) {
  const seams = ['M6 13 C12 15 15 11 20 13 C25 15 29 10 35 12', 'M20 13 C18 19 21 24 19 30 C18 33 19 35 20 37', 'M4.5 24 C10 22 14 27 19 25 C24 23 30 28 35.5 25', 'M11 6.5 C13 10 11 13 13 16', 'M28 31 C26 28 28 26 27 23']
  return (
    <>
      <defs>
        <radialGradient id={`${id}r`} cx="0.36" cy="0.32" r="0.8">
          <stop offset="0" stopColor="#fbf6ea" />
          <stop offset="0.6" stopColor="#e6dcc4" />
          <stop offset="1" stopColor="#a8987a" />
        </radialGradient>
      </defs>
      <circle cx={C} cy={C} r={R} fill={`url(#${id}r)`} />
      {/* lumps of the stuffed cloth */}
      <g fill="#8a7a5c" opacity="0.18">
        <ellipse cx="12" cy="18" rx="5" ry="3.5" />
        <ellipse cx="27" cy="18" rx="5.5" ry="4" />
        <ellipse cx="14" cy="30" rx="4.5" ry="3" />
        <ellipse cx="27" cy="30" rx="4" ry="3" />
      </g>
      <g fill="none" stroke="#3b3326" strokeLinecap="round">
        {seams.map((d) => (
          <g key={d}>
            <path d={d} strokeWidth="0.7" />
            <path d={d} strokeWidth="2.4" strokeDasharray="0.45 1.5" />
          </g>
        ))}
      </g>
    </>
  )
}

/** Today's ball: white, three curved panels in the team colour. */
function Modern({ color, id }: { color: string; id: string }) {
  const blade = 'M20 20 C20.5 12 27 5.5 36.5 8.5 C32.5 12.5 30 17.5 30.8 25.5 C27.2 22 23.8 20.4 20 20 Z'
  return (
    <>
      <defs>
        <radialGradient id={`${id}m`} cx="0.36" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#f1f3f6" />
          <stop offset="1" stopColor="#bcc3cc" />
        </radialGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={shade(color, 1.25)} />
          <stop offset="1" stopColor={shade(color, 0.7)} />
        </linearGradient>
      </defs>
      <circle cx={C} cy={C} r={R} fill={`url(#${id}m)`} />
      {[0, 120, 240].map((a) => (
        <g key={a} transform={`rotate(${a} 20 20)`}>
          <path d={blade} fill={`url(#${id}b)`} />
          <path d="M20 20 C23 14.5 27.5 11.3 33 11.2" fill="none" stroke="#0f172a" strokeWidth="0.45" opacity="0.35" />
        </g>
      ))}
      <circle cx={C} cy={C} r="2.2" fill="#ffffff" stroke="#9aa4b0" strokeWidth="0.4" />
    </>
  )
}

/** A ball of the given era, `color` for the eras that show the team colour. */
export function BallBadge({ era, color, size = 28, title }: { era: BallEra; color: string; size?: number; title?: string }) {
  const id = `bb${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <svg width={size} height={size * 1.15} viewBox="0 -3 40 46" aria-hidden={title ? undefined : true} className="shrink-0">
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={`${id}c`}>
          <circle cx={C} cy={C} r={R} />
        </clipPath>
        <radialGradient id={`${id}s`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.8" stopColor="#000000" stopOpacity="0.05" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.4" />
        </radialGradient>
      </defs>
      <ellipse cx="21.5" cy="38.6" rx="13" ry="2.4" fill="#000000" opacity="0.28" />
      <g clipPath={`url(#${id}c)`}>
        {era === 'ball1900' || era === 'ball1930' || era === 'ball1950' ? (
          <Leather era={era} id={id} />
        ) : era === 'ballModern' ? (
          <Modern color={color} id={id} />
        ) : era === 'ballRag' ? (
          <Rag id={id} />
        ) : era === 'ballWinter' ? (
          <Panels color="#1f2328" base="#f97316" seam="#9a3412" id={id} />
        ) : era === 'ballGold' ? (
          <Panels color="#a16207" base="#eab308" seam="#854d0e" id={id} />
        ) : era === 'ballNight' ? (
          <Panels color={color} base="#2b2f36" seam="#4b5563" id={id} />
        ) : (
          <Panels color={era === 'ball1970' ? '#1f2328' : color} id={id} />
        )}
        <circle cx={C} cy={C} r={R} fill={`url(#${id}s)`} />
      </g>
      <circle cx={C} cy={C} r={R - 0.3} fill="none" stroke="#0f172a" strokeWidth="0.8" opacity="0.6" />
    </svg>
  )
}
