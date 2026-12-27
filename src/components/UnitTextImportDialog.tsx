import { useEffect, useMemo, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { pdfTexts } from '../teams/homePlanImport'
import { detectUnit, homeDocFromFile, parseHomeDoc, sectionsText, textToPages, unitTextFrom, type HomeDoc, type UnitKind } from '../teams/homeUnitText'
import { buttonClass, inputClass } from './ui'

const KINDS: { key: UnitKind | ''; name: string }[] = [
  { key: '', name: 'nicht festgelegt' },
  { key: 'A', name: 'A (Laufen)' },
  { key: 'B', name: 'B (Tempowechsel)' },
  { key: 'DP1', name: 'DP1 (Dehnen)' },
]

/**
 * Takes the goal and the notes of one unit from a plan file (PDF, text) or pasted text: the day
 * and the title ("A + Kraft · W1") decide which weekly goal, calendar entry, run text, strength
 * table and hints are used; the coach can change kind and week and edit the text before taking it.
 * `split`: goal and notes are separate fields (planner); otherwise one text (home programme unit).
 */
export function UnitTextImportDialog({
  title,
  date,
  split,
  hasText,
  onClose,
  onTake,
}: {
  title: string
  date: string
  split: boolean
  /** The unit has goal or notes already (then adding to them is offered) */
  hasText: boolean
  onClose: () => void
  onTake: (goal: string, notes: string, mode: 'replace' | 'append') => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const fileInput = useRef<HTMLInputElement>(null)
  const [doc, setDoc] = useState<HomeDoc | null>(null)
  const [source, setSource] = useState('')
  const [pasted, setPasted] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [kind, setKind] = useState<UnitKind | ''>('')
  const [kraft, setKraft] = useState(false)
  const [week, setWeek] = useState<number | ''>('')
  const [off, setOff] = useState<Set<string>>(new Set())
  const [goal, setGoal] = useState('')
  const [notes, setNotes] = useState('')
  const [mode, setMode] = useState<'replace' | 'append'>(hasText ? 'append' : 'replace')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const open = (d: HomeDoc, name: string) => {
    const found = detectUnit(d, title, date)
    setDoc(d)
    setSource(name)
    setKind(found.kind ?? '')
    setKraft(found.kraft)
    setWeek(found.week ?? '')
    setOff(new Set())
    setError('')
  }

  async function readFile(file: File) {
    setBusy(true)
    try {
      open(await homeDocFromFile(file, pdfTexts), file.name)
    } catch (err) {
      console.error(err)
      setError('Die Datei konnte nicht gelesen werden.')
    } finally {
      setBusy(false)
    }
  }

  const weeks = useMemo(() => Object.keys(doc?.weekGoals ?? {}).map(Number).sort((a, b) => a - b), [doc])
  const result = useMemo(() => {
    if (!doc) return null
    const found = detectUnit(doc, title, date)
    return unitTextFrom(doc, { kind: kind || undefined, kraft, week: week === '' ? undefined : week, date, calendar: found.calendar })
  }, [doc, title, date, kind, kraft, week])

  // The preview text follows the choices; edits are kept until a choice changes.
  useEffect(() => {
    if (!result) return
    setGoal(result.goal)
    setNotes(sectionsText(result.sections.filter((s) => !off.has(s.key))))
  }, [result, off])

  const empty = result !== null && !result.goal && result.sections.length === 0
  const toggle = (key: string) =>
    setOff((set) => {
      const next = new Set(set)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="unit-import-title"
        className="flex max-h-full w-full max-w-xl flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="unit-import-title" className="text-base font-semibold text-white">
          Ziel und Notizen aus PDF oder Text
        </h2>
        {!doc ? (
          <>
            <p className="text-xs text-slate-400">
              Wähle den Heimprogramm-Plan (PDF oder Textdatei) oder füge Text ein. Passend zu „{title || 'dieser Einheit'}“ und dem Tag werden Wochenziel, Kalender, Ablauf, Kraftübungen und Hinweise herausgesucht. Alles passiert in deinem Browser, nichts wird hochgeladen.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={busy} onClick={() => fileInput.current?.click()}>
                {busy ? 'Wird gelesen …' : '📄 PDF oder Datei wählen'}
              </button>
              <input
                ref={fileInput}
                type="file"
                accept=".pdf,.txt,.md,text/plain,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) void readFile(file)
                }}
              />
            </div>
            <label className="flex flex-col gap-1 text-sm text-slate-400">
              … oder Text einfügen
              <textarea className={`${inputClass} min-h-28 py-1`} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder={'z. B.\nWochenziele\nW1: Rhythmus finden\nW2: Umfang steigern'} />
            </label>
            {error && <p className="text-sm text-red-300">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className={buttonClass} onClick={onClose}>
                Abbrechen
              </button>
              <button type="button" className={buttonClass} disabled={!pasted.trim()} onClick={() => open(parseHomeDoc(textToPages(pasted)), 'eingefügter Text')}>
                Text lesen
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-xs text-slate-400">
              Aus „{source}“ für „{title || 'Einheit'}“. Art und Woche hat die App aus Titel und Tag erkannt; ändere sie, wenn sie nicht stimmen.
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1 text-xs text-slate-400">
                Art
                <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as UnitKind | '')}>
                  {KINDS.map((k) => (
                    <option key={k.key} value={k.key}>
                      {k.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-slate-400">
                Woche
                <select className={inputClass} value={week} onChange={(e) => setWeek(e.target.value ? +e.target.value : '')}>
                  <option value="">keine</option>
                  {weeks.map((w) => (
                    <option key={w} value={w}>
                      W{w}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex min-h-10 items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={kraft} onChange={(e) => setKraft(e.target.checked)} />
                mit Kraft
              </label>
            </div>
            {empty && <p className="rounded-lg border border-amber-700/60 bg-amber-900/20 px-3 py-2 text-xs text-amber-200">Dazu wurde nichts im Plan gefunden. Prüfe Art und Woche oder wähle eine andere Datei.</p>}
            {result && result.sections.length > 0 && (
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {result.sections.map((s) => (
                  <label key={s.key} className="flex min-h-9 items-center gap-2 text-sm text-slate-300">
                    <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={!off.has(s.key)} onChange={() => toggle(s.key)} />
                    {s.title}
                  </label>
                ))}
              </div>
            )}
            <label className="flex flex-col gap-1 text-sm text-slate-400">
              {split ? 'Ziel der Einheit' : 'Ziel (wird oben im Inhalt eingetragen)'}
              <input className={inputClass} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="kein Wochenziel gefunden" />
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-400">
              Notizen
              <textarea className={`${inputClass} min-h-40 py-1`} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            {hasText && (
              <div className="flex flex-wrap gap-4 text-sm text-slate-300">
                <label className="flex items-center gap-2">
                  <input type="radio" className="accent-emerald-500" checked={mode === 'append'} onChange={() => setMode('append')} />
                  zu vorhandenem Text dazu
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" className="accent-emerald-500" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                  vorhandenen Text ersetzen
                </label>
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className={buttonClass} onClick={() => setDoc(null)}>
                ← Andere Datei
              </button>
              <button type="button" className={buttonClass} onClick={onClose}>
                Abbrechen
              </button>
              <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={!goal.trim() && !notes.trim()} onClick={() => onTake(goal.trim(), notes.trim(), mode)}>
                Übernehmen
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
