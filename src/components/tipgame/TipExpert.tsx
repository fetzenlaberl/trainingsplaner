import { useState } from 'react'
import { calculatedExpertName, calculatedTip, dayDuel, EXPERT_NAME, expertNameOf, expertSeason, expertTotal, MAX_EXPERT_BONUS, withCalculatedTips, withExpertDayName, withExpertOn, withExpertSettings, withExpertTip } from '../../tipgame/tipExpert'
import { started, tipPoints, type TipDay, type TipGame } from '../../tipgame/tipGame'
import { pointsClass } from '../../tipgame/tipFormat'
import { buttonClass, inputClass } from '../ui'
import { ScoreInput, TeamBadge } from './TipParts'

const clock = () => Date.now()

/** Settings: switch the expert on, name and bonus points. */
export function TipExpertSettings({ game, onChange }: { game: TipGame; onChange: (g: TipGame) => void }) {
  const expert = game.expert
  return (
    <section aria-label="Expertentipp" className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <h3 className="text-sm font-semibold text-white">🎓 Expertentipp</h3>
      <label className="flex min-h-10 items-center gap-2 text-sm text-slate-200">
        <input type="checkbox" className="h-5 w-5 accent-amber-500" checked={!!expert} onChange={(e) => {
            const tips = Object.keys(expert?.tips ?? {}).length
            if (!e.target.checked && tips && !window.confirm(`Experten ausschalten? Seine ${tips} Tipps werden gelöscht und fehlen dann auch in der Experten-Tabelle der Hall of Fame. (Oben „↶ Rückgängig“ holt sie zurück, solange die Seite offen ist.)`)) return
            onChange(withExpertOn(game, e.target.checked, clock()))
          }} />
        Gegen einen Experten tippen – jede Runde zeigt, wer ihn geschlagen hat
      </label>
      {expert && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200">
          <label className="flex items-center gap-2">
            Name für die ganze Saison
            <input className={`${inputClass} w-44`} maxLength={40} value={expert.name} placeholder={EXPERT_NAME} onChange={(e) => onChange(withExpertSettings(game, { name: e.target.value }, clock()))} onBlur={(e) => !e.target.value.trim() && onChange(withExpertSettings(game, { name: EXPERT_NAME }, clock()))} />
          </label>
          <label className="flex items-center gap-2">
            Bonus je geschlagener Runde
            <input
              type="number"
              min={0}
              max={MAX_EXPERT_BONUS}
              className={`${inputClass} w-16 text-center`}
              value={expert.bonus ?? 0}
              onChange={(e) => onChange(withExpertSettings(game, { bonus: Math.min(MAX_EXPERT_BONUS, Math.max(0, Math.floor(Number(e.target.value) || 0))) }, clock()))}
            />
            Punkte
          </label>
        </div>
      )}
      {expert && game.days.some((d) => d.matches.some((m) => expert.tips[m.id])) && (
        <div className="text-sm text-slate-200">
          <p className="mb-1 text-xs font-semibold text-slate-400">Experte je Spieltag</p>
          <ul className="flex flex-col gap-0.5">
            {game.days
              .filter((d) => d.matches.some((m) => expert.tips[m.id]))
              .map((d) => (
                <li key={d.id}>
                  <span className="text-slate-400">{d.name}:</span> {expertNameOf(game, d)}
                  {!expert.days?.[d.id] && expert.name === EXPERT_NAME ? <span className="text-xs text-slate-500"> (berechnet)</span> : null}
                </li>
              ))}
          </ul>
          <p className="mt-1 text-xs text-slate-500">Jede Woche kann ein anderer Experte tippen: Wer über den Expertenlink abschickt, steht hier mit seinem Namen. Von Hand änderst du den Namen beim Spieltag im Kasten „Experte dieser Woche“. Der Name oben gilt nur für Spieltage ohne eigenen Experten.</p>
        </div>
      )}
      <p className="text-xs text-slate-500">
        Die Tipps des Experten trägst du bei jedem Spieltag ein – z. B. von einem TV-Experten – oder lässt sie mit „🧮 Ausrechnen“ aus den bisherigen Ergebnissen berechnen. Der Experte steht nicht in der Rangliste. Online sehen die Mitspieler seinen Tipp erst ab Anstoß.
      </p>
    </section>
  )
}

