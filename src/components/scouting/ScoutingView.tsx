import { useEffect, useRef, useState } from 'react'
import { createId } from '../../teams/match'
import { useIsPhone } from '../../hooks/useIsPhone'
import type { Position } from '../../teams/team'
import {
  ageOf,
  createReport,
  createScout,
  dateText,
  filterScouts,
  reportSummary,
  overallAverage,
  positionName,
  SCOUT_POSITIONS,
  SORTS,
  sortScouts,
  STATUSES,
  type ScoutFilter,
  type ScoutPlayer,
  type ScoutSort,
} from '../../scouting/scout'
import { useCloudRevision } from '../../cloud/cloudSync'
import { deleteScout, listScouts, putScouts } from '../../scouting/scoutDb'
import { buttonClass, inputClass } from '../ui'
import { ScoutEditor } from './ScoutEditor'
import { ReportForm } from './ScoutReports'
import { ScoutCompare } from './ScoutCompare'
import { ScoutPlan } from './ScoutPlan'
import { ScoutRanking } from './ScoutRanking'
import { followUpDue } from '../../scouting/scoutDeal'
import { ScoutWeights } from './ScoutWeights'
import { loadWeights, saveWeights, type ProfileKey, type Weights } from '../../scouting/scoutFit'
import { downloadScoutsCsv } from '../../scouting/scoutExport'
import { FocusFileError, parseScoutFile } from '../../scouting/scoutFile'
import { ScoutAppointments } from './ScoutAppointments'
import { ScoutImportDialog, ScoutShareDialog } from './ScoutFileDialogs'
import { ScoutTemplateDialog } from './ScoutTemplateDialog'

type Tab = 'players' | 'dates' | 'compare' | 'ranking' | 'plan'
const TABS: { key: Tab; name: string }[] = [
  { key: 'players', name: 'Spieler' },
  { key: 'dates', name: 'Termine' },
  { key: 'compare', name: 'Vergleich' },
  { key: 'ranking', name: 'Rangliste' },
  { key: 'plan', name: 'Kaderplanung' },
]
import { MarkBadge } from './ScoutParts'
import { ScoutStale } from './ScoutStale'

const SORT_KEY = 'trainingsplaner.scoutSort'

const todayText = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function ScoutCard({ p, today, active, onOpen }: { p: ScoutPlayer; today: string; active: boolean; onOpen: () => void }) {
  const status = STATUSES.find((s) => s.key === p.status)!
  const age = ageOf(p.born, today)
  const done = p.status === 'signed' || p.status === 'dropped'
  const seen = reportSummary(p)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active ? 'true' : undefined}
      className={`flex w-full flex-col gap-1 rounded-lg border px-3 py-2 text-left ${active ? 'border-emerald-500 bg-emerald-900/40' : 'border-slate-700 bg-slate-900 hover:bg-slate-800'} ${done ? 'opacity-60' : ''}`}
    >
      <span className="flex items-center gap-2">
        {p.photo && <img src={p.photo} alt="" className="h-8 w-6 shrink-0 rounded object-cover" />}
        <span className={`rounded px-1.5 text-xs font-bold ${p.priority === 'A' ? 'bg-amber-400 text-slate-900' : p.priority === 'B' ? 'bg-slate-600 text-white' : 'bg-slate-800 text-slate-300'}`} title={`Priorität ${p.priority}`}>
          {p.priority}
        </span>
        <span className="min-w-0 flex-1 truncate font-semibold text-slate-100">{p.name || 'Ohne Namen'}</span>
        <MarkBadge value={overallAverage(p)} title="Ø Einschätzung" />
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
        {p.positions.length > 0 && (
          <span className="font-semibold text-slate-200" title={p.positions.map(positionName).join(', ')}>
            {p.positions.join(' · ')}
          </span>
        )}
        {age !== null && <span>{age} J.</span>}
        {p.height && <span>{p.height} cm</span>}
        {(p.club || p.squad) && <span className="truncate">{[p.club, p.squad].filter(Boolean).join(' ')}</span>}
      </span>
      <span className="flex items-center gap-2 text-xs text-slate-400">
        <span>
          {status.icon} {status.name}
        </span>
        {(p.level > 0 || p.potential > 0) && (
          <span>
            Niveau {p.level || '–'} · Potenzial {p.potential || '–'}
          </span>
        )}
        {followUpDue(p.pipeline, today) && (
          <span className="text-amber-300" title={p.pipeline?.followUp?.note || 'Wiedervorlage fällig'}>
            ⏰ fällig
          </span>
        )}
        {seen.count > 0 && (
          <span title="Sichtungen">
            👁 {seen.count}× · {dateText(seen.last!).slice(0, 6)}
          </span>
        )}
      </span>
    </button>
  )
}

