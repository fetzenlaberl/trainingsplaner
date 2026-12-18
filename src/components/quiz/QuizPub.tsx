import { useRef, useState } from 'react'
import { ESTIMATES } from '../../quiz/questions'
import { answerKey, catName, categoryKeys, createPubQuiz, nextStep, prevStep, pubTable, pubText, QuizError, setJoker, tiedForFirst, toggleMark, type PubQuiz, type QuizQuestion } from '../../quiz/quiz'
import type { QuizData } from '../../quiz/quizStorage'
import { createId } from '../../teams/match'
import { MessageDialog } from '../MessageDialog'
import { buttonClass, inputClass, toggleButtonClass } from '../ui'

const LETTERS = 'ABCD'

/**
 * Canteen / pub quiz ("Kantinenquiz"): the host shows the questions on a big screen, teams write
 * their letters on paper; after each round the answers are revealed and the host taps who was right.
 * Joker doubles one round per team, an estimate question splits a tie for first place.
 */
export function QuizPub({ all, data, onChange }: { all: QuizQuestion[]; data: QuizData; onChange: (c: (d: QuizData) => QuizData) => void }) {
  const [teams, setTeams] = useState<string | null>(null)
  const [rounds, setRounds] = useState(4)
  const [perRound, setPerRound] = useState(8)
  const [cats, setCats] = useState<string[]>([])
  const [joker, setJokerOn] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null)
  const stage = useRef<HTMLDivElement>(null)

  const p = data.pub
  const setPub = (change: (q: PubQuiz) => PubQuiz) => onChange((d) => (d.pub ? { ...d, pub: change(d.pub) } : d))

  if (!p) {
    const teamText = teams ?? data.lastTeams.join('\n')
    const list = teamText.split('\n').map((t) => t.trim()).filter(Boolean)
    const keys = categoryKeys(all)
    function start() {
      try {
        const quiz = createPubQuiz(createId('quiz'), { teams: list, rounds, perRound, cats, joker }, all, data.estimates?.length ? data.estimates : ESTIMATES, Math.random, Date.now())
        onChange((d) => ({ ...d, pub: quiz, lastTeams: quiz.teams }))
        setTeams(null)
        setError('')
      } catch (e) {
        setError(e instanceof QuizError ? e.message : 'Das ging nicht.')
      }
    }
    return (
      <section className="flex flex-col gap-3 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <b className="text-lg text-white">Kantinenquiz vorbereiten</b>
        <p className="text-sm text-slate-300">
          Wie ein Kneipenquiz: Du zeigst die Fragen am Fernseher oder Beamer, die Teams schreiben ihren Buchstaben (A–D) auf Zettel. Nach jeder Runde löst du auf und tippst an, wer richtig lag. Danach kommt der Zwischenstand.
        </p>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          Teams (eines pro Zeile)
          <textarea className={`${inputClass} py-1`} rows={4} placeholder={'Kabinenfüchse\nAbseitsfalle\nDie Wadlbeißer'} value={teamText} onChange={(ev) => setTeams(ev.target.value)} />
        </label>
        <div className="flex flex-wrap items-center gap-1 text-sm text-slate-300">
          <span className="mr-1">Runden</span>
          {[2, 3, 4, 5, 6].map((n) => (
            <button key={n} type="button" className={toggleButtonClass(rounds === n)} onClick={() => setRounds(n)}>
              {n}
            </button>
          ))}
          <span className="ml-3 mr-1">Fragen je Runde</span>
          {[5, 8, 10].map((n) => (
            <button key={n} type="button" className={toggleButtonClass(perRound === n)} onClick={() => setPerRound(n)}>
              {n}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm text-slate-300">Thema je Runde in dieser Reihenfolge (keins gewählt = jede Runde gemischt)</span>
          <div className="flex flex-wrap gap-1">
            {keys.map((k) => {
              const at = cats.indexOf(k)
              return (
                <button key={k} type="button" className={toggleButtonClass(at >= 0)} onClick={() => setCats((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]))}>
                  {at >= 0 ? `${at + 1}. ` : ''}
                  {catName(k)}
                </button>
              )
            })}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={joker} onChange={(ev) => setJokerOn(ev.target.checked)} />
          🃏 Joker: Jedes Team setzt ihn auf eine Runde – dort zählen die Punkte doppelt
        </label>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button type="button" className={`${buttonClass} self-start bg-emerald-700 hover:bg-emerald-600`} disabled={list.length === 0} onClick={start}>
          ▶ Quiz starten
        </button>
      </section>
    )
  }

  const { round, index, phase } = p.step
  const r = p.rounds[round]
  const q = r.questions[index]
  const marked = p.marks[q?.id] ?? []
  const isFirst = round === 0 && index === 0 && phase === 'ask'
  const tied = phase === 'final' ? tiedForFirst(p) : []

  function fullscreen() {
    const el = stage.current
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void el.requestFullscreen?.().catch(() => undefined)
  }

  const table = (upTo: number) => {
    const rows = pubTable(p, upTo)
    return (
      <table className="w-full text-base text-slate-100">
        <thead>
          <tr className="text-left text-xs text-slate-400">
            <th className="px-2 py-1">Platz</th>
            <th className="px-2 py-1">Team</th>
            {p.rounds.slice(0, upTo + 1).map((_, i) => (
              <th key={i} className="px-2 py-1 text-right">
                R{i + 1}
              </th>
            ))}
            <th className="px-2 py-1 text-right">Gesamt</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.team} className="border-t border-slate-800">
              <td className="px-2 py-1 font-bold">{row.place === 1 ? '🥇' : row.place === 2 ? '🥈' : row.place === 3 ? '🥉' : `${row.place}.`}</td>
              <td className="px-2 py-1 font-semibold">{row.name}</td>
              {row.perRound.slice(0, upTo + 1).map((n, i) => (
                <td key={i} className="px-2 py-1 text-right">
                  {n}
                  {p.joker && p.jokers[row.team] === i ? ' 🃏' : ''}
                </td>
              ))}
              <td className="px-2 py-1 text-right text-lg font-bold text-emerald-300">{row.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
        <b className="text-white">
          Runde {round + 1} / {p.rounds.length}: {r.name}
        </b>
        <span>{phase === 'ask' ? `Frage ${index + 1} / ${r.questions.length}` : phase === 'reveal' ? `Auflösung ${index + 1} / ${r.questions.length}` : phase === 'table' ? 'Zwischenstand' : 'Endstand'}</span>
        <span className="ml-auto flex flex-wrap gap-1">
          <button type="button" className={buttonClass} onClick={fullscreen} title="Für Fernseher oder Beamer">
            ⛶ Vollbild
          </button>
          <button type="button" className={buttonClass} onClick={() => setMessage({ title: 'Lösungsblatt (nur für dich)', text: answerKey(p) })}>
            📄 Lösungsblatt
          </button>
          <button type="button" className={buttonClass} onClick={() => window.confirm('Quiz beenden? Der Stand wird gelöscht.') && onChange((d) => ({ ...d, pub: null }))}>
            Quiz beenden
          </button>
        </span>
      </div>

      <div ref={stage} className="flex min-h-[50vh] flex-col gap-4 rounded-lg border border-slate-700 bg-slate-950 p-4 [&:fullscreen]:justify-center [&:fullscreen]:p-10">
        {(phase === 'ask' || phase === 'reveal') && q && (
          <>
            <div className="text-sm uppercase tracking-wide text-emerald-400">
              Runde {round + 1} · {r.name} · Frage {index + 1}
              {phase === 'reveal' ? ' · Auflösung' : ''}
            </div>
            <p className="text-2xl font-bold text-white sm:text-4xl">{q.q}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {q.options.map((o, i) => (
                <div
                  key={i}
                  className={`flex items-center gap-3 rounded-lg border-2 px-4 py-3 text-xl sm:text-2xl ${
                    phase === 'reveal' ? (i === q.right ? 'border-emerald-400 bg-emerald-700 text-white' : 'border-slate-800 text-slate-500') : 'border-slate-600 bg-slate-900 text-slate-100'
                  }`}
                >
                  <b className="text-emerald-300">{LETTERS[i]}</b>
                  {o}
                </div>
              ))}
            </div>
          </>
        )}
        {phase === 'table' && (
          <>
            <div className="text-2xl font-bold text-white">Zwischenstand nach Runde {round + 1}</div>
            {table(round)}
          </>
        )}
        {phase === 'final' && (
          <>
            <div className="text-3xl font-bold text-amber-300">🏆 Endstand</div>
            {table(p.rounds.length - 1)}
            {tied.length > 1 && p.estimate && (
              <div className="flex flex-col gap-2 rounded-lg border border-amber-500 p-3">
                <b className="text-lg text-amber-200">Gleichstand an der Spitze – Schätzfrage:</b>
                <p className="text-xl text-white">{p.estimate.q}</p>
                {tied.every((t) => p.guesses[t] !== undefined) && <p className="text-lg text-emerald-300">Richtig: {p.estimate.value}</p>}
              </div>
            )}
          </>
        )}
      </div>

      {phase === 'reveal' && q && (
        <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
          <span className="text-sm text-slate-300">
            Wer hatte <b className="text-emerald-300">{LETTERS[q.right]}</b>? Antippen:
          </span>
          <div className="flex flex-wrap gap-1">
            {p.teams.map((t, i) => (
              <button key={i} type="button" className={toggleButtonClass(marked.includes(i))} onClick={() => setPub((x) => toggleMark(x, q.id, i))}>
                {marked.includes(i) ? '✔ ' : ''}
                {t}
              </button>
            ))}
          </div>
        </section>
      )}

      {p.joker && (phase === 'table' || (phase === 'ask' && index === 0)) && (
        <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
          <span className="text-sm text-slate-300">🃏 Joker (verdoppelt eine Runde) – vor der Runde ansagen lassen:</span>
          <div className="grid gap-1 sm:grid-cols-2">
            {p.teams.map((t, i) => (
              <label key={i} className="flex items-center gap-2 text-sm text-slate-200">
                <span className="w-40 truncate">{t}</span>
                <select
                  className={inputClass}
                  value={p.jokers[i] ?? ''}
                  onChange={(ev) => setPub((x) => setJoker(x, i, ev.target.value === '' ? null : Number(ev.target.value)))}
                >
                  <option value="">noch nicht gesetzt</option>
                  {p.rounds.map((rr, ri) => (
                    <option key={ri} value={ri}>
                      Runde {ri + 1}: {rr.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </section>
      )}

      {phase === 'final' && tied.length > 1 && p.estimate && (
        <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
          <span className="text-sm text-slate-300">Schätzungen eintragen (am nächsten dran gewinnt):</span>
          {tied.map((t) => (
            <label key={t} className="flex items-center gap-2 text-sm text-slate-200">
              <span className="w-40 truncate">{p.teams[t]}</span>
              <input
                className={inputClass}
                inputMode="numeric"
                value={p.guesses[t] ?? ''}
                onChange={(ev) => {
                  const v = ev.target.value.replace(/[^\d-]/g, '')
                  setPub((x) => {
                    const guesses = { ...x.guesses }
                    if (v === '' || v === '-') delete guesses[t]
                    else guesses[t] = Number(v)
                    return { ...x, guesses }
                  })
                }}
              />
            </label>
          ))}
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} disabled={isFirst} onClick={() => setPub((x) => ({ ...x, step: prevStep(x) }))}>
          ‹ Zurück
        </button>
        {phase !== 'final' ? (
          <button type="button" className={`${buttonClass} ml-auto bg-emerald-700 px-6 text-base hover:bg-emerald-600`} onClick={() => setPub((x) => ({ ...x, step: nextStep(x) }))}>
            {phase === 'ask' && index + 1 === r.questions.length
              ? 'Zur Auflösung ›'
              : phase === 'reveal' && index + 1 === r.questions.length
                ? 'Zwischenstand ›'
                : phase === 'table'
                  ? round + 1 < p.rounds.length
                    ? `Runde ${round + 2} ›`
                    : 'Endstand ›'
                  : 'Weiter ›'}
          </button>
        ) : (
          <button type="button" className={`${buttonClass} ml-auto`} onClick={() => setMessage({ title: 'Ergebnis teilen', text: pubText(p) })}>
            📤 Ergebnis teilen
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-300">{error}</p>}
      {message && <MessageDialog title={message.title} initial={message.text} onClose={() => setMessage(null)} />}
    </div>
  )
}
