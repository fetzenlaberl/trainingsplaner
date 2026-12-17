import { emblemOf } from '../../tipgame/competitionEmblem'

function textOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
  return r * 0.299 + g * 0.587 + b * 0.114 > 160 ? '#0f172a' : '#ffffff'
}

/**
 * Own emblem of a competition (no real logo): shield for leagues, medal with ring for club cups,
 * round with a band for national teams, pennant for regional leagues – with the abbreviation.
 */
export function CompetitionEmblem({ name, color, size = 16 }: { name: string; color?: string; size?: number }) {
  const e = emblemOf(name, color)
  const fg = textOn(e.color)
  const font = e.abbr.length > 2 ? 9 : 11
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      {e.kind === 'league' && (
        <>
          <path d="M12 1.5 L21.5 4.5 V12 C21.5 17.5 17.5 21 12 22.8 C6.5 21 2.5 17.5 2.5 12 V4.5 Z" fill={e.color} stroke="#0f172a" strokeWidth="1" />
          <path d="M2.5 15 L21.5 8" stroke={fg} strokeWidth="1.2" opacity="0.25" />
        </>
      )}
      {e.kind === 'cup' && (
        <>
          <circle cx="12" cy="12" r="11" fill={e.color} stroke="#0f172a" strokeWidth="1" />
          <circle cx="12" cy="12" r="8.6" fill="none" stroke={fg} strokeWidth="0.8" strokeDasharray="1.4 1.1" opacity="0.7" />
        </>
      )}
      {e.kind === 'nation' && (
        <>
          <circle cx="12" cy="12" r="11" fill={e.color} stroke="#0f172a" strokeWidth="1" />
          <rect x="1.5" y="9.4" width="21" height="5.2" fill={fg} opacity="0.18" />
        </>
      )}
      {e.kind === 'regional' && <path d="M3 2 H21 V16 L12 22.5 L3 16 Z" fill={e.color} stroke="#0f172a" strokeWidth="1" />}
      <text x="12" y={e.kind === 'regional' ? 12.2 : 13.2} textAnchor="middle" dominantBaseline="middle" fontSize={font} fontWeight="800" fontFamily="system-ui, sans-serif" fill={fg}>
        {e.abbr}
      </text>
    </svg>
  )
}
