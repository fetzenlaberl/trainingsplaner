import { useEffect, useMemo, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { listHomePrograms, putHomePrograms } from '../teams/homeProgramDb'
import type { HomeProgram } from '../teams/homeProgram'
import { applyTransfer, planTransfer, playerMap, transferSources } from '../teams/homeTransfer'
import { createId, dateText } from '../teams/match'
import type { Team } from '../teams/team'
import { buttonClass } from './ui'

/**
 * Takes over the home programme records of another squad (e.g. "SC Mautern HP27" → "SC Mautern 2027"):
 * players are matched by name and number, a preview shows what goes over, the source stays untouched.
 */
export function HomeTransferDialog({
  team,
  teams,
  onClose,
  onDone,
}: {
  team: Team
  teams: Team[]
  onClose: () => void
  onDone: (programs: HomeProgram[]) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const sources = useMemo(() => transferSources(teams, team), [teams, team])
  const [all, setAll] = useState<HomeProgram[] | null>(null)
  const [sourceId, setSourceId] = useState(() => (sources[0]?.sameStem ? sources[0].team.id : ''))
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const [overwrite, setOverwrite] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    listHomePrograms().then(setAll, (err) => {
      console.error(err)
      setAll([])
      setError('Die Heimprogramme konnten nicht geladen werden.')
    })
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const source = sources.find((s) => s.team.id === sourceId)?.team
  const players = useMemo(() => (source ? playerMap(source, team) : null), [source, team])
  const items = useMemo(
    () => (all && source && players ? planTransfer(all.filter((p) => p.teamId === source.id), all.filter((p) => p.teamId === team.id), players.map) : []),
    [all, source, team.id, players],
  )
  const chosen = items.filter((i) => !skipped.has(i.source.id))
  const conflicts = chosen.reduce((n, i) => n + i.conflicts, 0)

  async function takeOver() {
    if (!players || chosen.length === 0) return
    const stored = applyTransfer(chosen, players.map, team.id, overwrite, Date.now(), () => createId('home'))
    try {
      await putHomePrograms(stored)
      onDone(stored)
    } catch (err) {
      console.error(err)
      setError('Das Übernehmen konnte nicht gespeichert werden.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="home-transfer-title" className="flex max-h-full w-full max-w-2xl flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none">
        <h2 id="home-transfer-title" className="text-base font-semibold text-white">
          Von anderer Mannschaft übernehmen
        </h2>
        <p className="text-xs text-slate-400">
          Holt die Einträge des Heimprogramms (✓ ½ ✗ K R und Noten) in „{team.name}“. Die Spieler werden über Name und Nummer zugeordnet. Die andere Mannschaft bleibt unverändert, Einträge hier werden nur bei „Bei Abweichung übernehmen“ überschrieben.
        </p>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          Übernehmen von
          <select className="rounded bg-slate-800 px-2 py-1.5 text-slate-100" value={sourceId} onChange={(e) => { setSourceId(e.target.value); setSkipped(new Set()) }}>
            <option value="">– Mannschaft wählen –</option>
            {sources.map(({ team: t, sameStem }) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {sameStem ? ' (gleicher Name)' : ''}
              </option>
            ))}
          </select>
        </label>
        <div className="-mx-2 flex min-h-0 flex-col gap-2 overflow-y-auto px-2">
          {sources.length === 0 && <p className="text-sm text-slate-400">Es gibt keine andere Mannschaft.</p>}
          {source && all === null && <p className="text-sm text-slate-400">Wird geladen …</p>}
          {source && all && items.length === 0 && <p className="text-sm text-slate-400">„{source.name}“ hat kein Heimprogramm.</p>}
          {players && items.length > 0 && (
            <p className="text-sm text-slate-300">
              {players.map.size} von {source!.players.length + (source!.trash?.length ?? 0)} Spielern gefunden
              {players.unmatched.length ? `, ohne Gegenstück: ${players.unmatched.slice(0, 8).join(', ')}${players.unmatched.length > 8 ? ' …' : ''}` : ''}.
            </p>
          )}
          {items.map((item) => {
            const p = item.source
            const off = skipped.has(p.id)
            return (
              <label key={p.id} className="flex items-start gap-2 rounded-lg bg-slate-800 px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={!off}
                  onChange={() => setSkipped((s) => { const n = new Set(s); if (off) n.delete(p.id); else n.add(p.id); return n })}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold text-slate-100">
                    {p.title || 'Heimprogramm'} <span className="text-xs font-normal text-slate-400">{dateText(p.from)} – {dateText(p.to)}</span>
                  </span>
                  <span className="text-xs text-slate-400">
                    {item.twin ? 'Gibt es hier schon, wird ergänzt' : 'Wird hier neu angelegt'}: {item.added} Einträge
                    {item.conflicts ? `, ${item.conflicts} abweichend` : ''}
                    {item.dropped ? `, ${item.dropped} ohne Spieler hier` : ''}
                    {item.noPeriod ? `, ${item.noPeriod} ohne passende Woche/Einheit` : ''}
                  </span>
                </span>
              </label>
            )
          })}
          {conflicts > 0 && (
            <label className="flex items-center gap-2 text-sm text-amber-300">
              <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} />
              Bei Abweichung übernehmen ({conflicts} Einträge hier werden überschrieben)
            </label>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={chosen.length === 0} onClick={() => void takeOver()}>
            Übernehmen
          </button>
        </div>
      </div>
    </div>
  )
}
