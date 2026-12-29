import { useEffect, useRef, useState } from 'react'
import { downloadBlob } from '../../export/download'
import { createId } from '../../teams/match'
import { decodeCsv } from '../../teams/teamCsv'
import type { ScoutPlayer } from '../../scouting/scout'
import {
  applyRow,
  changedFields,
  fieldName,
  TEMPLATE_COLUMNS,
  targetName,
  type ColumnTarget,
  newFromRow,
  parseTemplateCsv,
  playersToTemplateCsv,
  templateCsv,
  type ImportRead,
  type ImportRow,
  type KnownMode,
} from '../../scouting/scoutTemplate'
import { downloadFormPdf, parseFormPdf } from '../../scouting/scoutTemplatePdf'
import { parseSteckbriefPdfs, steckbriefLines } from '../../scouting/scoutSteckbrief'
import { newStatLines } from '../../scouting/scoutStats'
import { buttonClass } from '../ui'
import { PRIMARY, Shell } from './ScoutFileDialogs'

const MODES: { key: KnownMode; name: string }[] = [
  { key: 'skip', name: 'nichts ändern' },
  { key: 'fill', name: 'nur leere Felder ergänzen' },
  { key: 'overwrite', name: 'Angaben aus der Datei übernehmen' },
]

/** "📋 Vorlage": download the CSV/PDF template, read a filled one in (preview first, nothing is overwritten unasked). */
export function ScoutTemplateDialog({ players, today, initialFile, onApply, onClose }: { players: ScoutPlayer[]; today: string; initialFile?: File | null; onApply: (list: ScoutPlayer[], summary: string) => void; onClose: () => void }) {
  const [read, setRead] = useState<ImportRead | null>(null)
  const [fileName, setFileName] = useState('')
  const [csv, setCsv] = useState<string | null>(null)
  const [mapping, setMapping] = useState<Record<number, ColumnTarget | null>>({})
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  async function open(files: File[]) {
    setError(null)
    setBusy(true)
    try {
      const file = files[0]
      const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf'
      let text: string | null = null
      let result: ImportRead
      if (!isPdf) {
        text = decodeCsv(await file.arrayBuffer())
        result = parseTemplateCsv(text, players)
      } else {
        // profile PDFs ("Steckbrief …") are read from their text, form PDFs from their fields
        const profile = (await Promise.all(files.map((f) => steckbriefLines(f).catch(() => null)))).every(Boolean)
        result = profile ? await parseSteckbriefPdfs(files, players) : await parseFormPdf(file, players)
      }
      if (result.error) setError(result.error)
      else {
        setCsv(text)
        setMapping({})
        setVersion((v) => v + 1)
        setRead(result)
        setFileName(files.length > 1 ? `${files.length} Dateien` : file.name)
      }
    } catch (err) {
      console.error(err)
      setError('Die Datei konnte nicht gelesen werden.')
    }
    setBusy(false)
  }

  useEffect(() => {
    if (initialFile) void open([initialFile])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile])

  /** The user assigns a column the header did not reveal: read the same text again with the assignment. */
  function assign(index: number, target: ColumnTarget | null) {
    if (csv === null) return
    const next = { ...mapping, [index]: target }
    setMapping(next)
    setVersion((v) => v + 1)
    setRead(parseTemplateCsv(csv, players, next))
  }

  if (read) return <Preview key={version} read={read} fileName={fileName} onAssign={csv === null ? undefined : assign} mapping={mapping} onApply={onApply} onBack={() => setRead(null)} onClose={onClose} />

  return (
    <Shell title="📥 CSV importieren / Vorlage" onClose={onClose}>
      <p className="text-sm text-slate-400">Spieler aus einer eigenen CSV-Datei (z. B. aus Excel) einlesen: Trennzeichen, Kodierung und Spaltennamen werden erkannt, nicht erkannte Spalten ordnest du in der Vorschau zu. Mit der Vorlage geht es am einfachsten: laden, ausfüllen und wieder hochladen. Vor dem Übernehmen siehst du eine Vorschau; bereits vorhandene Spieler bleiben unverändert, solange du nichts anderes wählst.</p>
      <div className="flex flex-col gap-2 rounded-lg border border-slate-700 p-3">
        <h3 className="text-sm font-semibold text-white">Herunterladen</h3>
        <button type="button" className={buttonClass} onClick={() => downloadBlob(new Blob([templateCsv()], { type: 'text/csv;charset=utf-8' }), 'Spieler-im-Fokus-Vorlage.csv')}>
          CSV-Vorlage (Excel, eine Zeile je Spieler)
        </button>
        <button type="button" className={buttonClass} onClick={() => void downloadFormPdf()}>
          PDF-Vorlage (ausfüllbar oder zum Ausdrucken, ein Blatt je Spieler)
        </button>
        <button type="button" className={buttonClass} disabled={!players.length} onClick={() => downloadBlob(new Blob([playersToTemplateCsv(players)], { type: 'text/csv;charset=utf-8' }), `Spieler-im-Fokus-Export-${today}.csv`)} title="Alle Spieler in den Spalten der Vorlage – zum Bearbeiten in Excel und wieder Einlesen">
          Meine Spieler als CSV exportieren ({players.length})
        </button>
        <p className="text-xs text-slate-400">Nur der Name ist Pflicht. Steckbriefe als PDF („Steckbrief Vorname Nachname“ mit Stammdaten, Karriere-Tabelle, Stärken und Schwächen) werden aus dem Text gelesen, auch mehrere auf einmal; mit Saison-Statistik, unsichere Werte markiert die Vorschau. Die PDF-Vorlage kannst du am Gerät ausfüllen und speichern; ein ausgedrucktes oder eingescanntes Blatt kann nicht eingelesen werden.</p>
      </div>
      <div className="flex flex-col gap-2 rounded-lg border border-slate-700 p-3">
        <h3 className="text-sm font-semibold text-white">Hochladen</h3>
        <button type="button" className={PRIMARY} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Wird gelesen …' : 'CSV, PDF-Formular oder Steckbrief-PDF wählen'}
        </button>
        <input
          ref={input}
          type="file"
          accept=".csv,.txt,.pdf,text/csv,application/pdf"
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const list = Array.from(e.target.files ?? [])
            e.target.value = ''
            if (list.length) void open(list)
          }}
        />
        {error && (
          <p role="alert" className="rounded bg-red-950/60 p-2 text-sm text-red-200">
            {error}
          </p>
        )}
      </div>
    </Shell>
  )
}

