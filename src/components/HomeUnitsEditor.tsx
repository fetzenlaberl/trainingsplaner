import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { listSessions } from '../sessions/sessionDb'
import type { TrainingSession } from '../sessions/session'
import { kindInfo } from '../sessions/week'
import {
  looksLikeHomeUnit,
  MAX_PROGRAM_TEXT,
  MAX_UNITS,
  shortDay,
  unitFromSession,
  withUnits,
  type HomeProgram,
  type HomeUnit,
} from '../teams/homeProgram'
import type { Team } from '../teams/team'
import { createId } from '../teams/match'
import { TrashIcon } from './TrashIcon'
import { UnitTextImportDialog } from './UnitTextImportDialog'
import { HomePlanDialog } from './HomePlanDialog'
import { HomeUnitsCompareDialog } from './HomeUnitsCompareDialog'
import { pdfTexts, planFromCsv, planFromPdf, type PlanRow } from '../teams/homePlanImport'
import { buttonClass, dangerButtonClass, inputClass } from './ui'

const clock = () => Date.now()

/**
 * Units of a home programme ("A + Kraft · W1" on a day): add by hand or take them from the
 * sessions of the planner; each unit is recorded on its own with a mark 1–10.
 */
export function HomeUnitsEditor({ program, team, teams, onChange, extraActions }: { program: HomeProgram; team?: Team; teams?: Team[]; onChange: (p: HomeProgram) => void; extraActions?: React.ReactNode }) {
  const units = program.units ?? []
  const [openId, setOpenId] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const [plan, setPlan] = useState<PlanRow[] | null>(null)
  const [reading, setReading] = useState(false)
  const [comparing, setComparing] = useState(false)
  const [textFor, setTextFor] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  async function readPlan(file: File) {
    setReading(true)
    try {
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
      setPlan(isPdf ? planFromPdf(await pdfTexts(file), program.from) : planFromCsv(await file.text(), program.from))
    } catch (err) {
      console.error(err)
      window.alert('Die Datei konnte nicht gelesen werden.')
    } finally {
      setReading(false)
    }
  }
  const set = (next: HomeUnit[]) => onChange(withUnits(program, next, clock()))
  const update = (id: string, change: Partial<HomeUnit>) => set(units.map((u) => (u.id === id ? { ...u, ...change } : u)))

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold text-white">Einheiten</h3>
        <span className="text-xs text-slate-400">
          {units.length ? `${units.length} – jede wird einzeln eingetragen, mit Note 1–10` : 'ohne Einheiten wird je Woche oder für den ganzen Zeitraum eingetragen'}
        </span>
        <span className="flex-1" />
        <button type="button" className={buttonClass} onClick={() => setPicking(true)} title="Einheiten aus dem Einheitenplaner (z. B. „Heimprogramm A + Kraft · W1“, „DP1“) übernehmen">
          📅 Aus Einheiten übernehmen
        </button>
        <button type="button" className={buttonClass} onClick={() => setComparing(true)} title="Einheiten des Heimprogramms mit den Einheiten im Planer vergleichen, Unterschiede und Lücken sehen, Titel/Ziel/Notizen übernehmen">
          ⇄ Mit Einheiten abgleichen
        </button>
        <button
          type="button"
          className={buttonClass}
          disabled={reading || units.length >= MAX_UNITS}
          onClick={() => fileInput.current?.click()}
          title="Plan aus einer CSV-Tabelle (Datum, Titel, Inhalt) oder einem PDF-Kalender einlesen"
        >
          {reading ? 'Wird gelesen …' : '📄 Plan einlesen'}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,.txt,.pdf,text/csv,text/plain,application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void readPlan(file)
          }}
        />
        <button
          type="button"
          className={buttonClass}
          disabled={units.length >= MAX_UNITS}
          onClick={() => {
            const last = units[units.length - 1]
            const unit: HomeUnit = { id: createId('unit'), date: last ? last.date : program.from, title: '', content: '' }
            set([...units, unit])
            setOpenId(unit.id)
          }}
        >
          + Einheit
        </button>
        {extraActions}
      </div>
      {units.length > 0 && (
        <ul className="flex flex-col divide-y divide-slate-800 rounded-lg border border-slate-700">
          {units.map((u) => (
            <li key={u.id} className="flex flex-col gap-2 px-3 py-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-expanded={openId === u.id}
                  onClick={() => setOpenId(openId === u.id ? null : u.id)}
                  className="flex min-h-9 min-w-0 flex-1 items-baseline gap-2 text-left"
                >
                  <span className="w-20 shrink-0 text-sm text-slate-400 tabular-nums">{shortDay(u.date)}</span>
                  <span className="truncate text-sm font-semibold text-slate-100">{u.title || 'Ohne Titel'}</span>
                  {u.content && <span className="hidden truncate text-xs text-slate-500 sm:inline">{u.content.split('\n')[0]}</span>}
                </button>
                <span className="text-xs text-slate-500">{openId === u.id ? '▲' : '▼'}</span>
              </div>
              {openId === u.id && (
                <div className="flex flex-col gap-2 pb-2">
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="date"
                      className={inputClass}
                      aria-label="Tag der Einheit"
                      value={u.date}
                      onChange={(e) => e.target.value && update(u.id, { date: e.target.value })}
                    />
                    <input
                      className={`${inputClass} min-w-40 flex-1`}
                      aria-label="Titel der Einheit"
                      placeholder="z. B. A + Kraft · W1"
                      maxLength={120}
                      value={u.title}
                      onChange={(e) => update(u.id, { title: e.target.value })}
                    />
                    <button type="button" className={dangerButtonClass} aria-label="Einheit entfernen" title="Einheit mit ihren Einträgen entfernen" onClick={() => {
                      if (window.confirm(`„${u.title || 'Einheit'}“ mit ihren Einträgen entfernen?`)) set(units.filter((x) => x.id !== u.id))
                    }}>
                      <TrashIcon />
                    </button>
                  </div>
                  <div>
                    <button type="button" className={buttonClass} onClick={() => setTextFor(u.id)} title="Ziel und Notizen für diese Einheit aus dem Heimprogramm-PDF oder eingefügtem Text übernehmen">
                      📄 Ziel und Notizen aus PDF/Text
                    </button>
                  </div>
                  <textarea
                    className={`${inputClass} min-h-20 text-sm`}
                    aria-label="Inhalt der Einheit"
                    placeholder="Was ist zu tun, z. B. 25–30 Min. locker laufen, danach Kraft & Stabilisation"
                    maxLength={MAX_PROGRAM_TEXT}
                    value={u.content}
                    onChange={(e) => update(u.id, { content: e.target.value })}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {textFor && units.find((x) => x.id === textFor) && (
        <UnitTextImportDialog
          title={units.find((x) => x.id === textFor)!.title}
          date={units.find((x) => x.id === textFor)!.date}
          split={false}
          hasText={!!units.find((x) => x.id === textFor)!.content.trim()}
          onClose={() => setTextFor(null)}
          onTake={(goal, notes, mode) => {
            const current = units.find((x) => x.id === textFor)!.content.trim()
            const text = [goal ? `Ziel: ${goal}` : '', notes].filter(Boolean).join('\n\n')
            update(textFor, { content: (mode === 'replace' ? text : [current, text].filter(Boolean).join('\n\n')).slice(0, MAX_PROGRAM_TEXT) })
            setTextFor(null)
          }}
        />
      )}
      {plan && (
        <HomePlanDialog
          rows={plan}
          program={program}
          onClose={() => setPlan(null)}
          onTake={(rows) => {
            const added = rows.map((r): HomeUnit => ({ id: createId('unit'), date: r.date, title: r.title, content: r.content }))
            const dates = [...added.map((u) => u.date), program.from, program.to].sort()
            const widened = { ...program, from: dates[0], to: dates[dates.length - 1] }
            onChange(withUnits(widened, [...units, ...added], clock()))
            setPlan(null)
          }}
        />
      )}
      {comparing && <HomeUnitsCompareDialog program={program} team={team} teams={teams} onChange={onChange} onClose={() => setComparing(false)} />}
      {picking && (
        <SessionUnitsDialog
          program={program}
          onClose={() => setPicking(false)}
          onTake={(sessions) => {
            set([...units, ...sessions.map((s) => unitFromSession(s, createId('unit')))])
            setPicking(false)
          }}
        />
      )}
    </div>
  )
}

/** Sessions of the planner in the programme's period to take over as units. */
function SessionUnitsDialog({ program, onClose, onTake }: { program: HomeProgram; onClose: () => void; onTake: (sessions: TrainingSession[]) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [sessions, setSessions] = useState<TrainingSession[] | null>(null)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [allKinds, setAllKinds] = useState(false)
  const taken = new Set((program.units ?? []).flatMap((u) => (u.sessionId ? [u.sessionId] : [])))

  useEffect(() => {
    listSessions().then(
      (all) => {
        const inPeriod = all
          .filter((s) => !s.template && s.date && s.date >= program.from && s.date <= program.to && !taken.has(s.id))
          .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
        setSessions(inPeriod)
        setChosen(new Set(inPeriod.filter((s) => looksLikeHomeUnit(s)).map((s) => s.id)))
      },
      (err) => {
        console.error(err)
        setSessions([])
      },
    )
    // Only once when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const shown = (sessions ?? []).filter((s) => allKinds || looksLikeHomeUnit(s) || chosen.has(s.id))
  const toggle = (id: string) =>
    setChosen((set) => {
      const next = new Set(set)
      if (next.has(id)) next.delete(id)
      else next.add(id)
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
        aria-labelledby="home-units-title"
        className="flex max-h-full w-full max-w-lg flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="home-units-title" className="text-base font-semibold text-white">
          Aus Einheiten übernehmen
        </h2>
        <p className="text-xs text-slate-400">Einheiten des Planers im Zeitraum des Heimprogramms. Titel, Ziel und Notizen werden übernommen.</p>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={allKinds} onChange={(e) => setAllKinds(e.target.checked)} />
          auch Mannschaftstrainings und Spiele zeigen
        </label>
        <div className="-mx-2 flex min-h-0 flex-col gap-1 overflow-y-auto px-2">
          {sessions === null && <p className="text-sm text-slate-400">Wird geladen …</p>}
          {sessions !== null && shown.length === 0 && (
            <p className="text-sm text-slate-400">Keine passenden Einheiten zwischen den Tagen „Von“ und „Bis“. Lege sie im Einheitenplaner an oder ändere den Zeitraum.</p>
          )}
          {shown.map((s) => (
            <label key={s.id} className="flex min-h-11 items-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5 text-sm text-slate-200">
              <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={chosen.has(s.id)} onChange={() => toggle(s.id)} />
              <span className="w-20 shrink-0 text-slate-400 tabular-nums">{shortDay(s.date)}</span>
              <span className="min-w-0 flex-1 truncate font-semibold">{s.title || 'Ohne Titel'}</span>
              <span className="shrink-0 rounded-full px-2 py-0.5 text-xs text-white" style={{ backgroundColor: kindInfo(s.kind).color }}>
                {kindInfo(s.kind).name}
              </span>
            </label>
          ))}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="button"
            className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`}
            disabled={chosen.size === 0}
            onClick={() => onTake((sessions ?? []).filter((s) => chosen.has(s.id)))}
          >
            {chosen.size} übernehmen
          </button>
        </div>
      </div>
    </div>
  )
}
