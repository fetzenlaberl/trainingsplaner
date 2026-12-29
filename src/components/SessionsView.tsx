import { useJump } from '../search/useJump'
import { MAX_PLACE } from '../sessions/session'
import { fileNameFromTitle } from '../model/serialize'
import { useSaveState, type SaveState } from '../hooks/useSaveState'
import { useCloudRevision } from '../cloud/cloudSync'
import { AutoTextarea } from './AutoTextarea'
import { UnitTextImportDialog } from './UnitTextImportDialog'
import { SaveButton } from './SaveButton'
import { useEffect, useState } from 'react'
import type { LibraryEntry } from '../library/library'
import { isEditorDirty, openEntryInEditor } from '../library/libraryActions'
import { listEntries } from '../library/libraryDb'
import {
  BLOCK_PHASES,
  clampMinutes,
  copySessionTo,
  copyWeek,
  repeatDates,
  sessionFromTemplate,
  templateFromSession,
  phaseInfo,
  phaseMinutes,
  createSession,
  boardBlock,
  drillBlock,
  duplicateSession,
  formatDate,
  freeBlock,
  moveBlock,
  scheduleRows,
  sortSessions,
  sessionListGroups,
  totalMinutes,
  type BlockPhase,
  type SessionBlock,
  type TrainingSession,
} from '../sessions/session'
import { materialLine, sessionNeeds } from '../sessions/material'
import { todayIso } from '../store/drillHelpers'
import { deleteSession, listSessions, putSession, putSessions } from '../sessions/sessionDb'
import { DeleteSessionsDialog } from './DeleteSessionsDialog'
import { useViewStore } from '../store/viewStore'
import { kindInfo, SESSION_KINDS, type SessionKind } from '../sessions/week'
import { DrillPicker } from './DrillPicker'
import { SeriesAddDialog } from './SeriesAddDialog'
import { BoardPagePicker } from './board/BoardPagePicker'
import { listNotebooks } from '../board/boardDb'
import { useBoardStore } from '../board/boardStore'
import { boardPageTitle, findBoardPage, type Notebook } from '../board/board'
import { WeekView } from './WeekView'
import { SeasonView } from './SeasonView'
import { ContentPanel } from './ContentPanel'
import { AttendancePanel } from './AttendancePanel'
import { TodayAttendanceCard } from './TodayAttendanceCard'
import { deleteAttendance } from '../teams/attendanceDb'
import { SessionPdfMenu } from './SessionPdfMenu'
import { LiveTraining } from './LiveTraining'
import { PresentationMode } from './PresentationMode'
import { SessionShareDialog } from '../share/SessionShareDialog'
import { onlineConfig } from '../share/onlineShare'
import { slidesFromSession } from '../presentation/slides'
import { hasLiveRun } from '../sessions/liveRunStorage'
import { MessageDialog } from './MessageDialog'
import { sessionMessage } from '../export/messages'
import { CalendarButton } from './CalendarButton'
import { sessionEvent } from '../export/calendar'
import { buttonClass, dangerButtonClass, inputClass } from './ui'

const MINUTE_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90]

const LOAD_ERROR =
  'Die Einheiten konnten nicht geladen werden. Möglicherweise erlaubt dieser Browser (z. B. im privaten Modus) keine dauerhafte Speicherung.'

