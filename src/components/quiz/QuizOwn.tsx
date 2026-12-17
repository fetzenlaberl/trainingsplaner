import { useState } from 'react'
import { parseQuestions, questionsToText } from '../../quiz/quiz'
import type { QuizData } from '../../quiz/quizStorage'
import { createId } from '../../teams/match'
import { MessageDialog } from '../MessageDialog'
import { buttonClass, inputClass } from '../ui'

/** Own questions (e.g. about the club): paste lines, check the preview, take them over. */
export function QuizOwn({ data, onChange }: { data: QuizData; onChange: (c: (d: QuizData) => QuizData) => void }) {
  const [text, setText] = useState('')
  const [exporting, setExporting] = useState(false)
  const parsed = parseQuestions(text, () => createId('qz'))

  return (
    <>
      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <b className="text-lg text-white">Eigene Fragen hinzufügen</b>
        <p className="text-sm text-slate-300">
          Eine Frage pro Zeile: <code className="text-emerald-300">Frage; richtige Antwort; falsch; falsch; falsch</code> (statt ; geht auch | oder Tab, z. B. aus Excel). Eine Zeile{' '}
          <code className="text-emerald-300"># Thema</code> setzt das Thema für die Zeilen darunter – es erscheint dann als eigene Runde/Auswahl.
        </p>
        <textarea
          className={`${inputClass} py-1 font-mono`}
          rows={6}
          placeholder={'# Unser Verein\nIn welchem Jahr wurde unser Verein gegründet?; 1946; 1950; 1932; 1961'}
          value={text}
          onChange={(ev) => setText(ev.target.value)}
        />
        {text.trim() && (
          <p className="text-sm text-slate-300">
            {parsed.questions.length} Fragen erkannt
            {parsed.bad.length > 0 && <span className="text-amber-300"> · {parsed.bad.length} Zeilen nicht verstanden (brauchen genau 5 Teile mit 4 verschiedenen Antworten)</span>}
          </p>
        )}
        <button
          type="button"
          className={`${buttonClass} self-start bg-emerald-700 hover:bg-emerald-600`}
          disabled={parsed.questions.length === 0}
          onClick={() => {
            onChange((d) => ({ ...d, own: [...d.own, ...parsed.questions] }))
            setText('')
          }}
        >
          Übernehmen
        </button>
      </section>
      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <div className="flex items-center gap-2">
          <b className="text-white">Meine Fragen ({data.own.length})</b>
          {data.own.length > 0 && (
            <button type="button" className={`${buttonClass} ml-auto`} onClick={() => setExporting(true)}>
              📤 Als Text
            </button>
          )}
        </div>
        {data.own.length === 0 ? (
          <p className="text-sm text-slate-400">Noch keine eigenen Fragen. Sie bleiben nur auf diesem Gerät – mit „Als Text“ kannst du sie sichern oder weitergeben.</p>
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
      {exporting && <MessageDialog title="Eigene Fragen als Text" initial={questionsToText(data.own)} onClose={() => setExporting(false)} />}
    </>
  )
}
