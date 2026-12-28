import { flashElement, useJump } from '../search/useJump'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { downloadBlob } from '../export/download'
import { PLAYER_COLORS } from '../items/palette'
import {
  addPlayer,
  createTeam,
  duplicateTeam,
  importPlayers,
  movePlayer,
  playerLabel,
  purgeTrash,
  restorePlayer,
  trashPlayer,
  groupedPositions,
  positionText,
  sortTeams,
  type ImportMode,
  type Position,
  type Team,
  type TeamPlayer,
  setPlayerAbsences,
  setPlayerProfile,
} from '../teams/team'
import { absenceBadge, currentOrNextAbsence } from '../teams/absence'
import { todayIso } from '../store/drillHelpers'
import { AbsenceDialog } from './AbsenceDialog'
import { AbsenceOverviewPanel } from './AbsenceOverviewPanel'
import { CSV_TEMPLATE, decodeCsv, parsePlayersCsv, type CsvPlayer } from '../teams/teamCsv'
import { ImportError, readPdfText } from '../import/fileImport'
import { parseMatchReport, type ReportTeam } from '../teams/matchReport'
import { MatchReportDialog } from './MatchReportDialog'
import { deleteTeam, listTeams, putTeam, putTeams } from '../teams/teamDb'
import { teamSections } from '../teams/teamOrder'
import { TeamOrderEditor } from './TeamOrderEditor'
import { useSaveState, type SaveState } from '../hooks/useSaveState'
import { SaveButton } from './SaveButton'
import { TrashIcon } from './TrashIcon'
import { PlayerProfileDialog } from './PlayerProfileDialog'
import { DevelopmentPanel } from './DevelopmentPanel'
import { LoadPanel } from './LoadPanel'
import { openGoals } from '../teams/playerProfile'
import { MatchesPanel } from './MatchesPanel'
import { TagActionSetEditor } from './tagging/TagActionSetEditor'
import { actionSetChange } from '../teams/tagActionSet'
import { SeasonStatsPanel } from './SeasonStatsPanel'
import { deleteAttendance, listAttendance } from '../teams/attendanceDb'
import { markColor, markText } from '../teams/performance'
import { squadForm, trendArrow, type PlayerForm } from '../teams/performanceStats'
import { deleteHomeProgram, listHomePrograms } from '../teams/homeProgramDb'
import { HomeProgramPanel } from './HomeProgramPanel'
import { deleteMatch, listMatches } from '../teams/matchDb'
import { buttonClass, dangerButtonClass, inputClass } from './ui'
import { useIsPhone } from '../hooks/useIsPhone'
import { BackupReminder } from './BackupReminder'
import { useCloudRevision } from '../cloud/cloudSync'

const LOAD_ERROR =
  'Die Mannschaften konnten nicht geladen werden. Möglicherweise erlaubt dieser Browser (z. B. im privaten Modus) keine dauerhafte Speicherung.'

function reportSaveError(err: unknown) {
  console.error(err)
  window.alert('Die Mannschaft konnte nicht gespeichert werden.')
}

const changed = (team: Team, change: Partial<Team>): Team => ({ ...team, ...change, updatedAt: Date.now() })

