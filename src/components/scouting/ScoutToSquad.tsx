import { useEffect, useState } from 'react'
import { createId } from '../../teams/match'
import { listTeams, putTeam } from '../../teams/teamDb'
import type { Team } from '../../teams/team'
import type { ScoutPlayer } from '../../scouting/scout'
import { toTeamPlayer } from '../../scouting/scoutFit'
import { buttonClass, inputClass } from '../ui'

/** For a signed player: add him to one of the own teams (next free number, main position, strengths/weaknesses). */
export function ScoutToSquad({ player }: { player: ScoutPlayer }) {
  const [teams, setTeams] = useState<Team[]>([])
  const [teamId, setTeamId] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    listTeams().then(
      (list) => {
        if (!cancelled) setTeams(list)
      },
      (err) => console.error(err),
    )
    return () => {
      cancelled = true
    }
  }, [])
  const team = teams.find((t) => t.id === teamId) ?? teams[0] ?? null
  if (teams.length === 0) return <p className="text-xs text-slate-500">Lege unter „Mannschaft“ eine Mannschaft an, um zugesagte Spieler in den Kader zu übernehmen.</p>

  async function take() {
    if (!team) return
    const name = player.name.trim().toLowerCase()
    if (name && team.players.some((p) => p.name.trim().toLowerCase() === name) && !window.confirm(`In „${team.name}“ gibt es schon einen Spieler „${player.name}“. Trotzdem noch einmal anlegen?`)) return
    const added = toTeamPlayer(team, player, createId('player'))
    const next: Team = { ...team, players: [...team.players, added], updatedAt: Date.now() }
    try {
      await putTeam(next)
      setTeams((list) => list.map((t) => (t.id === next.id ? next : t)))
      setNotice(`✓ ${added.name} steht jetzt im Kader von „${team.name}“ (Nummer ${added.number}${added.position ? `, ${added.position}` : ''}).`)
    } catch (err) {
      console.error(err)
      setNotice('Das hat nicht geklappt – bitte noch einmal versuchen.')
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-emerald-800 bg-emerald-950/40 p-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-emerald-200">✅ Zugesagt – in den Kader übernehmen:</span>
        <select className={`${inputClass} min-w-0 flex-1`} aria-label="Mannschaft für die Übernahme" value={team?.id ?? ''} onChange={(e) => setTeamId(e.target.value)}>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name || 'Ohne Namen'}
            </option>
          ))}
        </select>
        <button type="button" className={buttonClass} onClick={take}>
          👥 Übernehmen
        </button>
      </div>
      {notice && (
        <p role="status" className="text-sm text-emerald-300">
          {notice}
        </p>
      )}
    </div>
  )
}
