import { useState } from 'react'
import type { Team } from '../../teams/team'
import { positionName, STATUSES, type ScoutPlayer } from '../../scouting/scout'
import type { ProfileKey, Weights } from '../../scouting/scoutFit'
import { pitchSpots, type Occupancy } from '../../scouting/scoutPlanPitch'
import { MarkBadge } from './ScoutParts'

const COLORS: Record<Occupancy, string> = { empty: '#b91c1c', thin: '#f59e0b', ok: '#047857' }

/** The pitch with a spot per position: number of own players (red = nobody, yellow = too few) and of candidates. */
export function ScoutPlanPitch({ team, players, weights, onOpen }: { team: Team | null; players: ScoutPlayer[]; weights: Partial<Record<ProfileKey, Weights>>; onOpen: (id: string) => void }) {
  const spots = pitchSpots(team, players, weights)
  const [selected, setSelected] = useState<string>('ST')
  const spot = spots.find((s) => s.position === selected) ?? spots[0]
  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,320px)_1fr]">
      <div className="relative mx-auto aspect-[68/105] w-full max-w-xs overflow-hidden rounded-xl border border-slate-700 bg-emerald-900" role="group" aria-label="Spielfeld mit Positionen">
        <svg viewBox="0 0 68 105" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <g fill="none" stroke="#a7f3d0" strokeOpacity={0.55} strokeWidth={0.5}>
            <rect x={1} y={1} width={66} height={103} />
            <line x1={1} y1={52.5} x2={67} y2={52.5} />
            <circle cx={34} cy={52.5} r={9.15} />
            <rect x={13.8} y={1} width={40.4} height={16.5} />
            <rect x={24.8} y={1} width={18.4} height={5.5} />
            <rect x={13.8} y={87.5} width={40.4} height={16.5} />
            <rect x={24.8} y={98.5} width={18.4} height={5.5} />
          </g>
        </svg>
        {spots.map((s) => (
          <button
            key={s.position}
            type="button"
            onClick={() => setSelected(s.position)}
            aria-pressed={selected === s.position}
            title={`${positionName(s.position)}: ${s.own.length} im Kader, ${s.candidates.length} im Fokus`}
            className={`absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full text-white shadow ${selected === s.position ? 'ring-2 ring-white' : ''}`}
            style={{ left: `${s.x}%`, top: `${s.y}%`, backgroundColor: COLORS[s.occupancy] }}
          >
            <span className="text-[11px] leading-none font-bold">{s.position}</span>
            <span className="text-[10px] leading-tight">
              {s.own.length} · 🔭{s.candidates.length}
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-slate-200">
        <h3 className="font-semibold">{positionName(spot.position)}</h3>
        <div>
          <div className="text-xs text-slate-400">Im Kader ({spot.own.length})</div>
          <p className="text-xs">{spot.own.map((p) => `${p.number ? `${p.number} ` : ''}${p.name || '?'}`).join(', ') || 'niemand'}</p>
        </div>
        <div>
          <div className="text-xs text-slate-400">Im Fokus (beste Eignung zuerst)</div>
          {spot.candidates.length === 0 ? (
            <p className="text-xs text-slate-500">–</p>
          ) : (
            <ul className="mt-1 flex flex-wrap gap-1">
              {spot.candidates.map(({ player, fit }) => (
                <li key={player.id}>
                  <button type="button" onClick={() => onOpen(player.id)} className="flex items-center gap-1.5 rounded-full bg-slate-800 py-1 pr-2.5 pl-1 text-xs hover:bg-slate-700" title={`Eignung ${fit.score ?? '–'} (${fit.coverage} % bewertet)`}>
                    <MarkBadge value={fit.score} />
                    <span className="font-semibold">{player.name || 'Ohne Namen'}</span>
                    <span className="text-slate-400">
                      {STATUSES.find((st) => st.key === player.status)!.icon} {player.priority}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="mt-auto text-xs text-slate-500">Rot = niemand im Kader, gelb = zu wenige (Innenverteidiger 3, Torwart 2, Zentrales Mittelfeld und Stürmer 2, sonst 1). Position antippen zeigt Kader und Kandidaten.</p>
      </div>
    </div>
  )
}
