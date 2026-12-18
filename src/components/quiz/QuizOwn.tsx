import { useState } from 'react'
import { downloadBlob } from '../../export/download'
import { questionsToText } from '../../quiz/quiz'
import { questionFile, readQuestions, templateCsv, type QuestionImport } from '../../quiz/quizImport'
import type { QuizData } from '../../quiz/quizStorage'
import { createId } from '../../teams/match'
import { MessageDialog } from '../MessageDialog'
import { buttonClass, inputClass } from '../ui'

/** Own questions (e.g. about the club): paste lines or load a file, check the preview, take them over. */
export function QuizOwn({ data, onChange }: { data: QuizData; onChange: (c: (d: QuizData) => QuizData) => void }) {
  const [text, setText] = useState('')
  const [exporting, setExporting] = useState(false)
  const [loaded, setLoaded] = useState<{ name: string; result: QuestionImport } | null>(null)
  const [problem, setProblem] = useState('')
  const [showBad, setShowBad] = useState(false)
  const estimates = data.estimates ?? []
  const existing = { own: data.own, estimates }
  const pasted = readQuestions(text, existing, () => createId('qz'))

  function take(r: QuestionImport) {
    onChange((d) => {
      const est = [...(d.estimates ?? []), ...r.estimates]
      return { ...d, own: [...d.own, ...r.questions], ...(est.length ? { estimates: est } : {}) }
    })
  }

  async function load(file: File) {
    setProblem('')
    setLoaded(null)
    setShowBad(false)
    try {
      const { fileText } = await import('../../tipgame/scheduleImport')
      const result = readQuestions(await fileText(file), existing, () => createId('qz'))
      if (!result.questions.length && !result.estimates.length && !result.doubles) setProblem(`In „${file.name}“ wurden keine Fragen erkannt.`)
      setLoaded({ name: file.name, result })
    } catch {
      setProblem('Die Datei konnte nicht gelesen werden.')
    }
  }

  const summary = (r: QuestionImport) =>
    [
      r.questions.length ? `${r.questions.length} Frage${r.questions.length === 1 ? '' : 'n'}` : 'keine neuen Fragen',
      r.estimates.length ? `${r.estimates.length} Schätzfrage${r.estimates.length === 1 ? '' : 'n'}` : '',
      r.doubles ? `${r.doubles} schon vorhanden (übersprungen)` : '',
    ]
      .filter(Boolean)
      .join(' · ')

  return (
    <>
      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <b className="text-lg text-white">Eigene Fragen hinzufügen</b>
        <p className="text-sm text-slate-300">
          Eine Frage pro Zeile: <code className="text-emerald-300">Frage; richtige Antwort; falsch; falsch; falsch</code> (statt ; geht auch | oder Tab, z. B. aus Excel). Eine Zeile{' '}
          <code className="text-emerald-300"># Thema</code> setzt das Thema für die Zeilen darunter – es erscheint dann als eigene Runde/Auswahl. Schätzfrage fürs Kantinenquiz: <code className="text-emerald-300">Frage; Zahl</code>.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className={`${buttonClass} cursor-pointer bg-emerald-700 hover:bg-emerald-600`}>
            📂 Datei laden
            <input
              type="file"
              className="sr-only"
              accept=".csv,.txt,.tsv,.json,.pdf,text/csv,text/plain,application/json,application/pdf"
              onChange={(ev) => {
                const f = ev.target.files?.[0]
                ev.target.value = ''
                if (f) void load(f)
              }}
            />
          </label>
          <button type="button" className={buttonClass} onClick={() => downloadBlob(new Blob([templateCsv()], { type: 'text/csv;charset=utf-8' }), 'quizfragen-vorlage.csv')}>
            ⬇ Vorlage (CSV)
          </button>
          <span className="text-xs text-slate-400">CSV oder Text (aus Excel: „Speichern unter → CSV“), PDF oder eine gespeicherte Fragen-Datei.</span>
        </div>
        {problem && (
          <p role="alert" className="text-sm text-amber-300">
            {problem}
          </p>
        )}
        {loaded && (loaded.result.questions.length > 0 || loaded.result.estimates.length > 0 || loaded.result.doubles > 0) && (
          <div className="flex flex-col gap-2 rounded border border-emerald-800 bg-slate-950/60 p-2 text-sm">
            <p className="text-slate-200">
              <b>{loaded.name}</b>: {summary(loaded.result)}
              {loaded.result.bad.length > 0 && (
                <button type="button" className="ml-1 text-amber-300 underline" onClick={() => setShowBad(!showBad)}>
                  · {loaded.result.bad.length} Zeile{loaded.result.bad.length === 1 ? '' : 'n'} nicht verstanden
                </button>
              )}
            </p>
            {showBad && (
              <ul className="max-h-32 overflow-y-auto font-mono text-xs text-amber-200">
                {loaded.result.bad.slice(0, 50).map((l, i) => (
                  <li key={i} className="truncate">
                    {l}
                  </li>
                ))}
              </ul>
            )}
            {loaded.result.questions.length > 0 && (
              <ul className="max-h-40 overflow-y-auto text-xs text-slate-300">
                {loaded.result.questions.slice(0, 30).map((q) => (
                  <li key={q.id} className="truncate">
                    <span className="text-slate-500">{q.cat}:</span> {q.q} <span className="text-emerald-300">✔ {q.answers[0]}</span>
                  </li>
                ))}
                {loaded.result.questions.length > 30 && <li className="text-slate-500">… und {loaded.result.questions.length - 30} weitere</li>}
              </ul>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`}
                disabled={!loaded.result.questions.length && !loaded.result.estimates.length}
                onClick={() => {
                  take(loaded.result)
                  setLoaded(null)
                }}
              >
                Übernehmen
              </button>
              <button type="button" className={buttonClass} onClick={() => setLoaded(null)}>
                Verwerfen
              </button>
            </div>
          </div>
        )}
        <textarea
          className={`${inputClass} py-1 font-mono`}
          rows={6}
          aria-label="Fragen einfügen"
          placeholder={'# Unser Verein\nIn welchem Jahr wurde unser Verein gegründet?; 1946; 1950; 1932; 1961\nWie viele Zuschauer kamen zum Derby 1998?; 2400'}
          value={text}
          onChange={(ev) => setText(ev.target.value)}
        />
        {text.trim() && (
          <p className="text-sm text-slate-300">
            {summary(pasted)} erkannt
            {pasted.bad.length > 0 && <span className="text-amber-300"> · {pasted.bad.length} Zeilen nicht verstanden (Frage mit 4 verschiedenen Antworten oder Frage; Zahl)</span>}
          </p>
        )}
        <button
          type="button"
          className={`${buttonClass} self-start bg-emerald-700 hover:bg-emerald-600`}
          disabled={pasted.questions.length === 0 && pasted.estimates.length === 0}
          onClick={() => {
            take(pasted)
            setText('')
          }}
        >
          Übernehmen
        </button>
      </section>
      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <b className="text-white">Meine Fragen ({data.own.length})</b>
          {(data.own.length > 0 || estimates.length > 0) && (
            <span className="ml-auto flex flex-wrap gap-2">
              <button
                type="button"
                className={buttonClass}
                title="Alle eigenen Fragen und Schätzfragen als Datei – mit „Datei laden“ wieder einlesen, auch auf einem anderen Gerät"
                onClick={() => downloadBlob(new Blob([questionFile(data.own, estimates)], { type: 'application/json' }), 'eigene.quizfragen.json')}
              >
                💾 Als Datei
              </button>
              {data.own.length > 0 && (
                <button type="button" className={buttonClass} onClick={() => setExporting(true)}>
                  📤 Als Text
                </button>
              )}
            </span>
          )}
        </div>
        {data.own.length === 0 ? (
          <p className="text-sm text-slate-400">Noch keine eigenen Fragen. Sie bleiben auf diesem Gerät und kommen in die Datensicherung – mit „Als Datei“ kannst du sie weitergeben.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {data.own.map((q) => (
              <li key={q.id} className="flex items-start gap-2 border-t border-slate-800 pt-1 text-sm">
                <span className="w-28 shrink-0 truncate text-xs text-slate-400">{q.cat}</span>
                <span className="flex-1 text-slate-200">
                  {q.q} <span className="text-emerald-300">✔ {q.answers[0]}</span>
                </span>
                <button type="button" aria-label="Frage löschen" className="px-2 text-slate-400 hover:text-red-400" onClick={() => onChange((d) => ({ ...d, own: d.own.filter((x) => x.id !== q.id) }))}>
                  🗑
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {estimates.length > 0 && (
        <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
          <b className="text-white">Meine Schätzfragen ({estimates.length})</b>
          <p className="text-xs text-slate-400">Im Kantinenquiz entscheidet bei Gleichstand an der Spitze eine davon (statt der eingebauten).</p>
          <ul className="flex flex-col gap-1">
            {estimates.map((e, i) => (
              <li key={i} className="flex items-start gap-2 border-t border-slate-800 pt-1 text-sm">
                <span className="flex-1 text-slate-200">
                  {e.q} <span className="text-emerald-300">= {e.value.toLocaleString('de-AT')}</span>
                </span>
                <button
                  type="button"
                  aria-label="Schätzfrage löschen"
                  className="px-2 text-slate-400 hover:text-red-400"
                  onClick={() =>
                    onChange((d) => {
                      const rest = (d.estimates ?? []).filter((_, k) => k !== i)
                      const next: QuizData = { ...d, estimates: rest }
                      if (!rest.length) delete next.estimates
                      return next
                    })
                  }
                >
                  🗑
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {exporting && <MessageDialog title="Eigene Fragen als Text" initial={questionsToText(data.own)} onClose={() => setExporting(false)} />}
    </>
  )
}