/** Day panel: the expert's tips with the calculator. */
export function TipExpertTips({ game, day, now, onChange }: { game: TipGame; day: TipDay; now: string; onChange: (g: TipGame, separate?: boolean) => void }) {
  const [notice, setNotice] = useState<string | null>(null)
  const expert = game.expert
  if (!expert || day.matches.length === 0) return null
  const team = (id: string) => game.teams.find((t) => t.id === id)
  const open = day.matches.filter((m) => !expert.tips[m.id] && !started(m, now)).length
  const name = expertNameOf(game, day)
  return (
    <section aria-label={`Tipp von ${name}`} className="rounded-xl border border-amber-700/60 bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 px-3 py-2">
        <h3 className="text-sm font-semibold text-white">
          🎓 Tipp von {name}
          <span className="ml-2 text-xs font-normal text-slate-400">
            {day.matches.filter((m) => expert.tips[m.id]).length}/{day.matches.length}
          </span>
        </h3>
        <button
          type="button"
          className={buttonClass}
          disabled={open === 0}
          title="Füllt die leeren Tipps noch nicht angepfiffener Spiele aus den Ergebnissen im Tippspiel (Tore geschossen und kassiert, Heimvorteil)"
          onClick={() => {
            const { game: next, count } = withCalculatedTips(game, day, (m) => !started(m, now), clock())
            onChange(next, true)
            setNotice(`${count} ${count === 1 ? 'Tipp' : 'Tipps'} ausgerechnet – du kannst sie noch ändern.`)
          }}
        >
          🧮 Ausrechnen
        </button>
      </div>
      <label className="flex flex-wrap items-center gap-2 px-3 pt-2 text-xs text-slate-300">
        Experte dieser Woche
        <input
          key={`${day.id}:${expert.days?.[day.id] ?? ''}`}
          className={`${inputClass} w-48`}
          maxLength={40}
          defaultValue={expert.days?.[day.id] ?? ''}
          placeholder={expert.name !== EXPERT_NAME ? expert.name : calculatedExpertName(game, day)}
          title="Jede Woche kann ein anderer Experte tippen. Ohne Namen zählt der berechnete Tipp als „Experte_Datum“ in der Experten-Tabelle."
          onBlur={(e) => e.target.value.trim() !== (expert.days?.[day.id] ?? '') && onChange(withExpertDayName(game, day.id, e.target.value, clock()))}
        />
      </label>
      {notice && (
        <p role="status" className="px-3 pt-2 text-sm text-emerald-300">
          {notice}
        </p>
      )}
      <ul className="flex flex-col divide-y divide-slate-800 px-3 py-1">
        {day.matches.map((m) => {
          const tip = expert.tips[m.id]
          const p = tip && m.result ? tipPoints(game.rules, tip, m.result) : null
          return (
            <li key={m.id} className="flex flex-wrap items-center gap-2 py-1.5 text-sm text-slate-200">
              <span className="flex min-w-0 flex-1 items-center gap-1.5">
                <TeamBadge team={team(m.home)} size={20} />
                <span className="truncate">
                  {team(m.home)?.name} – {team(m.away)?.name}
                </span>
                <TeamBadge team={team(m.away)} size={20} />
              </span>
              {!tip && !m.result && (
                <button type="button" className="text-xs text-slate-400 underline" title="Nur dieses Spiel ausrechnen" onClick={() => onChange(withExpertTip(game, m.id, calculatedTip(game, m), clock()))}>
                  🧮
                </button>
              )}
              <ScoreInput autoNext label={`Tipp ${name}: ${team(m.home)?.name} gegen ${team(m.away)?.name}`} value={tip} onChange={(s) => onChange(withExpertTip(game, m.id, s, clock()))} />
              <span className={`w-12 rounded px-1 text-center text-xs font-semibold tabular-nums ${p ? pointsClass(p.points, p.exact, p.tendency) : 'text-slate-600'}`}>{p ? `${p.points} P.` : ''}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const OUTCOME = { won: '✅', draw: '🤝', lost: '❌' } as const

/** Under the day overview: who beat the expert on this day. */
export function TipExpertDuel({ game, day }: { game: TipGame; day: TipDay }) {
  const duel = dayDuel(game, day)
  if (!game.expert || !duel) return null
  const names = (o: 'won' | 'draw' | 'lost') =>
    game.players
      .filter((p) => duel.players[p.id]?.outcome === o)
      .map((p) => p.name)
      .join(', ')
  const won = names('won')
  const draw = names('draw')
  const lost = names('lost')
  return (
    <p className="mt-2 rounded-lg bg-slate-800/70 px-2 py-1.5 text-sm text-slate-200">
      🎓 <b>{expertNameOf(game, day)}</b> hat {duel.expertPoints} Punkte{duel.finished ? '' : ' (bisher)'}.{' '}
      {won && <span>{OUTCOME.won} geschlagen: {won}. </span>}
      {draw && <span>{OUTCOME.draw} gleich: {draw}. </span>}
      {lost && <span>{OUTCOME.lost} verloren: {lost}.</span>}
      {game.expert.bonus && duel.finished && won ? <span className="text-amber-300"> +{game.expert.bonus} Bonus für jeden Sieg.</span> : null}
    </p>
  )
}

/** Ranking tab: the season against the expert. */
export function TipExpertSeason({ game }: { game: TipGame }) {
  if (!game.expert) return null
  const rows = expertSeason(game)
  return (
    <section aria-label={`Gegen ${game.expert.name}`} className="rounded-xl border border-amber-700/60 bg-slate-900 p-3">
      <h3 className="mb-2 text-sm font-semibold text-white">
        🎓 Gegen {game.expert.name}
        <span className="ml-2 text-xs font-normal text-slate-400">{game.expert.name} hat bisher {expertTotal(game)} Punkte</span>
      </h3>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">Noch kein Spieltag fertig – sobald alle Ergebnisse eines Spieltags da sind, steht hier, wer {game.expert.name} wie oft geschlagen hat.</p>
      ) : (
        <table className="text-sm text-slate-200">
          <thead>
            <tr className="text-xs text-slate-400">
              <th className="px-2 pb-1 text-left">Mitspieler</th>
              <th className="px-2 pb-1" title="Runden mit mehr Punkten als der Experte">
                {OUTCOME.won} geschlagen
              </th>
              <th className="px-2 pb-1">{OUTCOME.draw} gleich</th>
              <th className="px-2 pb-1">{OUTCOME.lost} verloren</th>
              {game.expert.bonus ? <th className="px-2 pb-1">Bonus</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.playerId}>
                <td className="border-t border-slate-800 px-2 py-1">{r.name}</td>
                <td className="border-t border-slate-800 px-2 py-1 text-center font-bold tabular-nums">
                  {r.won} von {r.won + r.draw + r.lost}
                </td>
                <td className="border-t border-slate-800 px-2 py-1 text-center tabular-nums">{r.draw}</td>
                <td className="border-t border-slate-800 px-2 py-1 text-center tabular-nums">{r.lost}</td>
                {game.expert?.bonus ? <td className="border-t border-slate-800 px-2 py-1 text-center tabular-nums">+{r.won * game.expert.bonus}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-2 text-xs text-slate-500">Es zählen nur fertige Spieltage. Geschlagen = mehr Punkte als {game.expert.name} an diesem Spieltag (Joker zählt mit).</p>
    </section>
  )
}
