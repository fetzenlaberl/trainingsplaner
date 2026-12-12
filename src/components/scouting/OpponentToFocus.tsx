import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { createId, type Match } from '../../teams/match'
import type { OpponentPlayer } from '../../teams/matchTagData'
import { sortScouts, type ScoutPlayer } from '../../scouting/scout'
import { listScouts, putScouts } from '../../scouting/scoutDb'
import { scoutForOpponent, tagLine, takeOpponent } from '../../scouting/scoutFromMatch'
import { buttonClass, inputClass } from '../ui'

const PRIMARY = buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600')

/** "🔭 In den Fokus": an opponent player of a tagged match becomes a player in focus with a report. */
export function OpponentToFocus({ match, teamName, opponent, onClose, onDone }: { match: Match; teamName: string; opponent: OpponentPlayer; onClose: () => void; onDone: (text: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [scouts, setScouts] = useState<ScoutPlayer[] | null>(null)
  const [target, setTarget] = useState<string>('')
  const [name, setName] = useState(opponent.name?.trim() || `Nr. ${opponent.number}`)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    listScouts().then(
      (list) => {
        if (cancelled) return
        setScouts(list)
        setTarget(scoutForOpponent(list, match, opponent)?.player.id ?? '')
      },
      (err) => {
        console.error(err)
        if (!cancelled) setScouts([])
      },
    )
    return () => {
      cancelled = true
    }
  }, [match, opponent])

  const found = scouts ? scoutForOpponent(scouts, match, opponent) : null
  const line = tagLine(match, opponent)
  async function save() {
    const into = scouts?.find((p) => p.id === target) ?? null
    const now = Date.now()
    const next = takeOpponent(into, match, teamName, opponent, createId('scout'), now)
    if (!into) next.name = name.trim().slice(0, 80) || next.name
    try {
      await putScouts([next])
      onDone(`„${next.name}“ ist ${into ? 'ergänzt' : 'neu'} in „Im Fokus“.`)
    } catch (err) {
      console.error(err)
      setError('Speichern hat nicht geklappt.')
    }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label="In den Fokus übernehmen" tabIndex={-1} onClick={(e) => e.stopPropagation()} className="flex w-full max-w-md flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none">
        <h2 className="text-lg font-semibold text-white">🔭 In den Fokus übernehmen</h2>
        <p className="text-sm text-slate-300">
          Gegnerspieler <b>{[opponent.number, opponent.name].filter(Boolean).join(' ')}</b> ({match.opponent.trim() || 'Gegner'}) bekommt einen Sichtungsbericht von diesem Spiel
          {line ? ` mit seinen Zahlen: ${line}.` : '.'} Nochmal übernehmen aktualisiert den Bericht.
        </p>
        {scouts === null ? (
          <p className="text-sm text-slate-400">Wird geladen …</p>
        ) : (
          <>
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              Spieler im Fokus
              <select className={inputClass} value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="">+ Neuer Spieler</option>
                {sortScouts(scouts, 'name').map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name || 'Ohne Namen'}
                    {p.club ? ` (${p.club})` : ''}
                    {found?.player.id === p.id ? (found.linked ? ' – schon verknüpft' : ' – passt') : ''}
                  </option>
                ))}
              </select>
            </label>
            {!target && (
              <label className="flex flex-col gap-1 text-xs text-slate-400">
                Name
                <input className={inputClass} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
              </label>
            )}
          </>
        )}
        {error && <p className="text-sm text-red-300">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className={PRIMARY} disabled={scouts === null} onClick={() => void save()}>
            🔭 Übernehmen
          </button>
        </div>
      </div>
    </div>
  )
}
