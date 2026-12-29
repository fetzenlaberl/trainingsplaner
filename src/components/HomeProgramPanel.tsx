import { RpeSelect } from './RpeSelect'
import { useEffect, useRef, useState } from 'react'
import type { LibraryEntry } from '../library/library'
import { listEntries } from '../library/libraryDb'
import { todayIso } from '../store/drillHelpers'
import { playersByNumber } from '../teams/attendance'
import {
  allDone,
  createHomeProgram,
  currentPeriod,
  HOME_STATUSES,
  homeCounts,
  homeEntries,
  homeShare,
  homeShareText,
  MAX_PROGRAM_TEXT,
  periodLabel,
  programPeriods,
  sortPrograms,
  withHomeScore,
  withHomeRpe,
  withHomeStatus,
  withWeekly,
  NOT_PLAYED_HOME,
  unitOf,
  type HomeProgram,
  type HomeStatus,
} from '../teams/homeProgram'
import { deleteHomeProgram, listHomePrograms, putHomePrograms } from '../teams/homeProgramDb'
import { createId, dateText } from '../teams/match'
import { playerLabel, type Team } from '../teams/team'
import { HomeTransferDialog } from './HomeTransferDialog'
import { buttonClass, dangerButtonClass, inputClass } from './ui'
import { MessageDialog } from './MessageDialog'
import { PdfButtons } from './PdfButtons'
import { PrintCropCheck, PrintScenesCheck } from './PrintCropCheck'
import { homeProgramPdf, participantPdf } from '../teams/homeProgramPdf'
import { participantCsv, participantTable } from '../teams/homeParticipants'
import { fileNameFromTitle } from '../model/serialize'
import { downloadBlob } from '../export/download'
import { shareOrDownload } from '../export/share'
import { HOME_FILE_EXTENSION, HomeFileError, homeProgramToFile, parseHomeProgramFile, type ParsedHomeFile } from '../teams/homeProgramFile'
import { HomeImportDialog } from './HomeImportDialog'
import { HomeUnitsEditor } from './HomeUnitsEditor'
import { HomeResultsDialog } from './HomeResultsDialog'
import { MarkSelect } from './MarkSelect'
import { QuickMarkSheet } from './QuickRatingSheet'
import { markText } from '../teams/performance'
import { sortHomeRows, type HomeSortDir, type HomeSortKey } from '../teams/homeSort'
import { homeProgramMessage } from '../export/messages'
import { useCloudRevision } from '../cloud/cloudSync'

const clock = () => Date.now()

function reportError(err: unknown) {
  console.error(err)
  window.alert('Das Heimprogramm konnte nicht gespeichert werden.')
}

