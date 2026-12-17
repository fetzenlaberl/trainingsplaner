import { useEffect, useState } from 'react'
import { bestStreak, catName, categoryKeys, pick, show, soloScore, soloVerdict, type QuizQuestion, type SoloGame } from '../../quiz/quiz'
import type { QuizData } from '../../quiz/quizStorage'
import { buttonClass, toggleButtonClass } from '../ui'

const COUNTS = [10, 12, 15, 20]
const CLOCKS = [0, 15, 30]
const LETTERS = 'ABCD'

/** One player answers on the device: categories, number of questions, optional clock per question. */
export function QuizSolo({ all, data, onChange }: { all: QuizQuestion[]; data: QuizData; onChange: (c: (d: QuizData) => QuizData) => void }) {
  const [cats, setCats] = useState<string[]>([])
  const [count, setCount] = useState(10)
  const [seconds, setSeconds] = useState(0)
  const [game, setGame] = useState<SoloGame | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [askedAt, setAskedAt] = useState(0)
  const [finishedAt, setFinishedAt] = useState(0)

  const index = game ? game.picks.length : 0
  const done = game ? game.picks.length >= game.questions.length : false
  // After answering, the question stays with the right answer marked until "Weiter".
  const [answered, setAnswered] = useState<number | null>(null)
  const current = game && !done ? game.questions[index] : null
  const timeLeft = game && game.seconds && current && answered === null ? Math.max(0, game.seconds - Math.floor((now - askedAt) / 1000)) : null

  useEffect(() => {
    if (!game?.seconds || answered !== null || done) return
    const limit = game.seconds
    const t = window.setInterval(() => {
      const at = Date.now()
      setNow(at)
      if (at - askedAt >= limit * 1000) setAnswered(-1)
    }, 250)
    return () => window.clearInterval(t)
  }, [game, answered, done, askedAt])

  function start() {
    const qs = pick(all, cats, count, Math.random, data.recent)
    if (qs.length === 0) return
    const t = Date.now()
    setGame({ questions: qs.map((q) => show(q, Math.random)), picks: [], seconds, startedAt: t })
    setAnswered(null)
    setAskedAt(t)
    setNow(t)
    onChange((d) => ({ ...d, recent: [...qs.map((q) => q.id), ...d.recent.filter((id) => !qs.some((q) => q.id === id))].slice(0, 200) }))
  }

  function next() {
    if (!game || answered === null) return
    const picks = [...game.picks, answered]
    const g = { ...game, picks }
    setGame(g)
    setAnswered(null)
    const t = Date.now()
    setAskedAt(t)
    setNow(t)
    if (picks.length >= g.questions.length) {
      setFinishedAt(t)
      const score = soloScore(g)
      const key = String(g.questions.length)
      if (score > (data.best[key] ?? -1)) onChange((d) => ({ ...d, best: { ...d.best, [key]: score } }))
    }
  }

  if (!game) {
    const keys = categoryKeys(all)
    const pool = cats.length ? all.filter((q) => cats.includes(q.cat)).length : all.length
    return (
      <section className="flex flex-col gap-3 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <b className="text-lg text-white">Allein spielen</b>
        <p className="text-sm text-slate-300">Vier Antworten, eine ist richtig. Neue Fragen kommen zuerst dran.</p>
        <div className="flex flex-col gap-1">
          <span className="text-sm text-slate-300">Themen (keins gewählt = alle)</span>
          <div className="flex flex-wrap gap-1">
            {keys.map((k) => (
              <button key={k} type="button" className={toggleButtonClass(cats.includes(k))} onClick={() => setCats((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]))}>
                {catName(k)}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1 text-sm text-slate-300">
          <span className="mr-1">Fragen</span>
          {COUNTS.map((n) => (
            <button key={n} type="button" className={toggleButtonClass(count === n)} onClick={() => setCount(n)}>
              {n}
            </button>
          ))}
          <span className="ml-3 mr-1">Zeit je Frage</span>
          {CLOCKS.map((n) => (
            <button key={n} type="button" className={toggleButtonClass(seconds === n)} onClick={() => setSeconds(n)}>
              {n ? `${n} s` : 'aus'}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-400">
          {pool} Fragen in der Auswahl{data.best[String(count)] !== undefined ? ` · Bestwert bei ${count} Fragen: ${data.best[String(count)]}` : ''}
        </p>
        <button type="button" className={`${buttonClass} self-start bg-emerald-700 hover:bg-emerald-600`} disabled={pool === 0} onClick={start}>
          ▶ Quiz starten
        </button>
      </section>
    )
  }

  if (done) {
    const score = soloScore(game)
    const total = game.questions.length
    const wrong = game.questions.map((q, i) => ({ q, pickIdx: game.picks[i] })).filter((x) => x.pickIdx !== x.q.right)
    const secs = Math.round((finishedAt - game.startedAt) / 1000)
    return (
      <section className="flex flex-col gap-3 rounded-lg border border-emerald-600 bg-slate-900 p-3">
        <b className="text-3xl text-white">
          {score} / {total}
        </b>
        <p className="text-lg text-emerald-300">{soloVerdict(score, total)}</p>
        <p className="text-sm text-slate-400">
          Beste Serie {bestStreak(game)} · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')} min · Bestwert {Math.max(score, data.best[String(total)] ?? 0)}
        </p>
        {wrong.length > 0 && (
          <div className="flex flex-col gap-2">
            <b className="text-slate-200">Das war richtig:</b>
            {wrong.map(({ q, pickIdx }) => (
              <div key={q.id} className="rounded border border-slate-700 p-2 text-sm">
                <p className="text-slate-200">{q.q}</p>
                <p className="text-emerald-300">✔ {q.options[q.right]}</p>
                {pickIdx >= 0 ? <p className="text-red-300">✗ {q.options[pickIdx]}</p> : <p className="text-slate-400">⏱ Zeit abgelaufen</p>}
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={start}>
            🔁 Nochmal
          </button>
          <button type="button" className={buttonClass} onClick={() => setGame(null)}>
            Andere Auswahl
          </button>
        </div>
      </section>
    )
  }

  const q = current!
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-slate-700 bg-slate-900 p-3">
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <span>
          Frage {index + 1} / {game.questions.length}
        </span>
        <span>· {catName(q.cat)}</span>
        <span className="ml-auto">✔ {soloScore(game)}</span>
        {timeLeft !== null && <span className={`font-mono text-lg ${timeLeft <= 5 ? 'text-red-400' : 'text-white'}`}>⏱ {timeLeft}</span>}
      </div>
      <div className="h-1 rounded bg-slate-800">
        <div className="h-1 rounded bg-emerald-500" style={{ width: `${(index / game.questions.length) * 100}%` }} />
      </div>
      <p className="text-xl font-semibold text-white">{q.q}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {q.options.map((o, i) => {
          const state = answered === null ? '' : i === q.right ? 'right' : i === answered ? 'wrong' : 'off'
          return (
            <button
              key={i}
              type="button"
              disabled={answered !== null}
              onClick={() => setAnswered(i)}
              className={`flex min-h-14 items-center gap-2 rounded-lg border px-3 py-2 text-left text-base font-medium transition-colors ${
                state === 'right'
                  ? 'border-emerald-400 bg-emerald-700 text-white'
                  : state === 'wrong'
                    ? 'border-red-400 bg-red-800 text-white'
                    : state === 'off'
                      ? 'border-slate-700 bg-slate-800 text-slate-500'
                      : 'border-slate-600 bg-slate-800 text-slate-100 hover:border-emerald-500 hover:bg-slate-700'
              }`}
            >
              <b className="w-6 shrink-0 text-slate-400">{LETTERS[i]}</b>
              {o}
            </button>
          )
        })}
      </div>
      {answered !== null && (
        <div className="flex items-center gap-2">
          <span className={answered === q.right ? 'text-emerald-300' : 'text-red-300'}>{answered === q.right ? 'Richtig! ✔' : answered === -1 ? 'Zeit abgelaufen ⏱' : 'Leider falsch ✗'}</span>
          <button type="button" className={`${buttonClass} ml-auto bg-emerald-700 hover:bg-emerald-600`} onClick={next} autoFocus>
            {index + 1 < game.questions.length ? 'Weiter ›' : 'Ergebnis'}
          </button>
        </div>
      )}
      <button type="button" className={`${buttonClass} self-start text-xs`} onClick={() => window.confirm('Quiz abbrechen?') && setGame(null)}>
        Abbrechen
      </button>
    </section>
  )
}
