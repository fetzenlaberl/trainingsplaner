import { useRef, useState } from 'react'
import { LINEUP_FORMATIONS, TEAM_SIZES } from '../board/lineup'
import { useCloseOnEscape } from '../hooks/useCloseOnEscape'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { slidesFromMatch } from '../presentation/slides'
import { matchPlayerLabel, matchTitle, type Match, type MatchLineup } from '../teams/match'
import { lineupDrill, placeMatchLineup, swapPlace } from '../teams/matchLineup'
import type { Team } from '../teams/team'
import { DrillPlayer } from './DrillPlayer'
import { PresentationMode } from './PresentationMode'
import { buttonClass, inputClass } from './ui'

/** Line-up of a match on the pitch: choose the formation, change places, then show it big. */
export function MatchLineupDialog({ match, team, onChange, onClose }: { match: Match; team: Team; onChange: (lineup: MatchLineup) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  useCloseOnEscape(true, onClose)
  const [presenting, setPresenting] = useState(false)
  const placed = placeMatchLineup(match, team)
  const starters = match.players.filter((p) => p.role === 'starter')

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-2 sm:p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-lineup-title"
        className="flex max-h-full w-full max-w-5xl flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-2xl outline-none"
      >
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="match-lineup-title" className="mr-auto text-base font-semibold text-white">
            Aufstellung zeigen · {matchTitle(match, team.name)}
          </h2>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            Grundordnung
            <select className={inputClass} value={placed.formation} onChange={(e) => onChange({ formation: e.target.value, ids: [] })}>
              {TEAM_SIZES.map((size) => (
                <optgroup key={size} label={`${size} Spieler`}>
                  {LINEUP_FORMATIONS[size].map((key) => (
                    <option key={key} value={key}>
                      {key}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={() => setPresenting(true)}>
            📺 Präsentieren
          </button>
          <button type="button" className={buttonClass} onClick={onClose}>
            Schließen
          </button>
        </div>
        {starters.length === 0 ? (
          <p className="text-sm text-slate-400">Noch niemand in der Startelf. Wähle sie im Spielbericht unter „Bearbeiten“; ohne Startelf zeigt die Präsentation nur das Spiel.</p>
        ) : (
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="aspect-[3/2] min-w-0 flex-1 self-start">
              <DrillPlayer drill={lineupDrill(placed, team, '')} still />
            </div>
            <div className="flex shrink-0 flex-col gap-1 md:w-72">
              {placed.slots.map((slot, i) => (
                <label key={`${placed.formation}-${i}`} className="flex items-center gap-2 text-sm text-slate-300">
                  <span className="w-10 shrink-0 font-semibold">{slotLabel(placed.formation, slot.position, i)}</span>
                  <select className={`${inputClass} min-w-0 flex-1`} value={placed.places[i]?.playerId ?? ''} onChange={(e) => onChange(swapPlace(placed, i, e.target.value))}>
                    {!placed.places[i] && <option value="">– frei –</option>}
                    {starters.map((p) => (
                      <option key={p.playerId} value={p.playerId}>
                        {matchPlayerLabel(p)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              {placed.left.length > 0 && <p className="text-sm text-amber-300">Ohne Platz: {placed.left.map(matchPlayerLabel).join(', ')}</p>}
              <p className="text-xs text-slate-400">Wählst du jemanden, der schon auf dem Feld steht, tauschen die beiden den Platz.</p>
            </div>
          </div>
        )}
        {presenting && <PresentationMode slides={slidesFromMatch(match, team)} onClose={() => setPresenting(false)} />}
      </div>
    </div>
  )
}

/** Position code; formations of small teams only know the keeper, the others are counted. */
function slotLabel(formation: string, position: string, index: number): string {
  return LINEUP_FORMATIONS[11].includes(formation) || position === 'TW' ? position : String(index + 1)
}