/** "Heimprogramm" at the team: programmes for home and who did them (per week or for the whole period). */
export function HomeProgramPanel({ team, teams = [] }: { team: Team; teams?: Team[] }) {
  const [programs, setPrograms] = useState<HomeProgram[] | null>(null)
  const [entries, setEntries] = useState<LibraryEntry[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const [importing, setImporting] = useState<ParsedHomeFile | null>(null)
  const [transferOpen, setTransferOpen] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const today = todayIso()
  const cloudRevision = useCloudRevision()

  useEffect(() => {
    let cancelled = false
    Promise.all([listHomePrograms(), listEntries().catch(() => [])]).then(
      ([all, library]) => {
        if (cancelled) return
        const own = sortPrograms(
          all.filter((p) => p.teamId === team.id),
          todayIso(),
        )
        setPrograms(own)
        setEntries(library)
        setOpenId((id) => id ?? own[0]?.id ?? null)
      },
      (err) => {
        console.error(err)
        if (!cancelled) setPrograms([])
      },
    )
    return () => {
      cancelled = true
    }
  }, [team.id, cloudRevision])

  if (!programs) return <p className="text-sm text-slate-400">Wird geladen …</p>

  const save = (next: HomeProgram) => {
    setPrograms((list) => (list ?? []).map((p) => (p.id === next.id ? next : p)))
    putHomePrograms([next]).catch(reportError)
  }
  const add = () => {
    const p = createHomeProgram(createId('home'), team.id, today, clock())
    setPrograms((list) => [p, ...(list ?? [])])
    setOpenId(p.id)
    putHomePrograms([p]).catch(reportError)
  }
  const remove = (p: HomeProgram) => {
    if (!window.confirm(`„${p.title || 'Heimprogramm'}“ mit allen Einträgen löschen?`)) return
    setPrograms((list) => (list ?? []).filter((x) => x.id !== p.id))
    setOpenId(null)
    deleteHomeProgram(p.id).catch(reportError)
  }
  const open = programs.find((p) => p.id === openId) ?? null

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} onClick={add}>
          + Neues Heimprogramm
        </button>
        <button type="button" className={buttonClass} onClick={() => fileInput.current?.click()} title="Eine Heimprogramm-Datei (.heimprogramm.json) zu dieser Mannschaft holen">
          📂 Datei öffnen
        </button>
        {teams.length > 1 && (
          <button type="button" className={buttonClass} onClick={() => setTransferOpen(true)} title="Einträge einer anderen Mannschaft übernehmen, z. B. von „HP27“ auf „2027“">
            ⇆ Von Mannschaft übernehmen
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const chosen = e.target.files?.[0]
            e.target.value = ''
            if (!chosen) return
            chosen.text().then(
              (text) => {
                try {
                  setImporting(parseHomeProgramFile(text))
                } catch (err) {
                  window.alert(err instanceof HomeFileError ? err.message : 'Die Datei konnte nicht gelesen werden.')
                }
              },
              () => window.alert('Die Datei konnte nicht gelesen werden.'),
            )
          }}
        />
        <p className="text-xs text-slate-400">Übungen für zu Hause und wer sie gemacht hat – wird mit Google Drive abgeglichen, wenn verbunden (kommt auch in die Sicherung).</p>
      </div>
      {programs.length === 0 ? (
        <p className="text-sm text-slate-400">Noch kein Heimprogramm. Leg mit „+ Neues Heimprogramm“ los.</p>
      ) : (
        <ul className="flex flex-col gap-1" aria-label="Heimprogramme">
          {programs.map((p) => {
            const share = homeShareAll(p, team)
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-expanded={p.id === openId}
                  onClick={() => setOpenId(p.id === openId ? null : p.id)}
                  className={`flex w-full flex-wrap items-baseline gap-x-3 rounded-lg px-3 py-2 text-left ${p.id === openId ? 'bg-emerald-800 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}
                >
                  <span className="font-semibold">{p.title || 'Heimprogramm'}</span>
                  <span className="text-xs opacity-80">
                    {dateText(p.from)} – {dateText(p.to)}
                    {p.to < today ? ' · beendet' : p.from > today ? ' · geplant' : ' · läuft'}
                  </span>
                  <span className="ml-auto text-xs opacity-80">{share === null ? 'noch nichts eingetragen' : `${share} % gemacht`}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {transferOpen && (
        <HomeTransferDialog
          team={team}
          teams={teams}
          onClose={() => setTransferOpen(false)}
          onDone={(stored) => {
            setTransferOpen(false)
            setPrograms((list) => {
              const byId = new Map((list ?? []).map((p) => [p.id, p]))
              for (const p of stored) byId.set(p.id, p)
              return sortPrograms([...byId.values()], todayIso())
            })
            setOpenId(stored[0]?.id ?? null)
          }}
        />
      )}
      {importing && (
        <HomeImportDialog
          file={importing}
          team={team}
          entries={entries}
          onClose={() => setImporting(null)}
          onImported={(p, added) => {
            setImporting(null)
            setEntries((list) => [...added, ...list])
            setPrograms((list) => sortPrograms([p, ...(list ?? [])], todayIso()))
            setOpenId(p.id)
          }}
        />
      )}
      {open && <ProgramEditor key={open.id} program={open} team={team} teams={teams} entries={entries} today={today} onChange={save} onDelete={() => remove(open)} />}
    </div>
  )
}

/** Share of the whole team in a programme (percent, null without entries). */
function homeShareAll(p: HomeProgram, team: Team): number | null {
  const list = homeEntries([p])
  const ids = new Set(team.players.map((x) => x.id))
  const own = list.filter((e) => ids.has(e.playerId))
  const counted = own.filter((e) => e.status !== 'sick' && e.status !== 'own')
  if (counted.length === 0) return null
  const done = counted.filter((e) => e.status === 'done').length
  return Math.round((done / counted.length) * 100)
}

const SORT_COLUMNS: { key: HomeSortKey; label: string; title: string }[] = [
  { key: 'number', label: 'Nr.', title: 'Nummer' },
  { key: 'name', label: 'Name', title: 'Name' },
  { key: 'position', label: 'Position', title: 'Position' },
  { key: 'status', label: 'Status', title: 'Status (offen, ✓, ✗, K, R)' },
  { key: 'share', label: 'Quote', title: 'Quote über alle Einheiten' },
]

interface EditorProps {
  program: HomeProgram
  team: Team
  teams: Team[]
  entries: LibraryEntry[]
  today: string
  onChange: (p: HomeProgram) => void
  onDelete: () => void
}

function ProgramEditor({ program, team, teams, entries, today, onChange, onDelete }: EditorProps) {
  const periods = programPeriods(program)
  const [period, setPeriod] = useState(() => currentPeriod(program, today))
  const [messageOpen, setMessageOpen] = useState(false)
  const [resultsOpen, setResultsOpen] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)
  const [withList, setWithList] = useState(false)
  const [sort, setSort] = useState<{ key: HomeSortKey; dir: HomeSortDir }>({ key: 'number', dir: 'asc' })
  const shown = periods.includes(period) ? period : periods[0]
  const hasUnits = (program.units?.length ?? 0) > 0
  const shownUnit = unitOf(program, shown)
  const change = (values: Partial<HomeProgram>) => onChange({ ...program, ...values, updatedAt: clock() })
  const players = playersByNumber(team.players)
  const counts = homeCounts(program, shown, players)
  const allEntries = homeEntries([program])
  const shownScores = Object.entries(program.scores?.[shown] ?? {}).filter(([id]) => players.some((p) => p.id === id))
  const quickRated = shownScores.length
  const marked = shownScores.map(([, n]) => n).filter((n) => n !== NOT_PLAYED_HOME)
  const quickAverage = marked.length ? Math.round((marked.reduce((a, b) => a + b, 0) / marked.length) * 10) / 10 : null
  const drills = program.drillIds.map((id) => entries.find((e) => e.id === id)).filter((e): e is LibraryEntry => e !== undefined)
  const choosable = entries.filter((e) => !program.drillIds.includes(e.id)).sort((a, b) => a.drill.title.localeCompare(b.drill.title, 'de'))

  const sortedPlayers = sortHomeRows(
    players.map((p) => ({ player: p, status: program.results[shown]?.[p.id], pct: homeShare(allEntries, p.id).pct })),
    sort.key,
    sort.dir,
  )

  const setStatus = (playerId: string, status: HomeStatus) => {
    const current = program.results[shown]?.[playerId]
    onChange(withHomeStatus(program, shown, playerId, current === status ? null : status, clock()))
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-4" aria-label="Heimprogramm bearbeiten">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-slate-400">
          Titel
          <input className={`${inputClass} text-base font-semibold`} value={program.title} maxLength={200} onChange={(e) => change({ title: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Von
          <input type="date" className={inputClass} value={program.from} onChange={(e) => e.target.value && change({ from: e.target.value, to: program.to < e.target.value ? e.target.value : program.to })} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Bis
          <input type="date" className={inputClass} value={program.to} min={program.from} onChange={(e) => e.target.value && change({ to: e.target.value < program.from ? program.from : e.target.value })} />
        </label>
        <button type="button" className={dangerButtonClass} onClick={onDelete}>
          Löschen
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} onClick={() => setMessageOpen(true)} title="Fertiger Text für die Gruppe – kopieren, teilen oder in WhatsApp öffnen">
          💬 Nachricht
        </button>
        <PdfButtons
          label="📄 PDF für Spieler"
          title="Blatt für die Spieler: Beschreibung, Übungen mit Bild und Abhak-Tabelle – ohne Spielernamen"
          shareTitle={program.title.trim() || 'Heimprogramm'}
          make={() => homeProgramPdf(program, drills, team.name)}
        />
        <PrintCropCheck />
        <PrintScenesCheck />
        <button
          type="button"
          className={buttonClass}
          title={withList ? 'Heimprogramm mit Übungen und Teilnehmerliste (mit Namen) als Datei – für Co-Trainer oder ein anderes Gerät' : 'Heimprogramm mit Übungen als Datei – ohne Namen, z. B. für eine andere Mannschaft'}
          onClick={() => {
            const name = `${fileNameFromTitle(program.title.trim() || 'Heimprogramm')}${HOME_FILE_EXTENSION}`
            const file = new File([homeProgramToFile(program, entries, team, withList)], name, { type: 'application/json' })
            shareOrDownload(file, program.title.trim() || 'Heimprogramm').catch((err) => {
              console.error(err)
              window.alert('Die Datei konnte nicht erstellt werden.')
            })
          }}
        >
          💾 Als Datei
        </button>
        <label className="flex items-center gap-1.5 text-sm text-slate-300" title="Die Einträge ✓/✗ mit Nummer und Name der Spieler mitgeben">
          <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={withList} onChange={(e) => setWithList(e.target.checked)} />
          mit Teilnehmerliste
        </label>
        <span className="flex-1" />
        <button
          type="button"
          className={buttonClass}
          title="Wer hat was gemacht – mit Namen, nur für das Trainerteam"
          onClick={() => {
            participantPdf(program, participantTable(program, team), team.name)
              .then(({ blob, fileName }) => downloadBlob(blob, fileName))
              .catch((err) => {
                console.error(err)
                window.alert('Das PDF konnte nicht erstellt werden.')
              })
          }}
        >
          Teilnehmerliste PDF
        </button>
        <button
          type="button"
          className={buttonClass}
          title="Wer hat was gemacht – Tabelle für Excel, mit Namen, nur für das Trainerteam"
          onClick={() =>
            downloadBlob(
              new Blob([participantCsv(participantTable(program, team))], { type: 'text/csv;charset=utf-8' }),
              `${fileNameFromTitle(`Teilnehmerliste ${program.title.trim() || 'Heimprogramm'}`)}.csv`,
            )
          }
        >
          CSV (Excel)
        </button>
      </div>
      {quickOpen && (
        <QuickMarkSheet
          title="Schnell bewerten"
          subtitle={`${program.title || 'Heimprogramm'} · ${periodLabel(shown, program)} · ${quickRated} von ${players.length} · Ø ${markText(quickAverage)}`}
          players={players}
          scoreOf={(id) => program.scores?.[shown]?.[id]}
          onScore={(id, n) => onChange(withHomeScore(program, shown, id, n, clock()))}
          onClose={() => setQuickOpen(false)}
          zeroName="nicht gemacht"
          hints={Object.fromEntries(players.flatMap((p) => {
            const st = HOME_STATUSES.find((s) => s.key === program.results[shown]?.[p.id])
            return st ? [[p.id, `${st.short} ${st.name}`]] : []
          }))}
          legend="5 sehr gut · 4 gut · 3 Durchschnitt · 2 schwach · 1 Totalversager · 0 nicht gemacht (zählt in keinem Schnitt). Nochmal tippen nimmt die Note weg. Alles wird sofort gespeichert."
        />
      )}
      {resultsOpen && (
        <HomeResultsDialog
          program={program}
          team={team}
          shown={shown}
          onClose={() => setResultsOpen(false)}
          onApply={(next) => {
            onChange(next)
            setResultsOpen(false)
          }}
        />
      )}
      {messageOpen && (
        <MessageDialog
          title="Heimprogramm an die Gruppe"
          initial={homeProgramMessage(
            program,
            drills.map((e) => e.drill.title),
            team.name,
          )}
          onClose={() => setMessageOpen(false)}
        />
      )}
      <label className="flex flex-col gap-1 text-xs text-slate-400">
        Beschreibung (was, wie oft, worauf achten)
        <textarea
          className={`${inputClass} min-h-24 text-sm`}
          maxLength={MAX_PROGRAM_TEXT}
          placeholder="z. B. 3× pro Woche: 50 Ballkontakte links/rechts, 3 × 30 s Seilspringen, Dehnen"
          value={program.description}
          onChange={(e) => change({ description: e.target.value })}
        />
      </label>

      <div className="flex flex-col gap-1">
        <p className="text-xs text-slate-400">Übungen aus der Bibliothek (optional)</p>
        <div className="flex flex-wrap items-center gap-1">
          {drills.map((e) => (
            <span key={e.id} className="flex items-center gap-1 rounded-full bg-slate-800 py-1 pr-1 pl-3 text-sm text-slate-200">
              {e.drill.title || 'Ohne Titel'}
              <button
                type="button"
                aria-label={`${e.drill.title} entfernen`}
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-700 hover:text-white"
                onClick={() => change({ drillIds: program.drillIds.filter((id) => id !== e.id) })}
              >
                ✕
              </button>
            </span>
          ))}
          {choosable.length > 0 && (
            <select
              className={`${inputClass} max-w-64 text-sm`}
              value=""
              aria-label="Übung hinzufügen"
              onChange={(e) => e.target.value && change({ drillIds: [...program.drillIds, e.target.value] })}
            >
              <option value="">+ Übung hinzufügen …</option>
              {choosable.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.drill.title || 'Ohne Titel'}
                </option>
              ))}
            </select>
          )}
          {entries.length === 0 && <span className="text-xs text-slate-500">Die Bibliothek ist leer.</span>}
        </div>
      </div>

      <div className="border-t border-slate-700 pt-3">
        <HomeUnitsEditor
          program={program}
          team={team}
          teams={teams}
          onChange={(next) => {
            onChange(next)
            setPeriod(currentPeriod(next, today))
          }}
        />
      </div>

      <div className="flex flex-col gap-2 border-t border-slate-700 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-white">Teilnehmer</h3>
          {!hasUnits && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              className="h-4 w-4 accent-emerald-500"
              checked={program.weekly}
              onChange={(e) => {
                const kept = Object.keys(program.results).length
                if (kept > 0 && !window.confirm('Beim Umstellen gehen die bisherigen Einträge verloren, die nicht mehr passen. Weiter?')) return
                const next = withWeekly(program, e.target.checked, clock())
                onChange(next)
                setPeriod(currentPeriod(next, today))
              }}
            />
            Woche für Woche eintragen
          </label>
          )}
        </div>
        {(program.weekly || hasUnits) && (
          <div role="group" aria-label={hasUnits ? 'Einheit' : 'Woche'} className="flex flex-wrap gap-1">
            {periods.map((w) => {
              const c = homeCounts(program, w, players)
              const filled = players.length - c.open
              return (
                <button
                  key={w}
                  type="button"
                  aria-pressed={w === shown}
                  onClick={() => setPeriod(w)}
                  className={`min-h-9 rounded-md px-3 text-sm ${w === shown ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                >
                  {periodLabel(w, program)}
                  {filled > 0 && <span className="ml-1 text-xs opacity-75">({filled})</span>}
                </button>
              )
            })}
          </div>
        )}
        {players.length === 0 ? (
          <p className="text-sm text-slate-400">Der Kader ist leer – Spieler unter „Kader“ eintragen.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
              <span>{periodLabel(shown, program)}:</span>
              {HOME_STATUSES.map((s) => (
                <span key={s.key} className="tabular-nums">
                  <span style={{ color: s.color }}>{s.short}</span> {counts[s.key]} {s.name}
                </span>
              ))}
              <span className="text-slate-500">· {counts.open} offen</span>
              <span className="flex-1" />
              <button type="button" className={buttonClass} onClick={() => setResultsOpen(true)} title="Meldungen aus der Gruppe oder eine Tabelle (CSV/PDF) einlesen">
                📥 Ergebnisse einlesen
              </button>
              <button type="button" className={buttonClass} onClick={() => setQuickOpen(true)} title="Großes Vollbild mit bunten Knöpfen 0–5 je Spieler">
                ⚡ Schnell bewerten
              </button>
              <button type="button" className={buttonClass} onClick={() => onChange(allDone(program, shown, team, clock()))} disabled={counts.open === 0}>
                Alle übrigen „gemacht“
              </button>
            </div>
            {shownUnit?.content && <p className="rounded-lg bg-slate-800/60 px-3 py-2 text-xs whitespace-pre-line text-slate-300">{shownUnit.content}</p>}
            <div role="group" aria-label="Spielertabelle sortieren" className="flex flex-wrap items-center gap-1 text-xs text-slate-400">
              <span>Sortieren:</span>
              {SORT_COLUMNS.map((c) => {
                const active = sort.key === c.key
                return (
                  <button
                    key={c.key}
                    type="button"
                    aria-pressed={active}
                    title={`Nach ${c.title} sortieren (nochmal tippen dreht die Reihenfolge um)`}
                    onClick={() => setSort({ key: c.key, dir: active && sort.dir === 'asc' ? 'desc' : 'asc' })}
                    className={`rounded-md border px-2 py-1 ${active ? 'border-emerald-500 text-emerald-300' : 'border-slate-600 hover:border-slate-400'}`}
                  >
                    {c.label}
                    {active && (sort.dir === 'asc' ? ' ▲' : ' ▼')}
                  </button>
                )
              })}
            </div>
            <ul className="flex flex-col divide-y divide-slate-800 rounded-lg border border-slate-700">
              {sortedPlayers.map(({ player: p }) => {
                const status = program.results[shown]?.[p.id]
                const score = program.scores?.[shown]?.[p.id]
                const share = homeShare(allEntries, p.id)
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-1.5">
                    <span className="min-w-40 flex-1 text-sm text-slate-200">{playerLabel(p) || 'Ohne Namen'}</span>
                    {(program.weekly || hasUnits) && (
                      <span className="text-xs text-slate-400 tabular-nums" title={hasUnits ? 'Über alle Einheiten dieses Heimprogramms' : 'Über alle Wochen dieses Heimprogramms'}>
                        {homeShareText(share)}
                        {share.avgScore !== null && ` · Ø ${markText(share.avgScore)}`}
                      </span>
                    )}
                    <span role="group" aria-label={`Heimprogramm ${playerLabel(p)}`} className="flex gap-1">
                      {HOME_STATUSES.map((s) => (
                        <button
                          key={s.key}
                          type="button"
                          aria-pressed={status === s.key}
                          title={s.name}
                          aria-label={s.name}
                          onClick={() => setStatus(p.id, s.key)}
                          className="flex h-9 min-w-11 items-center justify-center rounded-md border text-base font-bold"
                          style={
                            status === s.key
                              ? { backgroundColor: s.color, borderColor: s.color, color: 'white' }
                              : { borderColor: '#475569', color: s.color, backgroundColor: 'transparent' }
                          }
                        >
                          {s.short}
                        </button>
                      ))}
                    </span>
                    <RpeSelect
                      label={`Anstrengung ${playerLabel(p)}`}
                      placeholder="Anstr. –"
                      value={program.rpe?.[shown]?.[p.id]}
                      onChange={(v) => onChange(withHomeRpe(program, shown, p.id, v, clock()))}
                    />
                    <MarkSelect
                      value={score}
                      label={`Leistung ${playerLabel(p)} (0–5)`}
                      zero
                      zeroName="nicht gemacht"
                      onChange={(n) => onChange(withHomeScore(program, shown, p.id, n, clock()))}
                    />
                  </li>
                )
              })}
            </ul>
            <p className="text-xs text-slate-500">Antippen setzt, nochmal antippen nimmt es weg. K (krank/verletzt) und R (Reha/eigenes Programm, z. B. Torhüter) zählen gleich: abwesend, nicht gegen den Spieler. Die Note 0–5 bewertet die Leistung (5 sehr gut … 1 Totalversager, 0 nicht gemacht – zählt in keinem Schnitt), nicht die Anstrengung; die steht daneben (Anstr. 1 = sehr leicht bis 10 = maximal) und ist in der Anwesenheit dieselbe.</p>
          </>
        )}
      </div>
    </section>
  )
}
