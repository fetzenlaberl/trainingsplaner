import { useEffect, useMemo, useState } from 'react'
import { applyTransfer, hasTransferContent, planTransfer, type TransferRow } from '../../questionnaire/profileTransfer'
import type { FormData } from '../../questionnaire/questionnaire'
import type { Team } from '../../teams/team'
import { listTeams, putTeam } from '../../teams/teamDb'
import { buttonClass, inputClass } from '../ui'

/** Takes over what the players wrote about themselves into the development profile of the squad. */
export function ProfileTransferPanel({ form }: { form: FormData }) {
  const [teams, setTeams] = useState<Team[]>([])
  const [teamId, setTeamId] = useState('')
  const [rows, setRows] = useState<TransferRow[]>([])
  const [off, setOff] = useState<Set<string>>(new Set())
  const [info, setInfo] = useState('')
  const season = form.header.season
  const team = teams.find((t) => t.id === teamId)

  useEffect(() => {
    listTeams().then(setTeams).catch(() => setInfo('Die Mannschaften konnten nicht geladen werden.'))
  }, [])

  const usable = useMemo(() => form.answers.filter((a) => hasTransferContent(a, season)), [form.answers, season])

  function choose(id: string) {
    setTeamId(id)
    setInfo('')
    const t = teams.find((x) => x.id === id)
    setRows(t ? planTransfer(usable, t) : [])
    setOff(new Set())
  }

  async function run() {
    if (!team) return
    const chosen = rows.filter((r) => !off.has(r.answer.id) && r.playerId)
    try {
      const next = applyTransfer(team, chosen, season, new Date().toISOString().slice(0, 10), Date.now())
      await putTeam(next)
      setTeams((list) => list.map((t) => (t.id === next.id ? next : t)))
      setInfo(`${chosen.length} Profile ergänzt. Erneutes Übernehmen aktualisiert die Einträge, es entstehen keine Doppelten.`)
    } catch {
      setInfo('Das Speichern hat nicht geklappt.')
    }
  }

  const count = rows.filter((r) => !off.has(r.answer.id) && r.playerId).length
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
      <h3 className="font-semibold text-white">👤 Ins Spielerprofil übernehmen</h3>
      <p className="text-xs text-slate-400">
        Übernommen werden nur eigene Angaben des Spielers: Saisonziel und „Verbessern“ als Ziele, Selbstbild, Fitness und „so hilft er“ als Notiz. Kapitän, Zimmer und Kommando bleiben draußen. Die Mannschaft wird, wenn der Abgleich mit Google Drive an ist, samt Profil mit abgeglichen.
      </p>
      {teams.length === 0 ? (
        <p className="text-sm text-slate-400">Noch keine Mannschaft angelegt (Reiter Mannschaft).</p>
      ) : (
        <select className={`${inputClass} max-w-sm`} value={teamId} onChange={(e) => choose(e.target.value)} aria-label="Mannschaft wählen">
          <option value="">Mannschaft wählen …</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.players.length})
            </option>
          ))}
        </select>
      )}
      {team && usable.length === 0 && <p className="text-sm text-slate-400">Noch kein Bogen mit eigenen Zielen oder Selbstbild.</p>}
      {team && rows.length > 0 && (
        <>
          <ul className="flex flex-col gap-1">
            {rows.map((r) => (
              <li key={r.answer.id} className="flex flex-wrap items-center gap-2 rounded-md bg-slate-800 p-2 text-sm text-slate-200">
                <input type="checkbox" aria-label={`${r.answer.player} übernehmen`} checked={!off.has(r.answer.id) && r.playerId !== null} disabled={r.playerId === null} onChange={() => setOff((o) => { const n = new Set(o); if (n.has(r.answer.id)) n.delete(r.answer.id); else n.add(r.answer.id); return n })} />
                <span className="min-w-0 flex-1 truncate">{r.answer.player}</span>
                <select className={`${inputClass} min-h-8`} aria-label={`Spieler für ${r.answer.player}`} value={r.playerId ?? ''} onChange={(e) => setRows(rows.map((x) => (x.answer.id === r.answer.id ? { ...x, playerId: e.target.value || null } : x)))}>
                  <option value="">nicht gefunden</option>
                  {team.players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name || `Spieler ${p.number}`}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          <button type="button" className={`${buttonClass} self-start bg-emerald-700 hover:bg-emerald-600`} disabled={count === 0} onClick={run}>
            Übernehmen ({count})
          </button>
        </>
      )}
      {info && <p role="status" className="text-sm text-slate-300">{info}</p>}
    </section>
  )
}