/** Squads: teams with players (number, name, position, starting eleven). Saved automatically. */
export function TeamsView() {
  const [teams, setTeams] = useState<Team[] | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const cloudRevision = useCloudRevision()
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'squad' | 'matches' | 'stats' | 'development' | 'load' | 'home'>('squad')
  const phone = useIsPhone()
  const [jumpMatch, setJumpMatch] = useState<{ id: string; n: number } | null>(null)
  useJump(['player', 'match'], teams !== null, (t) => {
    if (t.teamId) setSelectedId(t.teamId)
    if (t.kind === 'player') {
      setTab('squad')
      flashElement(`[data-player-id="${t.id}"]`)
    } else {
      setTab('matches')
      setJumpMatch((j) => ({ id: t.id, n: (j?.n ?? 0) + 1 }))
    }
  })
  // On the phone the tabs scroll sideways: keep the chosen one in view.
  useEffect(() => {
    if (phone) document.querySelector('[aria-label="Ansicht der Mannschaft"] [aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [phone, tab])

  useEffect(() => {
    let cancelled = false
    listTeams().then(
      (loaded) => {
        if (cancelled) return
        setTeams(loaded)
        setSelectedId((id) => (id && loaded.some((t) => t.id === id) ? id : (loaded[0]?.id ?? null)))
      },
      (err) => {
        console.error(err)
        if (!cancelled) setError(LOAD_ERROR)
      },
    )
    return () => {
      cancelled = true
    }
  }, [cloudRevision])

  const selected = teams?.find((t) => t.id === selectedId) ?? null
  const { stateOf, track } = useSaveState()
  const [ordering, setOrdering] = useState(false)

  /** Order or groups changed: keep the whole list, save the teams that changed. */
  function saveOrder(list: Team[]) {
    const before = new Map((teams ?? []).map((t) => [t.id, t]))
    const changedTeams = list.filter((t) => before.get(t.id) !== t)
    setTeams(sortTeams(list))
    if (changedTeams.length) putTeams(changedTeams).catch(reportSaveError)
  }
  const sections = teams ? teamSections(teams) : []
  const grouped = sections.some((s) => s.group)

  function save(team: Team) {
    setTeams((list) => sortTeams([...(list ?? []).filter((t) => t.id !== team.id), team]))
    track(team.id, putTeam(team), reportSaveError)
  }

  function update(change: Partial<Team>) {
    if (selected) save(changed(selected, change))
  }

  function handleNew() {
    const team = createTeam(Date.now(), PLAYER_COLORS[0].value)
    save(team)
    setSelectedId(team.id)
  }

  function handleDuplicate() {
    if (!selected) return
    const copy = duplicateTeam(selected, Date.now())
    save(copy)
    setSelectedId(copy.id)
  }

  function handleDelete() {
    if (!selected || !window.confirm(`„${selected.name}“ mit allen Spielern, Spielberichten, der Anwesenheit und den Heimprogrammen löschen?`)) return
    const remaining = (teams ?? []).filter((t) => t.id !== selected.id)
    setTeams(remaining)
    setSelectedId(remaining[0]?.id ?? null)
    deleteTeam(selected.id).catch(reportSaveError)
    const teamId = selected.id
    listMatches()
      .then((all) => Promise.all(all.filter((m) => m.teamId === teamId).map((m) => deleteMatch(m.id))))
      .catch(reportSaveError)
    listAttendance()
      .then((all) => Promise.all(all.filter((a) => a.teamId === teamId).map((a) => deleteAttendance(a.id))))
      .catch(reportSaveError)
    listHomePrograms()
      .then((all) => Promise.all(all.filter((p) => p.teamId === teamId).map((p) => deleteHomeProgram(p.id))))
      .catch(reportSaveError)
  }

  const tabs = (
    <div
      role="tablist"
      aria-label="Ansicht der Mannschaft"
      className={`mx-auto flex max-w-3xl gap-1 border-b border-slate-700 ${phone ? 'w-full overflow-x-auto [scrollbar-width:none]' : 'mb-4'}`}
    >
      {(
        [
          ['squad', 'Kader'],
          ['matches', phone ? 'Spiele' : 'Spielberichte'],
          ['stats', 'Auswertung'],
          ['development', 'Entwicklung'],
          ['load', 'Belastung'],
          ['home', phone ? 'Heim' : 'Heimprogramm'],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={tab === key}
          onClick={() => setTab(key)}
          className={`rounded-t-md px-4 py-2 text-sm font-semibold ${phone ? 'min-h-11 flex-1' : ''} ${
            tab === key ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )

  const content = selected ? (
    tab === 'squad' ? (
      <>
        <div className="mb-3">
          <BackupReminder what="Kader, Spielberichte und Anwesenheit liegen auf diesem Gerät – eine Sicherungsdatei oder der Abgleich mit Google Drive schützt sie." />
        </div>
        <TeamEditor
          key={selected.id}
          team={selected}
          onChange={update}
          saveState={stateOf(selected.id)}
          onSave={() => update({})}
          onDelete={handleDelete}
          onDuplicate={handleDuplicate}
        />
      </>
    ) : tab === 'matches' ? (
      <MatchesPanel key={`${selected.id}-${jumpMatch?.n ?? 0}`} team={selected} onTeamChange={update} initialOpenId={jumpMatch?.id ?? null} />
    ) : tab === 'home' ? (
      <HomeProgramPanel key={selected.id} team={selected} teams={teams ?? []} />
    ) : tab === 'load' ? (
      <LoadPanel key={selected.id} team={selected} />
    ) : tab === 'development' ? (
      <DevelopmentPanel key={selected.id} team={selected} onChange={update} />
    ) : (
      <SeasonStatsPanel key={selected.id} team={selected} />
    )
  ) : null

  // Phone: team as a choice at the top instead of a list, the three views as tabs below it.
  if (phone) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <div className="flex shrink-0 flex-col gap-2 border-b border-slate-700 bg-slate-900 px-3 pt-2">
          <div className="flex items-center gap-2">
            {teams && teams.length > 0 ? (
              <select
                className={`${inputClass} min-w-0 flex-1`}
                aria-label="Mannschaft"
                value={selectedId ?? ''}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {sections.map((s) => {
                  const options = s.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {(t.name || 'Ohne Namen') + ` (${t.players.length} Spieler)`}
                    </option>
                  ))
                  return grouped ? (
                    <optgroup key={s.group || '\u0000'} label={s.group || 'Ohne Gruppe'}>
                      {options}
                    </optgroup>
                  ) : (
                    options
                  )
                })}
              </select>
            ) : (
              <span className="flex-1 text-sm text-slate-400">
                {error ?? (teams === null ? 'Wird geladen …' : 'Noch keine Mannschaft.')}
              </span>
            )}
            {teams && teams.length > 1 && (
              <button type="button" className={buttonClass} onClick={() => setOrdering(true)} aria-label="Mannschaften ordnen und gruppieren" title="Reihenfolge und Gruppen (z. B. Ligen)">
                ↕
              </button>
            )}
            <button type="button" className={buttonClass} onClick={handleNew}>
              + Neu
            </button>
          </div>
          {ordering && teams && (
            <div role="dialog" aria-modal="true" aria-label="Mannschaften ordnen" className="fixed inset-0 z-50 overflow-y-auto bg-slate-950 p-3">
              <h2 className="mb-2 text-lg font-semibold text-white">Mannschaften ordnen</h2>
              <TeamOrderEditor teams={teams} onChange={saveOrder} onDone={() => setOrdering(false)} />
            </div>
          )}
          {selected && tabs}
        </div>
        <section className="min-h-0 flex-1 overflow-y-auto p-3">{content}</section>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col overflow-hidden md:flex-row">
      <aside className={`flex shrink-0 flex-col border-b border-slate-700 bg-slate-900 md:max-h-none md:border-r md:border-b-0 ${ordering ? 'max-h-[60vh] md:w-80' : 'max-h-48 md:w-64'}`}>
        <div className="flex gap-2 p-3">
          <button type="button" className={`${buttonClass} flex-1 justify-center`} onClick={handleNew}>
            {teams && teams.length > 1 ? '+ Mannschaft' : '+ Neue Mannschaft'}
          </button>
          {teams && teams.length > 1 && (
            <button type="button" className={buttonClass} aria-pressed={ordering} onClick={() => setOrdering(!ordering)} title="Reihenfolge und Gruppen (z. B. Ligen)">
              ↕ Ordnen
            </button>
          )}
        </div>
        {ordering && teams ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            <TeamOrderEditor teams={teams} onChange={saveOrder} onDone={() => setOrdering(false)} />
          </div>
        ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          {error && <li className="p-2 text-sm text-red-300">{error}</li>}
          {!error && teams === null && <li className="p-2 text-sm text-slate-400">Wird geladen …</li>}
          {teams?.length === 0 && (
            <li className="p-2 text-sm text-slate-400">Noch keine Mannschaft. Leg mit „+ Neue Mannschaft“ los.</li>
          )}
          {sections.flatMap((s) => [
            ...(grouped
              ? [
                  <li key={`g-${s.group}`} className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-slate-400 uppercase">
                    {s.group || 'Ohne Gruppe'}
                  </li>,
                ]
              : []),
            ...s.teams.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                aria-current={t.id === selectedId ? 'true' : undefined}
                onClick={() => setSelectedId(t.id)}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left ${
                  t.id === selectedId ? 'bg-emerald-700 text-white' : 'text-slate-200 hover:bg-slate-800'
                }`}
              >
                <span className="h-3 w-3 shrink-0 rounded-full border border-white/40" style={{ backgroundColor: t.color }} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{t.name || 'Ohne Namen'}</span>
                  <span className="text-xs opacity-75">{t.players.length} Spieler</span>
                </span>
              </button>
            </li>
            )),
          ])}
        </ul>
        )}
      </aside>

      <section className="min-h-0 flex-1 overflow-y-auto p-4">
        {selected ? (
          <>
            {tabs}
            {content}
          </>
        ) : (
          teams && <p className="text-sm text-slate-400">Wähle links eine Mannschaft oder leg eine neue an.</p>
        )}
      </section>
    </div>
  )
}