/** "🔭 Spieler im Fokus": players of other clubs for possible transfers, only on this device. */
export function ScoutingView() {
  const phone = useIsPhone()
  const cloudRevision = useCloudRevision()
  const [players, setPlayers] = useState<ScoutPlayer[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [filter, setFilter] = useState<ScoutFilter>({ text: '', status: 'open', position: '' })
  const [sort, setSort] = useState<ScoutSort>(() => (SORTS.some((s) => s.key === localStorage.getItem(SORT_KEY)) ? (localStorage.getItem(SORT_KEY) as ScoutSort) : 'priority'))
  const [today] = useState(todayText)
  const [quick, setQuick] = useState(false)
  const [quickFor, setQuickFor] = useState<string>('')
  const [quickName, setQuickName] = useState('')
  const [quickClub, setQuickClub] = useState('')
  const [quickKey, setQuickKey] = useState(0)
  const saveFailed = useRef(false)
  const [tab, setTab] = useState<Tab>('players')
  const [weights, setWeightsState] = useState<Partial<Record<ProfileKey, Weights>>>(loadWeights)
  const [weighting, setWeighting] = useState(false)
  const [sharing, setSharing] = useState<string[] | null>(null)
  const [incoming, setIncoming] = useState<ScoutPlayer[] | null>(null)
  const [templating, setTemplating] = useState(false)
  const [csvFile, setCsvFile] = useState<File | null>(null)
  const csvInput = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  async function openFile(file: File) {
    try {
      setIncoming(parseScoutFile(await file.text()))
    } catch (err) {
      if (!(err instanceof FocusFileError)) console.error(err)
      setError(err instanceof FocusFileError ? err.message : 'Die Datei konnte nicht gelesen werden.')
    }
  }
  function setWeights(all: Partial<Record<ProfileKey, Weights>>) {
    setWeightsState(all)
    saveWeights(all)
  }
  function openPlayer(id: string) {
    setOpenId(id)
    setTab('players')
  }

  useEffect(() => {
    let cancelled = false
    listScouts().then(
      (list) => {
        if (!cancelled) setPlayers(list)
      },
      (err) => {
        console.error(err)
        if (!cancelled) {
          setPlayers([])
          setError('Die Spieler im Fokus konnten nicht geladen werden.')
        }
      },
    )
    return () => {
      cancelled = true
    }
    // reload when the Google Drive sync brought players from another device
  }, [cloudRevision])

  function save(next: ScoutPlayer) {
    setPlayers((list) => [...(list ?? []).filter((p) => p.id !== next.id), next])
    putScouts([next]).then(
      () => {
        if (saveFailed.current) setError(null)
        saveFailed.current = false
      },
      (err) => {
        console.error(err)
        saveFailed.current = true
        setError('Speichern hat nicht geklappt – bitte noch einmal ändern oder die Seite neu laden.')
      },
    )
  }

  function add() {
    const p = createScout(createId('scout'), Date.now())
    save(p)
    setOpenId(p.id)
    setFilter((f) => ({ ...f, status: f.status === 'open' || f.status === 'all' || f.status === 'watch' ? f.status : 'open' }))
  }

  function remove(p: ScoutPlayer) {
    if (!window.confirm(`„${p.name || 'Ohne Namen'}“ aus „Spieler im Fokus“ löschen?`)) return
    setPlayers((list) => (list ?? []).filter((x) => x.id !== p.id))
    setOpenId(null)
    deleteScout(p.id).catch((err) => {
      console.error(err)
      setError('Löschen hat nicht geklappt.')
    })
  }

  const all = players ?? []
  const shown = sortScouts(filterScouts(all, filter), sort)
  const open = all.find((p) => p.id === openId) ?? null
  const counts = Object.fromEntries(STATUSES.map((s) => [s.key, all.filter((p) => p.status === s.key).length]))
  const openCount = all.filter((p) => p.status !== 'signed' && p.status !== 'dropped').length
  const upcomingCount = all.reduce((n, p) => n + (p.visits ?? []).filter((v) => v.date >= today).length, 0)

  const list = (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <input className={`${inputClass} min-w-0 basis-full`} type="search" aria-label="Suchen" placeholder="Name, Verein, Stärke …" value={filter.text} onChange={(e) => setFilter({ ...filter, text: e.target.value })} />
        <button type="button" className={`${buttonClass} flex-1 justify-center`} onClick={add}>
          + Spieler
        </button>
        <button
          type="button"
          className={`${buttonClass} flex-1 justify-center`}
          title="Schnell eine Sichtung festhalten – auch für einen neuen Spieler"
          onClick={() => {
            setQuick(true)
            setQuickFor(openId ?? '')
            setQuickName('')
            setQuickClub('')
            setQuickKey((k) => k + 1)
          }}
        >
          📝 Sichtung
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <select className={`${inputClass} min-w-0 flex-1`} aria-label="Status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value as ScoutFilter['status'] })}>
          <option value="open">Offen ({openCount})</option>
          <option value="all">Alle ({all.length})</option>
          {STATUSES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.icon} {s.name} ({counts[s.key]})
            </option>
          ))}
        </select>
        <select className={`${inputClass} min-w-0 flex-1`} aria-label="Position" value={filter.position} onChange={(e) => setFilter({ ...filter, position: e.target.value as Position | '' })}>
          <option value="">Alle Positionen</option>
          {SCOUT_POSITIONS.map((c) => (
            <option key={c} value={c}>
              {c} – {positionName(c)}
            </option>
          ))}
        </select>
        <select
          className={`${inputClass} min-w-0 flex-1`}
          aria-label="Sortieren"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as ScoutSort)
            localStorage.setItem(SORT_KEY, e.target.value)
          }}
        >
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              ↕ {s.name}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
      {players !== null && <ScoutStale players={all} today={today} onOpen={openPlayer} />}
      {players === null ? (
        <p className="text-sm text-slate-400">Wird geladen …</p>
      ) : all.length === 0 ? (
        <p className="rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-slate-400">
          Hier sammelst du interessante Spieler anderer Vereine – mit Steckbrief, Positionen, Einschätzung, Stärken, Schwächen und Charakter. Leg mit „+ Spieler“ los. Alles bleibt nur auf diesem Gerät.
        </p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-slate-400">Keine Spieler zu diesem Filter.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {shown.map((p) => (
            <li key={p.id}>
              <ScoutCard p={p} today={today} active={p.id === openId} onOpen={() => setOpenId(p.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )

  const quickPlayer = all.find((p) => p.id === quickFor) ?? null
  const quickSheet = quick && (
    <div role="dialog" aria-modal="true" aria-label="Sichtung festhalten" className="fixed inset-0 z-50 overflow-y-auto bg-slate-950 p-3 sm:p-6">
      <div className="mx-auto flex max-w-2xl flex-col gap-3">
        <h2 className="text-lg font-semibold text-white">📝 Sichtung festhalten</h2>
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Spieler
          <select className={inputClass} value={quickFor} onChange={(e) => setQuickFor(e.target.value)}>
            <option value="">+ Neuer Spieler …</option>
            {sortScouts(all.filter((p) => p.status !== 'dropped'), 'name').map((p) => (
              <option key={p.id} value={p.id}>
                {p.name || 'Ohne Namen'}
                {p.club ? ` (${p.club})` : ''}
              </option>
            ))}
          </select>
        </label>
        {!quickPlayer && (
          <div className="grid grid-cols-2 gap-2">
            <input className={inputClass} aria-label="Name des neuen Spielers" placeholder="Name oder Rückennummer" value={quickName} maxLength={80} onChange={(e) => setQuickName(e.target.value)} />
            <input className={inputClass} aria-label="Verein des neuen Spielers" placeholder="Verein" value={quickClub} maxLength={80} onChange={(e) => setQuickClub(e.target.value)} />
          </div>
        )}
        <ReportForm
          key={`${quickKey}-${quickPlayer?.id ?? 'new'}`}
          report={createReport(createId('rep'), today, quickPlayer?.positions[0] ?? null)}
          player={quickPlayer}
          saveLabel="✓ Sichtung speichern"
          onCancel={() => setQuick(false)}
          onSave={(r) => {
            const now = Date.now()
            const base = quickPlayer ?? { ...createScout(createId('scout'), now), name: quickName.trim() || 'Neuer Spieler', club: quickClub.trim(), ...(r.position ? { positions: [r.position] } : {}) }
            save({ ...base, reports: [...(base.reports ?? []), r], updatedAt: now })
            setQuick(false)
            setOpenId(base.id)
          }}
        />
      </div>
    </div>
  )

  const editor = open && <ScoutEditor key={open.id} player={open} today={today} weights={weights} onChange={save} onDelete={() => remove(open)} onShare={() => setSharing([open.id])} />

  const bar = (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-700 bg-slate-900 px-3 py-2">
      <div role="tablist" aria-label="Ansicht" className="flex gap-1">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`min-h-9 rounded-md px-3 text-sm font-semibold ${tab === t.key ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}>
            {t.name}
            {t.key === 'dates' && upcomingCount > 0 && <span className="ml-1 rounded-full bg-amber-500 px-1.5 text-xs text-slate-950">{upcomingCount}</span>}
          </button>
        ))}
      </div>
      <span className="flex-1" />
      {notice && (
        <span role="status" className="text-sm text-emerald-300">
          {notice}
        </span>
      )}
      <button type="button" className={buttonClass} disabled={all.length === 0} onClick={() => setSharing(open ? [open.id] : shown.map((p) => p.id))} title="Spieler als Datei (.fokus.json) an einen Trainerkollegen geben">
        📤 Teilen
      </button>
      <button type="button" className={buttonClass} onClick={() => fileInput.current?.click()} title="Eine Spieler-im-Fokus-Datei (.fokus.json) öffnen">
        📥 Öffnen
      </button>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void openFile(f)
        }}
      />
      <button type="button" className={buttonClass} onClick={() => csvInput.current?.click()} title="Eigene CSV-Datei (Excel, Komma/Semikolon/Tab) mit Spielern einlesen – mit Vorschau und Spaltenzuordnung">
        📥 CSV importieren
      </button>
      <input
        ref={csvInput}
        type="file"
        accept=".csv,.txt,text/csv"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) {
            setCsvFile(f)
            setTemplating(true)
          }
        }}
      />
      <button type="button" className={buttonClass} onClick={() => { setCsvFile(null); setTemplating(true) }} title="Vorlage (CSV/PDF) laden und ausgefüllt wieder hochladen">
        📋 Vorlage
      </button>
      <button type="button" className={buttonClass} onClick={() => setWeighting(true)} title="Gewichtung der Merkmale je Positionsprofil für die Eignung">
        ⚖ Gewichtung
      </button>
      <button type="button" className={buttonClass} disabled={shown.length === 0} onClick={() => downloadScoutsCsv(shown, today, weights)} title="Die gezeigten Spieler (Filter beachten) als Tabelle für Excel">
        CSV
      </button>
    </div>
  )
  const weightsDialog = (
    <>
      {weighting && <ScoutWeights own={weights} onChange={setWeights} onClose={() => setWeighting(false)} />}
      {templating && (
        <ScoutTemplateDialog
          players={all}
          today={today}
          initialFile={csvFile}
          onClose={() => { setTemplating(false); setCsvFile(null) }}
          onApply={(list, summary) => {
            for (const p of list) save(p)
            setTemplating(false)
            setCsvFile(null)
            setNotice(`Übernommen: ${summary}`)
          }}
        />
      )}
      {sharing && <ScoutShareDialog players={sortScouts(all, 'name')} initial={sharing} onClose={() => setSharing(null)} />}
      {incoming && (
        <ScoutImportDialog
          players={all}
          incoming={incoming}
          onClose={() => setIncoming(null)}
          onApply={(list, summary) => {
            for (const p of list) save(p)
            setIncoming(null)
            setNotice(`Übernommen: ${summary}`)
            if (list.length === 1) openPlayer(list[0].id)
          }}
        />
      )}
    </>
  )
  const wide =
    tab === 'dates' ? (
      <ScoutAppointments players={all} today={today} onChange={save} onOpen={openPlayer} />
    ) : tab === 'compare' ? (
      <ScoutCompare players={all.filter((p) => p.status !== 'dropped')} today={today} weights={weights} initial={openId ? [openId] : []} onOpen={openPlayer} />
    ) : tab === 'ranking' ? (
      <ScoutRanking players={all} today={today} onOpen={openPlayer} />
    ) : tab === 'plan' ? (
      <ScoutPlan players={all} weights={weights} onOpen={openPlayer} />
    ) : null

  if (wide)
    return (
      <div className="flex h-full flex-col overflow-hidden">
        {bar}
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">{wide}</div>
        {weightsDialog}
      </div>
    )

  if (phone)
    return (
      <div className="flex h-full flex-col overflow-hidden">
        {bar}
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {open ? (
          <div className="flex flex-col gap-2">
            <button type="button" className={`${buttonClass} self-start`} onClick={() => setOpenId(null)}>
              ‹ Alle Spieler
            </button>
            {editor}
          </div>
        ) : (
          list
        )}
        {quickSheet}
      </div>
        {weightsDialog}
      </div>
    )

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {bar}
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-r border-slate-700 bg-slate-950 p-3">{list}</aside>
      <section className="min-w-0 flex-1 overflow-y-auto p-4">
        {editor || <p className="text-sm text-slate-400">{all.length ? 'Wähle links einen Spieler.' : ''}</p>}
      </section>
      {quickSheet}
    </div>
      {weightsDialog}
    </div>
  )
}
