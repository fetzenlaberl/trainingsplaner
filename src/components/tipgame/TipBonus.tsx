import { useState } from 'react'
import { createId } from '../../teams/match'
import { BONUS_PRESETS, bonusHits, bonusOpen, createBonus, MAX_BONUS, MAX_BONUS_POINTS, withBonus, withBonusTip, withoutBonus, type BonusQuestion } from '../../tipgame/tipBonus'
import type { TipGame } from '../../tipgame/tipGame'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'

const clock = () => Date.now()
function todayText(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** "Sondertipps": questions for the whole season, the players' answers and the right answer. */
export function TipBonus({ game, onChange }: { game: TipGame; onChange: (g: TipGame) => void }) {
  const [today] = useState(todayText)
  const [preset, setPreset] = useState('')
  const list = game.bonus ?? []

  function add() {
    const p = BONUS_PRESETS[Number(preset)]
    onChange(withBonus(game, createBonus(createId('tb'), p?.question ?? 'Neue Frage', p?.points ?? 5), clock()))
    setPreset('')
  }

  const set = (q: BonusQuestion, change: Partial<BonusQuestion>) => onChange(withBonus(game, { ...q, ...change }, clock()))
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
        <p className="min-w-56 flex-1 text-sm text-slate-300">
          Fragen für die ganze Saison – z. B. Meister, Absteiger, Torschützenkönig. Jede richtige Antwort bringt die Punkte der Frage (mehrere Antworten mit „;“ trennen); sie zählen in der Rangliste mit, sobald die richtige Antwort eingetragen ist.
        </p>
        <select className={inputClass} aria-label="Vorlage für die Frage" value={preset} onChange={(e) => setPreset(e.target.value)}>
          <option value="">Eigene Frage</option>
          {BONUS_PRESETS.map((p, i) => (
            <option key={p.question} value={i}>
              {p.question}
            </option>
          ))}
        </select>
        <button type="button" className={buttonClass} disabled={list.length >= MAX_BONUS} onClick={add}>
          + Frage
        </button>
      </div>
      <datalist id="tip-bonus-teams">
        {game.teams.map((t) => (
          <option key={t.id} value={t.name} />
        ))}
      </datalist>
      {list.length === 0 && <p className="text-sm text-slate-400">Noch keine Sondertipps.</p>}
      {game.players.length === 0 && list.length > 0 && <p className="text-sm text-slate-400">Noch keine Mitspieler – unter „Einstellungen“ eintragen.</p>}
      {list.map((q) => {
        const open = bonusOpen(q, today)
        const tipped = game.players.filter((p) => q.tips[p.id]).length
        return (
          <section key={q.id} aria-label={`Sondertipp ${q.question}`} className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs text-slate-400">
                Frage
                <input className={inputClass} maxLength={120} value={q.question} onChange={(e) => set(q, { question: e.target.value })} />
              </label>
              <label className="flex w-20 flex-col gap-1 text-xs text-slate-400">
                Punkte
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_BONUS_POINTS}
                  className={inputClass}
                  value={q.points}
                  onChange={(e) => set(q, { points: Math.min(MAX_BONUS_POINTS, Math.max(1, Math.round(Number(e.target.value) || 1))) })}
                />
              </label>
              <label className="flex w-40 flex-col gap-1 text-xs text-slate-400">
                Tippen bis
                <input type="date" className={inputClass} value={q.until} onChange={(e) => set(q, { until: e.target.value })} />
              </label>
              <button
                type="button"
                className={dangerButtonClass}
                aria-label={`Frage ${q.question} löschen`}
                onClick={() => {
                  if (tipped && !window.confirm(`„${q.question}“ mit ${tipped} Tipps löschen?`)) return
                  onChange(withoutBonus(game, q.id, clock()))
                }}
              >
                🗑
              </button>
            </div>
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              Richtige Antwort (mehrere mit ; trennen – leer, solange offen)
              <input className={`${inputClass} border-emerald-800`} list="tip-bonus-teams" maxLength={120} value={q.answer} placeholder="noch offen" onChange={(e) => set(q, { answer: e.target.value })} />
            </label>
            <p className="text-xs text-slate-400">
              {tipped} von {game.players.length} getippt
              {q.until && (open ? ` · Tipps bis ${q.until.split('-').reverse().join('.')}` : ' · Tippzeit vorbei')}
            </p>
            {game.players.length > 0 && (
              <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                {game.players.map((p) => {
                  const tip = q.tips[p.id] ?? ''
                  const hits = bonusHits(q, tip)
                  return (
                    <li key={p.id} className="flex items-center gap-2 text-sm text-slate-200">
                      <span className="w-28 shrink-0 truncate">{p.name}</span>
                      <input
                        className={`${inputClass} h-10 min-w-0 flex-1`}
                        list="tip-bonus-teams"
                        aria-label={`Tipp von ${p.name}: ${q.question}`}
                        maxLength={120}
                        value={tip}
                        onChange={(e) => onChange(withBonusTip(game, q.id, p.id, e.target.value, clock()))}
                      />
                      <span className={`w-12 shrink-0 rounded px-1 text-center text-xs font-semibold tabular-nums ${hits ? 'bg-emerald-700 text-white' : hits === 0 && tip ? 'bg-slate-800 text-slate-400' : 'text-slate-600'}`}>
                        {hits ? `+${hits * q.points}` : hits === 0 && tip ? '0' : ''}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
