import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { downloadBlob } from '../export/download'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { ImportError, readPdfText } from '../import/fileImport'
import {
  entriesFromCells,
  entriesFromIcs,
  entriesFromPdf,
  entriesFromText,
  applyImport,
  prepareRows,
  rowChanges,
  staleSessions,
  WEEKDAY_SHORT,
  type ImportResult,
  type ImportRow,
  type PlanEntry,
} from '../sessions/planImport'
import { loadPlanImportSettings, savePlanImportSettings } from '../sessions/planImportSettings'
import { templateXlsx } from '../sessions/planTemplate'
import type { TrainingSession } from '../sessions/session'
import { kindInfo, SESSION_KINDS, toIsoDate, type SessionKind } from '../sessions/week'
import { readXlsx, XlsxError } from '../sessions/xlsx'
import { decodeCsv } from '../teams/teamCsv'
import { listTeams } from '../teams/teamDb'
import { buttonClass, inputClass } from './ui'

const DISCARD_QUESTION = 'Die erkannten Termine werden nicht übernommen. Trotzdem schließen?'

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

function nextMonth(today: string): string {
  const [year, month] = today.split('-').map(Number)
  return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`
}

function weekdayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return ''
  return WEEKDAY_SHORT[(new Date(y, m - 1, d).getDay() + 6) % 7]
}

/** Reads a chosen file into schedule entries. Throws errors with a German message. */
async function readPlanFile(file: File, today: string): Promise<PlanEntry[]> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.xls')) {
    throw new XlsxError('Alte Excel-Dateien (.xls) bitte in Excel mit „Speichern unter“ als .xlsx speichern.')
  }
  if (name.endsWith('.xlsx') || file.type === XLSX_TYPE) {
    const sheets = readXlsx(new Uint8Array(await file.arrayBuffer()))
    return sheets.flatMap((sheet) => entriesFromCells(sheet.cells, today))
  }
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    const pages = await readPdfText(file)
    if (!pages.some((items) => items.some((i) => i.str.trim() !== ''))) {
      throw new ImportError('Im PDF ist kein Text, nur ein Bild (z. B. ein Scan). Solche Pläne kann die App nicht lesen.')
    }
    return entriesFromPdf(pages, today)
  }
  const text = decodeCsv(await file.arrayBuffer())
  if (name.endsWith('.ics')) return entriesFromIcs(text)
  return entriesFromText(text, today, name.endsWith('.csv'))
}

/**
 * Imports a schedule (calendar sheet, fixture list, calendar file) into the week planner:
 * choose a file or paste text, check the recognized dates, then take the ticked ones.
 */
export function PlanImportDialog({
  existing,
  onTake,
  onClose,
}: {
  existing: TrainingSession[]
  /** New, updated and removed sessions */
  onTake: (result: ImportResult) => void
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  const fileRef = useRef<HTMLInputElement>(null)
  const [today] = useState(() => toIsoDate(new Date()))
  const [settings, setSettings] = useState(loadPlanImportSettings)
  const [rows, setRows] = useState<ImportRow[] | null>(null)
  const [source, setSource] = useState('')
  const [text, setText] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [templateStart, setTemplateStart] = useState(() => nextMonth(today))
  const [templateMonths, setTemplateMonths] = useState(4)
  const [teamNames, setTeamNames] = useState<string[]>([])
  /** Ticks the user changed in "no longer in the plan" (otherwise: ticked if the session has no blocks) */
  const [removeChoice, setRemoveChoice] = useState<Map<string, boolean>>(new Map())

  useEffect(() => {
    listTeams().then(
      (teams) => setTeamNames(teams.map((t) => t.name).filter(Boolean)),
      (err) => console.error(err),
    )
  }, [])

  function changeSettings(change: Partial<typeof settings>) {
    const next = { ...settings, ...change }
    setSettings(next)
    savePlanImportSettings(next)
  }

  function close() {
    if (!rows?.some((r) => r.take) || window.confirm(DISCARD_QUESTION)) onClose()
  }
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function showEntries(entries: PlanEntry[], from: string) {
    if (entries.length === 0) {
      setMessage(
        'Keine Termine erkannt. Die App sucht ein Datum am Zeilenanfang (z. B. „Sa 20.03.“) oder Monatsüberschriften wie „MÄRZ 2027“ über den Spalten.',
      )
      return
    }
    setMessage(null)
    setSource(from)
    setRemoveChoice(new Map())
    setRows(prepareRows(entries, existing))
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setReading(true)
    setMessage(null)
    try {
      showEntries(await readPlanFile(file, today), file.name)
    } catch (err) {
      console.error(err)
      setMessage(
        err instanceof ImportError || err instanceof XlsxError ? err.message : 'Die Datei konnte nicht gelesen werden.',
      )
    } finally {
      setReading(false)
    }
  }

  function handleTemplate() {
    const bytes = templateXlsx({
      start: templateStart,
      months: templateMonths,
      trainingDays: settings.trainingDays,
      trainingTime: settings.trainingTime,
    })
    downloadBlob(new Blob([bytes.slice().buffer], { type: XLSX_TYPE }), `terminplan-${templateStart}.xlsx`)
  }

  const update = (index: number, change: Partial<ImportRow>) =>
    setRows((list) => list && list.map((r, i) => (i === index ? { ...r, ...change } : r)))

  const toggleDay = (day: number) =>
    changeSettings({
      trainingDays: settings.trainingDays.includes(day)
        ? settings.trainingDays.filter((d) => d !== day)
        : [...settings.trainingDays, day].sort(),
    })

  const chosen = rows?.filter((r) => r.take && r.date) ?? []
  const byId = new Map(existing.map((s) => [s.id, s]))
  const updating = chosen.filter((r) => r.matchId && byId.has(r.matchId)).length
  const stale = rows ? staleSessions(rows, existing, settings.team) : []
  const isRemoved = (s: TrainingSession) => removeChoice.get(s.id) ?? s.blocks.length === 0
  const removing = stale.filter(isRemoved).map((s) => s.id)
  const takeLabel = [
    chosen.length - updating > 0 && `${chosen.length - updating} neu`,
    updating > 0 && `${updating} aktualisieren`,
    removing.length > 0 && `${removing.length} entfernen`,
  ]
    .filter(Boolean)
    .join(' · ')
  const kindsPresent = SESSION_KINDS.filter((k) => rows?.some((r) => r.kind === k.key))

  function toggleKind(kind: SessionKind) {
    if (!rows) return
    const ofKind = rows.filter((r) => r.kind === kind)
    const all = ofKind.every((r) => r.take)
    setRows(rows.map((r) => (r.kind === kind ? { ...r, take: !all } : r)))
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-import-title"
        className="flex max-h-full w-full max-w-4xl flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="plan-import-title" className="text-base font-semibold text-white">
          📥 Plan importieren{rows ? ` · ${source}` : ''}
        </h2>

        {!rows ? (
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto">
            <p className="text-sm text-slate-300">
              Vorbereitungsplan, Spielplan oder Auslosung einlesen. Die Datei wird nur auf diesem Gerät gelesen. Du siehst
              die erkannten Termine, bevor sie in den Wochenplan kommen.
            </p>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                className={`${buttonClass} self-start bg-emerald-700 hover:bg-emerald-600`}
                disabled={reading}
                onClick={() => fileRef.current?.click()}
              >
                {reading ? 'Wird gelesen …' : 'Datei wählen …'}
              </button>
              <span className="text-xs text-slate-400">
                Excel (.xlsx), PDF, CSV, Text oder Kalender-Datei (.ics)
              </span>
              <input
                ref={fileRef}
                type="file"
                hidden
                accept=".xlsx,.xls,.pdf,.csv,.tsv,.txt,.ics,text/calendar,text/csv,application/pdf"
                onChange={handleFile}
              />
            </div>

            <label className="flex flex-col gap-1 text-sm text-slate-400">
              … oder Text einfügen (z. B. aus Excel, einer E-Mail oder Webseite kopiert)
              <textarea
                className={`${inputClass} min-h-28 py-2`}
                placeholder={'MÄRZ 2027\nSa 20. 15:00 Heim – Gast\nDi 23. Training'}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <button
              type="button"
              className={`${buttonClass} self-start`}
              disabled={!text.trim()}
              onClick={() => showEntries(entriesFromText(text, today), 'eingefügter Text')}
            >
              Termine erkennen
            </button>

            {message && (
              <p role="alert" className="rounded-md bg-amber-900/40 p-2 text-sm text-amber-200">
                {message}
              </p>
            )}

            <fieldset className="flex flex-col gap-2 rounded-lg border border-slate-700 p-3">
              <legend className="px-1 text-sm font-semibold text-slate-200">Excel-Vorlage (Kalenderblatt)</legend>
              <p className="text-xs text-slate-400">
                Eine Spalte pro Monat, eine Zeile pro Tag. Termine hinter das Datum schreiben, speichern und hier
                importieren.
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1 text-xs text-slate-400">
                  Erster Monat
                  <input
                    type="month"
                    className={inputClass}
                    value={templateStart}
                    onChange={(e) => e.target.value && setTemplateStart(e.target.value)}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-400">
                  Monate
                  <select
                    className={inputClass}
                    value={templateMonths}
                    onChange={(e) => setTemplateMonths(Number(e.target.value))}
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-col gap-1 text-xs text-slate-400">
                  Trainingstage
                  <div role="group" aria-label="Trainingstage" className="flex gap-1">
                    {WEEKDAY_SHORT.map((label, day) => (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={settings.trainingDays.includes(day)}
                        onClick={() => toggleDay(day)}
                        className={`min-h-10 w-10 rounded-md text-sm ${
                          settings.trainingDays.includes(day)
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex flex-col gap-1 text-xs text-slate-400">
                  Trainingszeit
                  <input
                    className={`${inputClass} w-20`}
                    placeholder="19:00"
                    maxLength={5}
                    value={settings.trainingTime}
                    onChange={(e) => changeSettings({ trainingTime: e.target.value })}
                  />
                </label>
                <button type="button" className={buttonClass} onClick={handleTemplate}>
                  ⬇ Vorlage herunterladen
                </button>
              </div>
            </fieldset>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-xs text-slate-400">
                Trainingszeit (wenn keine angegeben)
                <input
                  className={`${inputClass} w-24`}
                  placeholder="19:00"
                  maxLength={5}
                  value={settings.trainingTime}
                  onChange={(e) => changeSettings({ trainingTime: e.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-slate-400">
                Mannschaft
                <input
                  className={`${inputClass} w-48`}
                  list="plan-import-teams"
                  placeholder="z. B. Kampfmannschaft"
                  value={settings.team}
                  onChange={(e) => changeSettings({ team: e.target.value })}
                />
                <datalist id="plan-import-teams">
                  {teamNames.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>
              <div className="flex flex-col gap-1 text-xs text-slate-400">
                Arten an/aus
                <div role="group" aria-label="Arten übernehmen" className="flex flex-wrap gap-1">
                  {kindsPresent.map((k) => {
                    const ofKind = rows.filter((r) => r.kind === k.key)
                    const taken = ofKind.filter((r) => r.take).length
                    return (
                      <button
                        key={k.key}
                        type="button"
                        aria-pressed={taken > 0}
                        onClick={() => toggleKind(k.key)}
                        className={`flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm ${
                          taken > 0 ? 'bg-slate-700 text-white' : 'bg-slate-800 text-slate-500'
                        }`}
                      >
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: k.color }} />
                        {k.name} {taken}/{ofKind.length}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-400">
              Häkchen weg bei Terminen, die nicht passen. Datum, Uhrzeit, Art und Titel kannst du hier noch ändern.
              Termine, die schon im Wochenplan stehen, werden aktualisiert (Blöcke, Ziel und Anwesenheit bleiben).
            </p>
            <ul className="flex min-h-0 flex-col gap-1.5 overflow-y-auto pr-1">
              {rows.map((row, i) => {
                const match = row.matchId ? byId.get(row.matchId) : undefined
                const changes = match ? rowChanges(row, match) : []
                return (
                <li
                  key={i}
                  className={`flex flex-col gap-1 rounded-lg border-l-4 bg-slate-800/60 p-1.5 ${row.take ? '' : 'opacity-50'}`}
                  style={{ borderLeftColor: kindInfo(row.kind).color }}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 accent-emerald-500"
                      aria-label="Übernehmen"
                      checked={row.take}
                      onChange={(e) => update(i, { take: e.target.checked })}
                    />
                    <span className="w-6 text-xs font-semibold text-slate-300">{weekdayLabel(row.date)}</span>
                    <input
                      type="date"
                      className={`${inputClass} w-38`}
                      aria-label="Datum"
                      value={row.date}
                      onChange={(e) => update(i, { date: e.target.value })}
                    />
                    <input
                      className={`${inputClass} w-18 text-center`}
                      aria-label="Uhrzeit"
                      maxLength={5}
                      placeholder={row.kind === 'training' ? settings.trainingTime : '–:–'}
                      value={row.startTime}
                      onChange={(e) => update(i, { startTime: e.target.value })}
                    />
                    <select
                      className={`${inputClass} w-44`}
                      aria-label="Art"
                      value={row.kind}
                      onChange={(e) => update(i, { kind: e.target.value as SessionKind })}
                    >
                      {SESSION_KINDS.map((k) => (
                        <option key={k.key} value={k.key}>
                          {k.name}
                        </option>
                      ))}
                    </select>
                    <input
                      className={`${inputClass} min-w-40 flex-1`}
                      aria-label="Titel"
                      value={row.title}
                      onChange={(e) => update(i, { title: e.target.value })}
                    />
                  </div>
                  {(row.notes || row.warning || match) && (
                    <div className="flex flex-wrap gap-x-3 pl-8 text-xs">
                      {match &&
                        (changes.length === 0 ? (
                          <span className="text-sky-300">Schon im Wochenplan · unverändert</span>
                        ) : (
                          <span className="text-sky-300">↻ Aktualisiert „{match.title || 'Ohne Titel'}“: {changes.join(', ')}</span>
                        ))}
                      {row.warning && <span className="text-amber-300">⚠ {row.warning}</span>}
                      {row.notes && <span className="whitespace-pre-line text-slate-400">{row.notes}</span>}
                    </div>
                  )}
                </li>
                )
              })}
              {stale.length > 0 && (
                <li className="mt-2 flex flex-col gap-1.5 rounded-lg border border-red-900/60 bg-red-950/30 p-2">
                  <span className="text-sm font-semibold text-red-200">
                    Nicht mehr im Plan ({stale.length}) – entfernen?
                  </span>
                  <span className="text-xs text-slate-400">
                    Diese Termine liegen im Zeitraum der Datei, stehen dort aber nicht mehr. Einheiten mit Blöcken
                    bleiben, außer du setzt das Häkchen.
                  </span>
                  {stale.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-sm text-slate-200">
                      <input
                        type="checkbox"
                        className="h-5 w-5 shrink-0 accent-red-500"
                        checked={isRemoved(s)}
                        onChange={(e) => setRemoveChoice((map) => new Map(map).set(s.id, e.target.checked))}
                      />
                      <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: kindInfo(s.kind).color }} />
                      <span className="w-6 text-xs font-semibold text-slate-300">{weekdayLabel(s.date)}</span>
                      <span className="text-xs text-slate-400">
                        {s.date.split('-').reverse().join('.')} {s.startTime}
                      </span>
                      <span className="break-words">{s.title || 'Ohne Titel'}</span>
                      {s.blocks.length > 0 && (
                        <span className="text-xs text-amber-300">{s.blocks.length} Blöcke</span>
                      )}
                    </label>
                  ))}
                </li>
              )}
            </ul>
          </>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {rows && (
            <button
              type="button"
              className={`${buttonClass} mr-auto`}
              onClick={() => {
                if (!rows.some((r) => r.take) || window.confirm(DISCARD_QUESTION)) setRows(null)
              }}
            >
              ← Andere Datei
            </button>
          )}
          <button type="button" className={buttonClass} onClick={close}>
            Abbrechen
          </button>
          {rows && (
            <button
              type="button"
              disabled={chosen.length === 0 && removing.length === 0}
              className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`}
              onClick={() => onTake(applyImport(chosen, existing, settings, Date.now(), removing))}
            >
              {takeLabel ? `Übernehmen: ${takeLabel}` : '0 Termine übernehmen'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