interface TeamEditorProps {
  team: Team
  onChange: (change: Partial<Team>) => void
  saveState: SaveState
  onSave: () => void
  onDelete: () => void
  onDuplicate: () => void
}

function TeamEditor({ team, onChange, saveState, onSave, onDelete, onDuplicate }: TeamEditorProps) {
  const setPlayers = (players: TeamPlayer[]) => onChange({ players })
  const updatePlayer = (id: string, change: Partial<TeamPlayer>) =>
    setPlayers(team.players.map((p) => (p.id === id ? { ...p, ...change } : p)))
  const starters = team.players.filter((p) => p.starter).length
  const csvInputRef = useRef<HTMLInputElement>(null)
  const [pendingImport, setPendingImport] = useState<CsvPlayer[] | null>(null)
  const [importMessage, setImportMessage] = useState<string | null>(null)
  const reportInputRef = useRef<HTMLInputElement>(null)
  const [reportTeams, setReportTeams] = useState<ReportTeam[] | null>(null)
  const [readingReport, setReadingReport] = useState(false)
  const [profileId, setProfileId] = useState<string | null>(null)
  const profilePlayer = team.players.find((p) => p.id === profileId) ?? null
  const [absenceId, setAbsenceId] = useState<string | null>(null)
  const absencePlayer = team.players.find((p) => p.id === absenceId) ?? null
  const today = todayIso()
  const cloudRevision = useCloudRevision()
  const [form, setForm] = useState<Map<string, PlayerForm>>(new Map())
  useEffect(() => {
    let cancelled = false
    Promise.all([listMatches(), listAttendance()]).then(
      ([matches, attendance]) => {
        if (!cancelled) setForm(squadForm(team, matches, attendance))
      },
      (err) => console.error(err),
    )
    return () => {
      cancelled = true
    }
  }, [team.id, team.players, cloudRevision])

  function applyImport(players: CsvPlayer[], mode: ImportMode) {
    onChange({ players: importPlayers(team, players, mode).players })
    setPendingImport(null)
    setImportMessage(`${players.length} Spieler importiert.`)
  }

  async function handleCsvFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImportMessage(null)
    try {
      const { players, skipped } = parsePlayersCsv(decodeCsv(await file.arrayBuffer()))
      if (players.length === 0) {
        setImportMessage('In der Datei wurden keine Spieler gefunden. Tipp: „Vorlage herunterladen“ zeigt das erwartete Format.')
        return
      }
      if (skipped > 0) setImportMessage(`${skipped} leere Zeile(n) übersprungen.`)
      offerImport(players)
    } catch (err) {
      console.error(err)
      setImportMessage('Die Datei konnte nicht gelesen werden.')
    }
  }

  /** Players taken from a file: straight in for an empty squad, otherwise ask replace/append. */
  function offerImport(players: CsvPlayer[]) {
    if (team.players.length === 0) applyImport(players, 'replace')
    else setPendingImport(players)
  }

  async function handleReportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImportMessage(null)
    setReadingReport(true)
    try {
      const pages = await readPdfText(file)
      if (!pages.some((items) => items.some((i) => i.str.trim() !== ''))) {
        setImportMessage('Im PDF ist kein Text, nur ein Bild (z. B. ein Scan). Solche Spielberichte kann die App nicht lesen.')
        return
      }
      const teams = parseMatchReport(pages)
      if (teams.length === 0) {
        setImportMessage('Im Spielbericht wurden keine Zeilen mit Nummer und Name gefunden.')
        return
      }
      setReportTeams(teams)
    } catch (err) {
      console.error(err)
      setImportMessage(err instanceof ImportError ? err.message : 'Das PDF konnte nicht gelesen werden.')
    } finally {
      setReadingReport(false)
    }
  }

  function handleTemplate() {
    downloadBlob(new Blob([CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' }), 'kader-vorlage.csv')
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      {/* Stays in view while scrolling through a long squad. */}
      <div className="sticky -top-4 z-10 flex flex-wrap items-center gap-2 bg-slate-900 py-2">
        <input
          className={`${inputClass} min-w-0 flex-1 text-lg font-semibold`}
          aria-label="Name der Mannschaft"
          value={team.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
        <SaveButton
          dirty={saveState === 'failed'}
          saving={saveState === 'saving'}
          onSave={onSave}
          savedTitle="Mannschaft gespeichert"
        />
        <button type="button" className={buttonClass} onClick={onDuplicate} title="Mannschaft mit Spielern kopieren">
          Kopieren
        </button>
        <button type="button" className={dangerButtonClass} onClick={onDelete}>
          Löschen
        </button>
      </div>

      <div role="group" aria-label="Teamfarbe" className="flex flex-wrap items-center gap-1.5">
        <span className="text-sm text-slate-400">Teamfarbe</span>
        {PLAYER_COLORS.map((c) => (
          <button
            key={c.value}
            type="button"
            title={c.name}
            aria-label={c.name}
            aria-pressed={team.color === c.value}
            onClick={() => onChange({ color: c.value })}
            className={`h-8 w-8 rounded-full border-2 ${
              team.color === c.value ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'
            }`}
            style={{ backgroundColor: c.value }}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-white">
          Kader <span className="font-normal text-slate-400">· {team.players.length} Spieler, {starters} in der Startelf</span>
        </h2>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            className={buttonClass}
            title="Kader aus einer Tabelle laden (z. B. aus Excel als CSV gespeichert): Nummer, Name, Position, Startelf"
            onClick={() => csvInputRef.current?.click()}
          >
            CSV importieren
          </button>
          <button
            type="button"
            className={buttonClass}
            disabled={readingReport}
            title="Nummern und Namen aus einem Spielbericht (PDF) übernehmen; das PDF wird nur auf diesem Gerät gelesen"
            onClick={() => reportInputRef.current?.click()}
          >
            {readingReport ? 'PDF wird gelesen …' : 'Aus PDF-Spielbericht …'}
          </button>
          <input
            ref={reportInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => void handleReportFile(e)}
          />
          <button type="button" className={buttonClass} onClick={handleTemplate}>
            Vorlage herunterladen
          </button>
          <button type="button" className={buttonClass} onClick={() => onChange(addPlayer(team))}>
            + Spieler
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            className="hidden"
            onChange={(e) => void handleCsvFile(e)}
          />
        </div>
      </div>

      {pendingImport && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-600/60 bg-emerald-600/10 px-4 py-3 text-sm text-emerald-50">
          <span className="mr-auto">
            {pendingImport.length} Spieler gefunden. Die Mannschaft hat schon {team.players.length} Spieler.
          </span>
          <button type="button" className={buttonClass} onClick={() => applyImport(pendingImport, 'replace')}>
            Kader ersetzen
          </button>
          <button type="button" className={buttonClass} onClick={() => applyImport(pendingImport, 'append')}>
            Anhängen
          </button>
          <button type="button" className={buttonClass} onClick={() => setPendingImport(null)}>
            Abbrechen
          </button>
        </div>
      )}
      {importMessage && <p className="text-sm text-slate-300">{importMessage}</p>}
      {reportTeams && (
        <MatchReportDialog
          teams={reportTeams}
          onClose={() => setReportTeams(null)}
          onTake={(players) => {
            setReportTeams(null)
            offerImport(players)
          }}
        />
      )}

      {profilePlayer && (
        <PlayerProfileDialog
          team={team}
          player={profilePlayer}
          onChange={(profile) => setPlayers(setPlayerProfile(team.players, profilePlayer.id, profile))}
          onClose={() => setProfileId(null)}
        />
      )}

      {absencePlayer && (
        <AbsenceDialog
          player={absencePlayer}
          onChange={(absences) => setPlayers(setPlayerAbsences(team.players, absencePlayer.id, absences))}
          onClose={() => setAbsenceId(null)}
        />
      )}

      {team.players.length === 0 && (
        <p className="text-sm text-slate-400">Noch keine Spieler. Füge sie mit „+ Spieler“ hinzu.</p>
      )}

      <ol className="flex flex-col gap-1.5">
        {team.players.map((player, index) => {
          const out = currentOrNextAbsence(player.absences, today)
          return (
          <li key={player.id} data-player-id={player.id} className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 p-2">
            <input
              className={`${inputClass} w-14 text-center`}
              aria-label="Nummer"
              inputMode="numeric"
              maxLength={3}
              value={player.number}
              onChange={(e) => updatePlayer(player.id, { number: e.target.value })}
            />
            <input
              className={`${inputClass} min-w-44 flex-[3] basis-56`}
              aria-label="Name"
              placeholder="Name"
              value={player.name}
              onChange={(e) => updatePlayer(player.id, { name: e.target.value })}
            />
            <select
              className={`${inputClass} max-w-44 min-w-0 flex-1`}
              aria-label="Position"
              value={player.position ?? ''}
              onChange={(e) =>
                updatePlayer(player.id, e.target.value === '' ? { position: null, altPositions: undefined } : { position: e.target.value as Position, altPositions: player.altPositions?.filter((c) => c !== e.target.value) })
              }
            >
              <option value="">Position –</option>
              {groupedPositions().map((g) => (
                <optgroup key={g.group} label={g.group}>
                  {g.positions.map((p) => (
                    <option key={p.code} value={p.code}>
                      {positionText(p)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {(player.altPositions ?? []).map((code) => (
              <button
                key={code}
                type="button"
                className="rounded-md bg-slate-800 px-1.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                title={`Weitere Position ${code} entfernen`}
                aria-label={`Weitere Position ${code} entfernen`}
                onClick={() => {
                  const rest = (player.altPositions ?? []).filter((c) => c !== code)
                  updatePlayer(player.id, { altPositions: rest.length > 0 ? rest : undefined })
                }}
              >
                {code} ✕
              </button>
            ))}
            <select
              className={`${inputClass} w-24`}
              aria-label="Weitere Position hinzufügen"
              title="Weitere Position, auf der er auch spielen kann"
              disabled={player.position === null}
              value=""
              onChange={(e) => {
                const code = e.target.value as Position
                if (code) updatePlayer(player.id, { altPositions: [...(player.altPositions ?? []), code] })
              }}
            >
              <option value="">+ Position</option>
              {groupedPositions().map((g) => (
                <optgroup key={g.group} label={g.group}>
                  {g.positions
                    .filter((p) => p.code !== player.position && !(player.altPositions ?? []).includes(p.code))
                    .map((p) => (
                      <option key={p.code} value={p.code}>
                        {positionText(p)}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            <label className="flex items-center gap-1 px-1 text-sm text-slate-300">
              <input
                type="checkbox"
                className="h-4 w-4 accent-emerald-500"
                checked={player.starter}
                onChange={(e) => updatePlayer(player.id, { starter: e.target.checked })}
              />
              Startelf
            </label>
            {form.get(player.id) && (
              <span
                className="rounded-md bg-slate-800 px-1.5 py-1 text-xs text-slate-200"
                title={`Form: Schnitt der letzten ${form.get(player.id)?.count} Noten (0–5)`}
              >
                Form{' '}
                <b style={{ color: markColor(form.get(player.id)?.average ?? 0) }}>{markText(form.get(player.id)?.average ?? null)}</b>
                {trendArrow(form.get(player.id)?.trend ?? null)}
              </span>
            )}
            <button
              type="button"
              className={`${buttonClass} ${player.profile ? 'text-emerald-300' : ''}`}
              title="Entwicklung: Stärken, Baustellen und Ziele dieses Spielers"
              aria-label="Entwicklung"
              onClick={() => setProfileId(player.id)}
            >
              📈
              {openGoals(player.profile).length > 0 && (
                <span className="ml-1 rounded-full bg-emerald-700 px-1.5 text-xs text-white" aria-label={`${openGoals(player.profile).length} offene Ziele`}>
                  {openGoals(player.profile).length}
                </span>
              )}
            </button>
            <button
              type="button"
              className={`${buttonClass} ${out && !out.upcoming ? 'bg-violet-800 text-white hover:bg-violet-700' : out ? 'text-violet-200' : ''}`}
              title={
                out
                  ? `${absenceBadge(out.absence, out.upcoming)}${out.absence.note ? ` – ${out.absence.note}` : ''}`
                  : 'Ausfälle: verletzt, krank, Urlaub, gesperrt – von/bis'
              }
              aria-label="Ausfälle"
              onClick={() => setAbsenceId(player.id)}
            >
              {out ? absenceBadge(out.absence, out.upcoming, true) : '✚'}
            </button>
            <button
              type="button"
              className={buttonClass}
              aria-label="Nach oben"
              disabled={index === 0}
              onClick={() => setPlayers(movePlayer(team.players, index, -1))}
            >
              ↑
            </button>
            <button
              type="button"
              className={buttonClass}
              aria-label="Nach unten"
              disabled={index === team.players.length - 1}
              onClick={() => setPlayers(movePlayer(team.players, index, 1))}
            >
              ↓
            </button>
            <button
              type="button"
              className={dangerButtonClass}
              aria-label="Spieler in den Papierkorb"
              title="In den Papierkorb"
              onClick={() => onChange(trashPlayer(team, player.id))}
            >
              <TrashIcon />
            </button>
          </li>
          )
        })}
      </ol>
      <AbsenceOverviewPanel team={team} today={today} onOpen={setAbsenceId} />
      {(team.trash?.length ?? 0) > 0 && (
        <details className="rounded-lg border border-slate-700 bg-slate-900/60 p-2">
          <summary className="flex min-h-10 cursor-pointer items-center gap-2 px-1 text-sm text-slate-300">
            <TrashIcon />
            Papierkorb ({team.trash?.length})
          </summary>
          <ul className="mt-1 flex flex-col gap-1">
            {team.trash?.map((player) => (
              <li key={player.id} className="flex flex-wrap items-center gap-1.5 rounded-md bg-slate-800/60 px-2 py-1">
                <span className="mr-auto text-sm text-slate-300">{playerLabel(player)}</span>
                <button type="button" className={buttonClass} onClick={() => onChange(restorePlayer(team, player.id))}>
                  Wiederherstellen
                </button>
                <button
                  type="button"
                  className={dangerButtonClass}
                  onClick={() => {
                    if (window.confirm(`${playerLabel(player)} endgültig löschen?`)) onChange(purgeTrash(team, player.id))
                  }}
                >
                  Endgültig löschen
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-1 flex justify-end">
            <button
              type="button"
              className={dangerButtonClass}
              onClick={() => {
                if (window.confirm('Papierkorb leeren? Die Spieler sind dann endgültig gelöscht.')) onChange(purgeTrash(team))
              }}
            >
              Papierkorb leeren
            </button>
          </div>
        </details>
      )}
      <details className="rounded-lg border border-slate-700 bg-slate-900/60 p-2">
        <summary className="flex min-h-10 cursor-pointer items-center px-1 text-sm text-slate-300">
          🏷 Aktionen fürs Taggen{team.tagActions ? ' (eigene Auswahl)' : ''}
        </summary>
        <div className="mt-1">
          <TagActionSetEditor set={team.tagActions} onChange={(set) => onChange(actionSetChange(set))} />
        </div>
      </details>
      <p className="text-xs text-slate-500">
        Die Daten bleiben nur in diesem Browser. Für die Aufstellung genügen Name, Nummer und Position – bitte keine
        weiteren persönlichen Daten eintragen; Notizen unter „📈 Entwicklung“ sachlich und sportlich halten.
      </p>
    </div>
  )
}