function today(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/** Current time for new records (outside the components, so it is clearly not part of rendering). */
function nowMs(): number {
  return Date.now()
}

function reportSaveError(err: unknown) {
  console.error(err)
  window.alert('Die Einheit konnte nicht gespeichert werden.')
}

const changed = (session: TrainingSession, change: Partial<TrainingSession>): TrainingSession => ({
  ...session,
  ...change,
  updatedAt: Date.now(),
})

interface SessionsViewProps {
  /** List with editor or week overview when the screen opens */
  initialMode?: 'list' | 'week'
  /** Hides the Liste/Woche switch (the phone layout has its own tabs; it also has no drawing board) */
  hideModeTabs?: boolean
}

/** List of training sessions and the editor for the selected one. Changes are saved automatically. */
/** List headings: from today on, past, without a date (empty groups left out). */
function listSections(sessions: TrainingSession[]): { title: string; items: TrainingSession[] }[] {
  const g = sessionListGroups(sessions, todayIso())
  return [
    { title: 'Ab heute', items: g.upcoming },
    { title: 'Vergangen', items: g.past },
    { title: 'Ohne Datum', items: g.undated },
  ].filter((section) => section.items.length > 0)
}

/** The session opened first: the next one from today on, otherwise the latest. */
function firstInList(sessions: TrainingSession[]): string | null {
  const g = sessionListGroups(sessions, todayIso())
  return (g.upcoming[0] ?? g.past[0] ?? g.undated[0])?.id ?? null
}

export function SessionsView({ initialMode = 'list', hideModeTabs = false }: SessionsViewProps = {}) {
  const [sessions, setSessions] = useState<TrainingSession[] | null>(null)
  const [entries, setEntries] = useState<LibraryEntry[]>([])
  const [notebooks, setNotebooks] = useState<Notebook[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  /** Session whose attendance list was opened from the "Heute" card (opens and scrolls to it) */
  const [attendanceFor, setAttendanceFor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'list' | 'week' | 'season' | 'content'>(initialMode)
  useJump(['session'], sessions !== null, (t) => {
    setMode('list')
    setSelectedId(t.id)
  })
  /** Week the week view opens at (chosen in the season overview) */
  const [weekStart, setWeekStart] = useState<string | undefined>(undefined)
  const cloudRevision = useCloudRevision()

  useEffect(() => {
    let cancelled = false
    Promise.all([listSessions(), listEntries(), listNotebooks().catch(() => [])]).then(
      ([loadedSessions, loadedEntries, loadedNotebooks]) => {
        if (cancelled) return
        setSessions(loadedSessions)
        setEntries(loadedEntries)
        setNotebooks(loadedNotebooks)
        // Keeps the open session when the lists come again after a Google Drive sync.
        setSelectedId((current) =>
          current && loadedSessions.some((s) => s.id === current) ? current : firstInList(loadedSessions.filter((s) => !s.template)),
        )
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

  const selected = sessions?.find((s) => s.id === selectedId) ?? null
  // Templates are kept apart: not in the list, the week or the season overview.
  const regular = sessions?.filter((s) => !s.template) ?? null
  const templates = (sessions ?? []).filter((s) => s.template).sort((a, b) => a.title.localeCompare(b.title, 'de'))
  // Every change is written at once; the save button shows the outcome.
  const { stateOf, track } = useSaveState()
  const [deletingMany, setDeletingMany] = useState(false)
  /** Sessions removed with "Einheiten löschen" in the list, for taking it back */
  const [lastDeleted, setLastDeleted] = useState<TrainingSession[]>([])

  /** Stores a changed or new session and keeps the list sorted. */
  function save(session: TrainingSession) {
    setSessions((list) => sortSessions([...(list ?? []).filter((s) => s.id !== session.id), session]))
    track(session.id, putSession(session), reportSaveError)
  }

  function update(change: Partial<TrainingSession>) {
    if (selected) save(changed(selected, change))
  }

  function handleNew(date = today()) {
    const session = createSession(Date.now(), date)
    save(session)
    setSelectedId(session.id)
    setMode('list')
  }

  /** Stores new or changed sessions (a session with the same id is replaced). */
  function handleImport(imported: TrainingSession[]) {
    const ids = new Set(imported.map((s) => s.id))
    setSessions((list) => sortSessions([...(list ?? []).filter((s) => !ids.has(s.id)), ...imported]))
    putSessions(imported).catch(reportSaveError)
  }

  /** New session from a template on a date; opens it. */
  function handleFromTemplate(template: TrainingSession, date = today()) {
    const session = sessionFromTemplate(template, date, nowMs())
    save(session)
    setSelectedId(session.id)
    setMode('list')
  }

  function handleSaveTemplate() {
    if (!selected) return
    const name = window.prompt('Name der Vorlage:', selected.title)
    if (name === null || name.trim() === '') return
    const template = templateFromSession(selected, name.trim().slice(0, 120), nowMs())
    save(template)
    window.alert(`Vorlage „${template.title}“ gespeichert. Du findest sie links unter „Vorlagen“.`)
  }

  /** Copies of the selected session on the given dates (a series). */
  function handleRepeat(dates: string[]) {
    if (!selected || dates.length === 0) return
    const now = nowMs()
    handleImport(dates.map((d) => copySessionTo(selected, d, now)))
  }

  function handleCopyWeek(from: string, to: string) {
    const copies = copyWeek(regular ?? [], from, to, nowMs())
    if (copies.length === 0) return 0
    handleImport(copies)
    return copies.length
  }

  function handleDeleteMany(ids: string[]) {
    const remove = new Set(ids)
    setSessions((list) => (list ?? []).filter((s) => !remove.has(s.id)))
    if (selectedId && remove.has(selectedId)) setSelectedId(null)
    Promise.all(ids.map(deleteSession)).catch(reportSaveError)
  }

  /** "Einheiten löschen" in the list: remembers the deleted sessions for taking it back. */
  function handleDeleteChosen(ids: string[]) {
    const remove = new Set(ids)
    setLastDeleted((sessions ?? []).filter((s) => remove.has(s.id)))
    handleDeleteMany(ids)
    setDeletingMany(false)
  }

  function handleDuplicate() {
    if (!selected) return
    const copy = duplicateSession(selected, nowMs())
    save(copy)
    setSelectedId(copy.id)
  }

  function handleDelete() {
    if (!selected || !window.confirm(`„${selected.title}“ wirklich löschen?`)) return
    const remaining = (sessions ?? []).filter((s) => s.id !== selected.id)
    setSessions(remaining)
    setSelectedId(remaining[0]?.id ?? null)
    deleteSession(selected.id).catch(reportSaveError)
    deleteAttendance(selected.id).catch((err) => console.error(err))
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        role="tablist"
        aria-label="Ansicht"
        // The phone has its own week tab; its sessions tab switches between the list and the contents.
        hidden={hideModeTabs && initialMode === 'week'}
        className="flex gap-1 border-b border-slate-700 bg-slate-900 px-3 py-2">
        {(hideModeTabs
          ? ([
              ['list', 'Liste'],
              ['content', 'Inhalte'],
            ] as const)
          : ([
              ['list', 'Liste'],
              ['week', 'Woche'],
              ['season', 'Saison'],
              ['content', 'Inhalte'],
            ] as const)
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            onClick={() => setMode(key)}
            className={`min-h-9 rounded-md px-4 text-sm font-semibold ${
              mode === key ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === 'content' ? (
        <div className="min-h-0 flex-1">
          <ContentPanel sessions={sessions ?? []} entries={entries} onSave={save} />
        </div>
      ) : mode === 'season' ? (
        <div className="min-h-0 flex-1">
          <SeasonView
            sessions={regular ?? []}
            onOpenWeek={(monday) => {
              setWeekStart(monday)
              setMode('week')
            }}
          />
        </div>
      ) : mode === 'week' ? (
        <div className="min-h-0 flex-1">
          <WeekView
            key={weekStart}
            startDate={weekStart}
            sessions={regular ?? []}
            onCopyWeek={hideModeTabs ? undefined : handleCopyWeek}
            onOpen={(id) => {
              setSelectedId(id)
              setMode('list')
            }}
            onCreate={(date) => handleNew(date)}
            // The phone layout has no plan import.
            onImport={hideModeTabs ? undefined : handleImport}
            onDeleteMany={hideModeTabs ? undefined : handleDeleteMany}
          />
        </div>
      ) : (
        <>
        <TodayAttendanceCard
          sessions={regular ?? []}
          onOpen={(id) => {
            setSelectedId(id)
            setAttendanceFor(id)
          }}
        />
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
          <aside className="flex max-h-56 shrink-0 flex-col border-b border-slate-700 bg-slate-900 md:max-h-none md:w-72 md:border-r md:border-b-0">
            <div className="flex flex-col gap-2 p-3">
              <button type="button" className={`${buttonClass} w-full justify-center`} onClick={() => handleNew()}>
                + Neue Einheit
              </button>
              {templates.length > 0 && (
                <select
                  className={inputClass}
                  aria-label="Neue Einheit aus Vorlage"
                  value=""
                  onChange={(e) => {
                    const t = templates.find((x) => x.id === e.target.value)
                    if (t) handleFromTemplate(t)
                  }}
                >
                  <option value="">+ Aus Vorlage (heute) …</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title || 'Ohne Titel'}
                    </option>
                  ))}
                </select>
              )}
              {(regular?.length ?? 0) > 0 && (
                <button
                  type="button"
                  className={`${buttonClass} w-full justify-center`}
                  onClick={() => setDeletingMany(true)}
                  title="Mehrere Einheiten auf einmal löschen (Zeitraum, Art, Mannschaft)"
                >
                  🗑 Einheiten löschen …
                </button>
              )}
              {lastDeleted.length > 0 && (
                <button
                  type="button"
                  className={`${buttonClass} w-full justify-center`}
                  onClick={() => {
                    handleImport(lastDeleted)
                    setLastDeleted([])
                  }}
                >
                  ↶ Löschen rückgängig ({lastDeleted.length})
                </button>
              )}
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
              {error && <li className="p-2 text-sm text-red-300">{error}</li>}
              {!error && sessions === null && <li className="p-2 text-sm text-slate-400">Wird geladen …</li>}
              {regular?.length === 0 && (
                <li className="p-2 text-sm text-slate-400">Noch keine Einheiten. Leg mit „+ Neue Einheit“ los.</li>
              )}
              {regular && listSections(regular).flatMap(({ title, items }) => [
                <li key={`h-${title}`} className="mt-2 px-1 pb-1 text-xs font-semibold tracking-wide text-slate-400 uppercase first:mt-0">
                  {title}
                </li>,
                ...items.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-current={s.id === selectedId ? 'true' : undefined}
                    onClick={() => setSelectedId(s.id)}
                    className={`flex w-full flex-col rounded-lg px-3 py-2 text-left ${
                      s.id === selectedId ? 'bg-emerald-700 text-white' : 'text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-medium break-words">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: kindInfo(s.kind).color }} />
                      {s.title || 'Ohne Titel'}
                    </span>
                    <span className="text-xs opacity-75">
                      {[formatDate(s.date), `${totalMinutes(s)} min`, `${s.blocks.length} Blöcke`]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </button>
                </li>
                )),
              ])}
              {templates.length > 0 && (
                <li className="mt-3 border-t border-slate-700 px-1 pt-2 text-xs font-semibold tracking-wide text-slate-400 uppercase">Vorlagen</li>
              )}
              {templates.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    aria-current={t.id === selectedId ? 'true' : undefined}
                    onClick={() => setSelectedId(t.id)}
                    className={`flex w-full flex-col rounded-lg px-3 py-2 text-left ${t.id === selectedId ? 'bg-emerald-700 text-white' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span className="font-medium break-words">☆ {t.title || 'Ohne Titel'}</span>
                    <span className="text-xs opacity-75">
                      {totalMinutes(t)} min · {t.blocks.length} Blöcke
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <section className="min-h-0 flex-1 overflow-y-auto p-4">
            {selected ? (
              <SessionEditor
                key={selected.id}
                session={selected}
                focusAttendance={attendanceFor === selected.id}
                allSessions={sessions ?? []}
                entries={entries}
                notebooks={notebooks}
                canOpenBoard={!hideModeTabs}
                onChange={update}
                saveState={stateOf(selected.id)}
                onSave={() => update({})}
                onDuplicate={handleDuplicate}
                onDelete={handleDelete}
                onSaveTemplate={handleSaveTemplate}
                onUseTemplate={() => handleFromTemplate(selected)}
                onRepeat={handleRepeat}
              />
            ) : (
              sessions && <p className="hidden text-sm text-slate-400 md:block">Wähle links eine Einheit oder leg eine neue an.</p>
            )}
          </section>
        </div>
        {deletingMany && (
          <DeleteSessionsDialog
            sessions={regular ?? []}
            from={today()}
            to=""
            onDelete={handleDeleteChosen}
            onClose={() => setDeletingMany(false)}
          />
        )}
        </>
      )}
    </div>
  )
}

interface SessionEditorProps {
  session: TrainingSession
  entries: LibraryEntry[]
  notebooks: Notebook[]
  /** The drawing board exists only on tablet/PC */
  canOpenBoard: boolean
  onChange: (change: Partial<TrainingSession>) => void
  saveState: SaveState
  onSave: () => void
  onDuplicate: () => void
  onDelete: () => void
  /** Saves a copy of the session as a template */
  onSaveTemplate: () => void
  /** Template only: a new session from it (today) */
  onUseTemplate: () => void
  /** Copies of the session on these dates */
  onRepeat: (dates: string[]) => void
  /** Opens the attendance list and scrolls to it */
  focusAttendance?: boolean
  /** All sessions, for the next step of a drill series */
  allSessions: TrainingSession[]
}

function SessionEditor({ session, entries, notebooks, canOpenBoard, onChange, saveState, onSave, onDuplicate, onDelete, onSaveTemplate, onUseTemplate, onRepeat, focusAttendance = false, allSessions }: SessionEditorProps) {
  const [repeating, setRepeating] = useState(false)
  const [textImport, setTextImport] = useState(false)
  const isTemplate = session.template === true
  const [messageOpen, setMessageOpen] = useState(false)
  const [liveOpen, setLiveOpen] = useState(false)
  const [presenting, setPresenting] = useState(false)
  const [sharing, setSharing] = useState(false)
  /** Measured length from "Training live", put into the attendance list (remounted with it) */
  const [livePreset, setLivePreset] = useState<number | undefined>()
  const [attendanceKey, setAttendanceKey] = useState(0)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [seriesOpen, setSeriesOpen] = useState(false)
  const [boardPickerOpen, setBoardPickerOpen] = useState(false)
  const setView = useViewStore((s) => s.setView)
  const byId = new Map(entries.map((e) => [e.id, e]))
  const rows = scheduleRows(session)
  const phases = phaseMinutes(session)
  const needs = sessionNeeds(session.blocks.flatMap((b) => (b.drillId && byId.get(b.drillId) ? [byId.get(b.drillId)!.drill] : [])))
  const material = materialLine(needs)

  const setBlocks = (blocks: SessionBlock[]) => onChange({ blocks })
  const updateBlock = (id: string, change: Partial<SessionBlock>) =>
    setBlocks(session.blocks.map((b) => (b.id === id ? { ...b, ...change } : b)))

  function openBoardPage(notebook: Notebook, index: number) {
    useBoardStore.getState().open(notebook)
    useBoardStore.getState().setPageIndex(index)
    setView('board')
  }

  function openInEditor(entry: LibraryEntry) {
    if (isEditorDirty()) {
      const ok = window.confirm(
        'Die Übung im Editor hat Änderungen, die nicht in der Bibliothek gespeichert sind. Trotzdem öffnen?',
      )
      if (!ok) return
    }
    openEntryInEditor(entry)
    setView('editor')
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      {/* Stays in view while scrolling, except on the phone (too little room). */}
      <div className="flex flex-wrap items-center gap-1.5 sm:sticky sm:-top-4 sm:z-10 sm:bg-slate-900 sm:py-2">
        <input
          className={`${inputClass} min-w-0 flex-1 basis-full text-lg font-semibold lg:basis-auto`}
          aria-label="Titel der Einheit"
          value={session.title}
          onChange={(e) => onChange({ title: e.target.value })}
        />
        <SaveButton dirty={saveState === 'failed'} saving={saveState === 'saving'} onSave={onSave} savedTitle="Einheit gespeichert" />
        <SessionPdfMenu session={session} />
        {onlineConfig() && (
          <button
            type="button"
            className={buttonClass}
            disabled={session.blocks.length === 0}
            title={session.blocks.length ? 'Die ganze Einheit mit allen Übungen als Link verschicken' : 'Zuerst Blöcke anlegen'}
            onClick={() => setSharing(true)}
          >
            🔗 Link
          </button>
        )}
        {sharing && <SessionShareDialog session={session} entries={entries} onClose={() => setSharing(false)} />}
        {!isTemplate && (
          <>
            <CalendarButton events={() => [sessionEvent(session)]} fileName={`${fileNameFromTitle(session.title)}.ics`} label="📅 Kalender" />
            <button type="button" className={buttonClass} onClick={() => setMessageOpen(true)} title="Fertige Nachricht für die Mannschafts-Gruppe (WhatsApp …)">
              💬 Nachricht
            </button>
          </>
        )}
        {messageOpen && <MessageDialog title="Nachricht an die Gruppe" initial={sessionMessage(session)} onClose={() => setMessageOpen(false)} />}
        {!isTemplate && (
          <button
            type="button"
            className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`}
            disabled={session.blocks.length === 0}
            title={session.blocks.length ? 'Vollbild für den Platz: Block für Block mit Uhr und Signal' : 'Zuerst Blöcke anlegen'}
            onClick={() => setLiveOpen(true)}
          >
            {hasLiveRun(session) ? '▶ Training fortsetzen' : '▶ Training starten'}
          </button>
        )}
        {!isTemplate && (
          <button
            type="button"
            className={buttonClass}
            disabled={session.blocks.length === 0}
            title="Auf Beamer, Fernseher oder Tablet zeigen: Block für Block groß als Bild oder Animation"
            onClick={() => setPresenting(true)}
          >
            📺 Präsentieren
          </button>
        )}
        {presenting && <PresentationMode slides={slidesFromSession(session, entries, notebooks)} onClose={() => setPresenting(false)} />}
        {liveOpen && (
          <LiveTraining
            session={session}
            entries={entries}
            canRecord={session.kind !== 'match'}
            onClose={(result) => {
              setLiveOpen(false)
              if (result?.toAttendance) {
                setLivePreset(result.minutes)
                setAttendanceKey((k) => k + 1)
              }
            }}
          />
        )}
        {isTemplate ? (
          <button type="button" className={buttonClass} onClick={onUseTemplate} title="Eine neue Einheit (heute) aus dieser Vorlage anlegen">
            Einheit daraus anlegen
          </button>
        ) : (
          <>
            <button type="button" className={buttonClass} onClick={onDuplicate}>
              Duplizieren
            </button>
            <button type="button" className={buttonClass} disabled={!session.date} onClick={() => setRepeating(true)} title={session.date ? 'Die Einheit regelmäßig wiederholen, z. B. jeden Dienstag' : 'Zuerst ein Datum eintragen'}>
              Wiederholen …
            </button>
            <button type="button" className={buttonClass} onClick={onSaveTemplate} title="Eine Kopie dieser Einheit als Vorlage speichern">
              ☆ Als Vorlage
            </button>
          </>
        )}
        <button type="button" className={dangerButtonClass} onClick={onDelete}>
          Löschen
        </button>
      </div>

      {isTemplate && (
        <p className="rounded-lg border border-amber-700/60 bg-amber-900/20 px-3 py-2 text-sm text-amber-200">
          ☆ Vorlage – erscheint nicht im Wochenplan. Mit „Einheit daraus anlegen“ entsteht eine neue Einheit; Änderungen hier ändern nur die Vorlage.
        </p>
      )}
      {repeating && <RepeatDialog session={session} onClose={() => setRepeating(false)} onRepeat={(dates) => { onRepeat(dates); setRepeating(false) }} />}
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <label className="flex flex-col gap-1 text-sm text-slate-400">
          Art
          <select
            className={inputClass}
            value={session.kind}
            onChange={(e) => onChange({ kind: e.target.value as SessionKind })}
          >
            {SESSION_KINDS.map((k) => (
              <option key={k.key} value={k.key}>
                {k.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-400">
          Datum
          <input
            type="date"
            className={inputClass}
            value={session.date}
            onChange={(e) => onChange({ date: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-400">
          Beginn
          <input
            type="time"
            className={inputClass}
            value={session.startTime}
            onChange={(e) => onChange({ startTime: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-400">
          Mannschaft
          <input
            className={inputClass}
            placeholder="z. B. U13"
            value={session.team}
            onChange={(e) => onChange({ team: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-400">
          Ort
          <input
            className={inputClass}
            placeholder="z. B. Platz 2, Halle"
            maxLength={MAX_PLACE}
            value={session.place ?? ''}
            onChange={(e) => onChange({ place: e.target.value })}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} onClick={() => setTextImport(true)} title="Ziel und Notizen aus einem PDF (z. B. Heimprogramm-Plan) oder eingefügtem Text übernehmen">
          📄 Ziel und Notizen aus PDF/Text
        </button>
      </div>
      {textImport && (
        <UnitTextImportDialog
          title={session.title}
          date={session.date}
          split
          hasText={!!(session.goal.trim() || session.notes.trim())}
          onClose={() => setTextImport(false)}
          onTake={(goal, notes, mode) => {
            const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join('\n\n')
            if (mode === 'replace') onChange({ goal, notes })
            else if (!goal || !session.goal.trim()) onChange({ goal: session.goal.trim() ? session.goal : goal, notes: join(session.notes, notes) })
            else onChange({ notes: join(session.notes, join(`Wochenziel: ${goal}`, notes)) })
            setTextImport(false)
          }}
        />
      )}
      <label className="flex flex-col gap-1 text-sm text-slate-400">
        Ziel der Einheit
        <input
          className={inputClass}
          placeholder="z. B. Spielaufbau über die Außen"
          value={session.goal}
          onChange={(e) => onChange({ goal: e.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-slate-400">
        Notizen
        <AutoTextarea
          label="Notizen"
          minLines={3}
          value={session.notes}
          onChange={(notes) => onChange({ notes })}
        />
      </label>

      {!isTemplate && session.kind !== 'match' && <AttendancePanel key={attendanceKey} session={session} focus={focusAttendance || attendanceKey > 0} presetMinutes={livePreset} />}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-white">
          Ablauf <span className="font-normal text-slate-400">· Gesamtdauer {totalMinutes(session)} min</span>
        </h2>
        <div className="flex gap-1.5">
          <button type="button" className={buttonClass} onClick={() => setPickerOpen(true)}>
            + Übung
          </button>
          <button type="button" className={buttonClass} onClick={() => setSeriesOpen(true)} title="Nächsten Schritt oder alle Schritte einer Übungsreihe einfügen">
            + Reihe
          </button>
          <button type="button" className={buttonClass} onClick={() => setBlocks([...session.blocks, freeBlock()])}>
            + Freier Block
          </button>
          {canOpenBoard && (
            <button type="button" className={buttonClass} onClick={() => setBoardPickerOpen(true)} title="Eine Seite aus dem Zeichenbrett einfügen">
              + Zeichenbrett-Seite
            </button>
          )}
        </div>
      </div>

      {session.blocks.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900/60 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2" aria-label="Minuten je Phase">
            {phases.map((p) => (
              <span key={p.key ?? 'none'} className="flex items-center gap-1.5 rounded-md bg-slate-800 px-2 py-1 text-slate-200">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: p.color }} />
                {p.name} {p.minutes} min
              </span>
            ))}
          </div>
          <div className="text-slate-300">
            <span className="font-semibold text-white">Material: </span>
            {material || <span className="text-slate-400">keines in den Übungen eingezeichnet</span>}
            {needs.players !== null && (
              <>
                {' · '}
                <span className="font-semibold text-white">Spieler: </span>bis zu {needs.players}
              </>
            )}
          </div>
        </div>
      )}

      {session.blocks.length === 0 && (
        <p className="text-sm text-slate-400">
          Noch keine Blöcke. Füge Übungen aus der Bibliothek oder freie Blöcke (z. B. Trinkpause) hinzu.
        </p>
      )}

      <ol className="flex flex-col gap-2">
        {rows.map(({ block, number, time }, index) => {
          const entry = block.drillId ? byId.get(block.drillId) : undefined
          const missing = block.drillId !== null && !entry
          const sketch = block.board ? findBoardPage(notebooks, block.board) : null
          return (
            // Phone: picture and time, texts, buttons below each other. Tablet: texts below time and
            // buttons, so they get the full width. Wide screens: everything in one row.
            <li
              key={block.id}
              className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 rounded-xl border border-l-4 border-slate-700 bg-slate-900 p-3 sm:grid-cols-[auto_1fr_auto] min-[70rem]:grid-cols-[auto_6rem_1fr_auto]"
              style={block.phase ? { borderLeftColor: phaseInfo(block.phase).color } : undefined}
            >
              <div className="flex items-start gap-3 sm:row-span-2 min-[70rem]:row-span-1">
                <span className="mt-1 w-6 text-right font-semibold text-slate-400">{number}.</span>
                {block.drillId ? (
                  <button
                    type="button"
                    disabled={!entry}
                    title={entry ? 'Im Editor öffnen' : undefined}
                    onClick={() => entry && openInEditor(entry)}
                    className="flex h-16 w-24 items-center justify-center overflow-hidden rounded bg-emerald-900"
                  >
                    {entry?.thumbnail && <img src={entry.thumbnail} alt="" className="h-full w-full object-contain" />}
                  </button>
                ) : block.board ? (
                  <button
                    type="button"
                    disabled={!sketch || !canOpenBoard}
                    title={sketch && canOpenBoard ? 'Im Zeichenbrett öffnen' : undefined}
                    onClick={() => sketch && openBoardPage(sketch.notebook, sketch.index)}
                    className="flex h-16 w-24 items-center justify-center overflow-hidden rounded bg-slate-700 text-xs text-slate-400"
                  >
                    {sketch?.page.thumbnail ? <img src={sketch.page.thumbnail} alt="" className="h-full w-full object-contain" /> : '✎'}
                  </button>
                ) : (
                  <span className="flex h-16 w-24 items-center justify-center rounded bg-slate-800 text-xs text-slate-400">
                    Freier Block
                  </span>
                )}
              </div>
              <span className="mt-1 text-xs whitespace-nowrap text-slate-400 tabular-nums">{time}</span>
              <div className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-start-2 sm:row-start-2 min-[70rem]:col-span-1 min-[70rem]:col-start-3 min-[70rem]:row-start-1">
                {block.drillId ? (
                  <div className="font-medium text-white">
                    {entry?.drill.title ?? block.title}
                    {missing && <span className="ml-2 text-xs text-amber-300">nicht mehr in der Bibliothek</span>}
                  </div>
                ) : block.board ? (
                  <div className="font-medium text-white">
                    {sketch ? sketch.title : block.title}
                    {!sketch && <span className="ml-2 text-xs text-amber-300">nicht mehr im Zeichenbrett</span>}
                  </div>
                ) : (
                  <input
                    className={inputClass}
                    aria-label="Titel des Blocks"
                    value={block.title}
                    onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                  />
                )}
                <AutoTextarea
                  label="Notiz zum Block"
                  placeholder="Notiz für diese Einheit (optional)"
                  value={block.notes}
                  onChange={(notes) => updateBlock(block.id, { notes })}
                />
              </div>
              <div className="col-span-2 flex flex-wrap items-start gap-1 sm:col-span-1 sm:col-start-3 sm:row-start-1 min-[70rem]:col-start-4">
                <select
                  className={inputClass}
                  aria-label="Phase"
                  title="Teil der Einheit"
                  value={block.phase ?? ''}
                  onChange={(e) => updateBlock(block.id, { phase: (e.target.value || undefined) as BlockPhase | undefined })}
                >
                  <option value="">– Phase –</option>
                  {BLOCK_PHASES.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  className={inputClass}
                  aria-label="Dauer"
                  value={block.durationMin}
                  onChange={(e) => updateBlock(block.id, { durationMin: clampMinutes(Number(e.target.value)) })}
                >
                  {!MINUTE_OPTIONS.includes(block.durationMin) && (
                    <option value={block.durationMin}>{block.durationMin} min</option>
                  )}
                  {MINUTE_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m} min
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className={buttonClass}
                  aria-label="Nach oben"
                  disabled={index === 0}
                  onClick={() => setBlocks(moveBlock(session.blocks, index, -1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={buttonClass}
                  aria-label="Nach unten"
                  disabled={index === session.blocks.length - 1}
                  onClick={() => setBlocks(moveBlock(session.blocks, index, 1))}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={dangerButtonClass}
                  aria-label="Block entfernen"
                  onClick={() => setBlocks(session.blocks.filter((b) => b.id !== block.id))}
                >
                  ✕
                </button>
              </div>
            </li>
          )
        })}
      </ol>

      {boardPickerOpen && (
        <BoardPagePicker
          notebooks={notebooks}
          onClose={() => setBoardPickerOpen(false)}
          onPick={(notebook, index) => {
            setBlocks([...session.blocks, boardBlock(notebook.id, notebook.pages[index].id, boardPageTitle(notebook, index))])
            setBoardPickerOpen(false)
          }}
        />
      )}
      {seriesOpen && (
        <SeriesAddDialog
          entries={entries}
          sessions={allSessions}
          session={session}
          onClose={() => setSeriesOpen(false)}
          onAdd={(picks) => {
            // Series are main content (the phase can be changed per block).
            const added = picks.map(({ entry, note }) => ({ ...drillBlock(entry), notes: note, phase: 'main' as BlockPhase }))
            setBlocks([...session.blocks, ...added])
            setSeriesOpen(false)
          }}
        />
      )}
      {pickerOpen && (
        <DrillPicker
          entries={entries}
          onClose={() => setPickerOpen(false)}
          onPick={(entry) => {
            // The first drill is usually the warm-up, later ones the main part (changeable per block).
            const phase: BlockPhase = session.blocks.some((b) => b.drillId) ? 'main' : 'warmup'
            setBlocks([...session.blocks, { ...drillBlock(entry), phase }])
            setPickerOpen(false)
          }}
        />
      )}
    </div>
  )
}


/** Repeats a session every one or two weeks up to a date. */
function RepeatDialog({ session, onClose, onRepeat }: { session: TrainingSession; onClose: () => void; onRepeat: (dates: string[]) => void }) {
  const [every, setEvery] = useState(7)
  const [until, setUntil] = useState(() => {
    const d = new Date(`${session.date}T12:00:00`)
    d.setDate(d.getDate() + 28)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })
  const dates = repeatDates(session.date, until, every)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="Einheit wiederholen" className="flex w-full max-w-md flex-col gap-3 rounded-xl border border-slate-600 bg-slate-900 p-5 shadow-2xl">
        <h2 className="text-lg font-semibold text-white">Einheit wiederholen</h2>
        <p className="text-sm text-slate-400">
          Legt Kopien von „{session.title || 'Ohne Titel'}“ an (mit allen Blöcken). Jede Kopie ist danach eine eigene Einheit.
        </p>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          Wiederholen
          <select className={inputClass} value={every} onChange={(e) => setEvery(Number(e.target.value))}>
            <option value={7}>jede Woche</option>
            <option value={14}>alle 2 Wochen</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          bis einschließlich
          <input type="date" className={inputClass} value={until} min={session.date} onChange={(e) => setUntil(e.target.value)} />
        </label>
        <p className="text-sm text-slate-300">
          {dates.length === 0
            ? 'Kein Termin in diesem Zeitraum.'
            : `${dates.length} Termin${dates.length === 1 ? '' : 'e'}: ${dates.slice(0, 6).map(formatDate).join(', ')}${dates.length > 6 ? ' …' : ''}`}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="button"
            className="min-h-10 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            disabled={dates.length === 0}
            onClick={() => onRepeat(dates)}
          >
            {dates.length} Einheit{dates.length === 1 ? '' : 'en'} anlegen
          </button>
        </div>
      </div>
    </div>
  )
}
