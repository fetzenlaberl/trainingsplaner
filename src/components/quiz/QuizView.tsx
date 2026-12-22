import { useEffect, useRef, useState } from 'react'
import { useCloudRevision } from '../../cloud/cloudSync'
import { BUILT_IN } from '../../quiz/questions'
import { loadQuiz, saveQuiz, type QuizData } from '../../quiz/quizStorage'
import { QuizOwn } from './QuizOwn'
import { QuizPub } from './QuizPub'
import { QuizSolo } from './QuizSolo'

type Tab = 'solo' | 'pub' | 'own'
const TABS: { key: Tab; name: string }[] = [
  { key: 'solo', name: 'Allein spielen' },
  { key: 'pub', name: 'Kantinenquiz' },
  { key: 'own', name: 'Eigene Fragen' },
]

/** Football quiz, single choice: alone on the device or as a canteen/pub quiz with teams. */
export function QuizView() {
  const [data, setData] = useState<QuizData>(() => loadQuiz())
  const [tab, setTab] = useState<Tab>(() => (loadQuiz().pub ? 'pub' : 'solo'))
  const [error, setError] = useState('')
  // After a Google Drive sync the working copy may be newer (changed on another device): take it.
  const cloudRevision = useCloudRevision()
  const seenRevision = useRef(cloudRevision)
  useEffect(() => {
    if (seenRevision.current === cloudRevision) return
    seenRevision.current = cloudRevision
    setData(loadQuiz())
  }, [cloudRevision])

  function update(change: (d: QuizData) => QuizData) {
    setData((d) => {
      const next = change(d)
      if (!saveQuiz(next)) setError('Speichern hat nicht geklappt (Speicher voll?).')
      return next
    })
  }

  const all = [...BUILT_IN, ...data.own]

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex shrink-0 flex-col gap-2 border-b border-slate-700 bg-slate-900 px-3 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          <span aria-hidden>🧠</span>
          <b className="text-white">Fußballquiz</b>
          <span className="text-xs text-slate-400">
            {all.length} Fragen{data.own.length ? ` (${data.own.length} eigene)` : ''} · eine Antwort ist richtig
          </span>
        </div>
        <nav className="flex gap-1 overflow-x-auto" aria-label="Quiz">
          {TABS.map((t) => (
            <button key={t.key} type="button" aria-current={tab === t.key ? 'page' : undefined} onClick={() => setTab(t.key)} className={`shrink-0 border-b-2 px-3 py-2 text-sm font-semibold ${tab === t.key ? 'border-emerald-400 text-emerald-300' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>
              {t.name}
            </button>
          ))}
        </nav>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <div className="mx-auto flex max-w-4xl flex-col gap-3">
          {error && (
            <p role="alert" className="rounded border border-red-700 bg-red-950/50 p-2 text-sm text-red-200">
              {error}
            </p>
          )}
          {tab === 'solo' && <QuizSolo all={all} data={data} onChange={update} />}
          {tab === 'pub' && <QuizPub all={all} data={data} onChange={update} />}
          {tab === 'own' && <QuizOwn data={data} onChange={update} />}
        </div>
      </div>
    </div>
  )
}