function rowTitle(r: ImportRow) {
  return r.patch.name?.trim() || `Zeile ${r.line}`
}

function Preview({ read, fileName, mapping, onAssign, onApply, onBack, onClose }: { read: ImportRead; fileName: string; mapping: Record<number, ColumnTarget | null>; onAssign?: (index: number, target: ColumnTarget | null) => void; onApply: (list: ScoutPlayer[], summary: string) => void; onBack: () => void; onClose: () => void }) {
  const { rows } = read
  const [chosen, setChosen] = useState<boolean[]>(() => rows.map((r) => !r.unusable && !r.duplicate && !r.known))
  const [modes, setModes] = useState<KnownMode[]>(() => rows.map(() => 'skip'))
  const take = (i: number) => {
    const r = rows[i]
    if (r.unusable || r.duplicate) return false
    return r.known ? modes[i] !== 'skip' && (changedFields(r.known, r.patch, modes[i]).length > 0 || newStatLines(r.known.stats, r.stats).length > 0) : chosen[i]
  }
  const count = rows.filter((_, i) => take(i)).length
  const problems = rows.reduce((n, r) => n + r.problems.length, 0)
  return (
    <Shell title="📋 Vorschau Import" onClose={onClose}>
      <p className="text-sm text-slate-300">
        {fileName}: {rows.length} Spieler gefunden{read.empty ? `, ${read.empty} leere ${read.empty === 1 ? 'Zeile' : 'Zeilen'} übersprungen` : ''}
        {problems ? `, ${problems} ${problems === 1 ? 'Hinweis' : 'Hinweise'}` : ''}. Es wird erst etwas gespeichert, wenn du unten „Übernehmen“ drückst.
      </p>
      {read.unmapped && read.unmapped.length > 0 && onAssign ? (
        <div className="flex flex-col gap-1 rounded-lg border border-amber-700/60 p-2">
          <p className="text-xs text-amber-300">Nicht erkannte Spalten: Wähle, wohin sie gehören, sonst werden sie ignoriert.</p>
          {read.unmapped.map((c) => (
            <label key={c.index} className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span className="min-w-0 max-w-[10rem] truncate font-medium text-white" title={c.header}>
                {c.header}
              </span>
              {c.samples.length > 0 && <span className="max-w-[10rem] truncate text-slate-400">z. B. {c.samples.join(', ')}</span>}
              <select className="min-h-8 rounded border border-slate-600 bg-slate-800 px-1" value={mapping[c.index] ?? ''} onChange={(e) => onAssign(c.index, (e.target.value || null) as ColumnTarget | null)}>
                <option value="">ignorieren</option>
                {TEMPLATE_COLUMNS.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.header}
                  </option>
                ))}
                <option value="firstName">Vorname (mit Nachname zu Name)</option>
                <option value="lastName">Nachname (mit Vorname zu Name)</option>
              </select>
            </label>
          ))}
        </div>
      ) : (
        read.ignored.length > 0 && <p className="text-xs text-amber-300">Nicht erkannte Spalten (werden ignoriert): {read.ignored.join(', ')}</p>
      )}
      {Object.entries(mapping).some(([, t]) => t) && (
        <p className="text-xs text-slate-400">Von dir zugeordnet: {Object.entries(mapping).filter(([, t]) => t).map(([i, t]) => `${read.unmapped?.find((u) => u.index === Number(i))?.header ?? `Spalte ${Number(i) + 1}`} → ${targetName(t!)}`).join(', ')}</p>
      )}
      <ul className="flex max-h-[50vh] flex-col divide-y divide-slate-800 overflow-y-auto rounded-lg border border-slate-700">
        {rows.map((r, i) => {
          const changed = r.known ? changedFields(r.known, r.patch, modes[i]) : []
          return (
            <li key={i} className="flex flex-col gap-1 px-3 py-2 text-sm text-slate-200">
              <div className="flex items-center gap-2">
                {!r.known && !r.unusable && !r.duplicate ? (
                  <input type="checkbox" aria-label={`${rowTitle(r)} übernehmen`} className="h-5 w-5 accent-emerald-500" checked={chosen[i]} onChange={(e) => setChosen(chosen.map((c, k) => (k === i ? e.target.checked : c)))} />
                ) : (
                  <span className="w-5" />
                )}
                <span className="min-w-0 flex-1 truncate">
                  {rowTitle(r)}
                  {r.patch.club && <span className="text-slate-400"> · {r.patch.club}</span>}
                  {r.patch.positions && r.patch.positions.length > 0 && <span className="text-slate-400"> · {r.patch.positions.join('/')}</span>}
                </span>
                <span className={`rounded px-1.5 text-xs ${r.unusable ? 'bg-red-900/60 text-red-200' : r.duplicate ? 'bg-slate-800 text-slate-400' : r.known ? 'bg-sky-900/60 text-sky-200' : 'bg-emerald-900/60 text-emerald-200'}`}>
                  {r.unusable ? 'nicht lesbar' : r.duplicate ? 'doppelt in der Datei' : r.known ? 'schon vorhanden' : 'neu'}
                </span>
              </div>
              {r.known && !r.duplicate && (
                <label className="ml-7 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  Bei dir schon angelegt:
                  <select className="min-h-8 rounded border border-slate-600 bg-slate-800 px-1" value={modes[i]} onChange={(e) => setModes(modes.map((m, k) => (k === i ? (e.target.value as KnownMode) : m)))}>
                    {MODES.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  {modes[i] !== 'skip' && <span className={changed.length ? 'text-sky-200' : 'text-slate-400'}>{changed.length || newStatLines(r.known.stats, r.stats).length ? `ändert: ${[...changed.map(fieldName), ...(newStatLines(r.known.stats, r.stats).length ? ['Statistik'] : [])].join(', ')}` : 'nichts zu ändern'}</span>}
                </label>
              )}
              {r.duplicate && <span className="ml-7 text-xs text-slate-400">Dieser Spieler steht weiter oben schon in der Datei und wird nicht noch einmal angelegt.</span>}
              {r.stats && r.stats.length > 0 && (
                <details className="ml-7 text-xs text-slate-300">
                  <summary className="cursor-pointer">Statistik: {r.stats.length} {r.stats.length === 1 ? 'Zeile' : 'Zeilen'}</summary>
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {r.stats.map((l) => (
                      <li key={l.id}>
                        {l.label}: {[l.values.games !== undefined && `${l.values.games} Sp.`, l.values.minutes !== undefined && `${l.values.minutes} Min.`, l.values.goals !== undefined && `${l.values.goals} Tore`, l.values.yellow !== undefined && `${l.values.yellow} Gelb`, l.values.red !== undefined && `${l.values.red} Rot`].filter(Boolean).join(', ')}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {(r.uncertain ?? []).map((u, k) => (
                <span key={`u${k}`} className="ml-7 text-xs text-amber-300">
                  ⚠ unsicher: {u}
                </span>
              ))}
              {r.problems.map((p, k) => (
                <span key={k} className="ml-7 text-xs text-amber-300">
                  {r.line > 0 && `Zeile/Blatt ${r.line}: `}
                  {p}
                </span>
              ))}
            </li>
          )
        })}
      </ul>
      <div className="flex gap-2">
        <button type="button" className={buttonClass} onClick={onBack}>
          ‹ Andere Datei
        </button>
        <button
          type="button"
          className={`${PRIMARY} flex-1`}
          disabled={!count}
          onClick={() => {
            const now = Date.now()
            const out: ScoutPlayer[] = []
            let added = 0
            let changedCount = 0
            rows.forEach((r, i) => {
              if (!take(i)) return
              if (r.known) {
                const applied = applyRow(r.known, r.patch, modes[i], now)
                const more = newStatLines(applied.stats, r.stats, () => createId('st'))
                out.push(more.length ? { ...applied, stats: [...(applied.stats ?? []), ...more], updatedAt: now } : applied)
                changedCount++
              } else {
                const fresh = newFromRow(r.patch, createId('sc'), now)
                const more = newStatLines(fresh.stats, r.stats, () => createId('st'))
                out.push(more.length ? { ...fresh, stats: [...(fresh.stats ?? []), ...more] } : fresh)
                added++
              }
            })
            onApply(out, `${added} neu, ${changedCount} ergänzt oder geändert.`)
          }}
        >
          Übernehmen ({count})
        </button>
      </div>
    </Shell>
  )
}
