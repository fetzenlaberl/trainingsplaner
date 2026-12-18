import { TipExpertSeason } from './TipExpert'
import { TipExpertTable } from './TipExpertTable'
import { useState } from 'react'
import { rankingMessage } from '../../tipgame/tipFormat'
import { MessageDialog } from '../MessageDialog'
import { buttonClass, inputClass } from '../ui'
import { downloadTipCsv, exportTipPdf } from '../../tipgame/tipExport'
import { competitions, leagueTable, mainCompetition, maxMatchPoints, ranking, type TableMode, type TipGame } from '../../tipgame/tipGame'
import { TeamName } from './TipParts'
import { TipDayImage } from './TipDayImage'

const num = 'px-2 py-1.5 text-right tabular-nums'
const head = 'px-2 pb-1.5 text-right font-semibold'

/** Ranking of the fellow players. */
export function TipRanking({ game }: { game: TipGame }) {
  const rows = ranking(game)
  const hasBonus = !!game.bonus?.some((q) => q.answer.trim())
  const hasDuel = !!game.expert?.bonus
  const finished = game.days.reduce((n, d) => n + d.matches.filter((m) => m.result).length, 0)
  const [message, setMessage] = useState(false)
  const [image, setImage] = useState(false)
  const lastDay = [...game.days].reverse().find((d) => d.matches.some((m) => m.result))
  if (game.players.length === 0) return <p className="text-sm text-slate-400">Noch keine Mitspieler – unter „Einstellungen“ eintragen.</p>
  return (
    <div className="flex flex-col gap-2">
      {game.prizes?.trim() && (
        <p className="rounded-xl border border-amber-700/40 bg-amber-900/20 px-3 py-2 text-sm whitespace-pre-line text-amber-100">
          🎁 {game.prizes.trim()}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={buttonClass} onClick={() => setMessage(true)} title="Rangliste und letzten Spieltag als Nachricht an die Gruppe">
          💬 Rangliste senden
        </button>
        {game.days.length > 0 && (
          <button type="button" className={buttonClass} onClick={() => setImage(true)} title="Letzten Spieltag mit Gesamtwertung als Bild für die Gruppe">
            🖼 Als Bild
          </button>
        )}
        <button
          type="button"
          className={buttonClass}
          title="Rangliste, Tabelle und alle Spieltage mit den Tipps"
          onClick={() =>
            exportTipPdf(game).catch((err) => {
              console.error(err)
              window.alert('Das PDF konnte nicht erstellt werden.')
            })
          }
        >
          PDF
        </button>
        <button type="button" className={buttonClass} onClick={() => downloadTipCsv(game)} title="Rangliste und alle Tipps für Excel">
          CSV (Excel)
        </button>
      </div>
      {message && <MessageDialog title="Rangliste an die Gruppe" initial={rankingMessage(game, lastDay)} onClose={() => setMessage(false)} />}
      {image && <TipDayImage game={game} dayId={(lastDay ?? game.days[0]).id} onClose={() => setImage(false)} />}
      <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900 p-2">
        <table className="w-full text-sm text-slate-200">
          <thead className="text-xs text-slate-400">
            <tr>
              <th className={head}>Platz</th>
              <th className="px-2 pb-1.5 text-left font-semibold">Mitspieler</th>
              <th className={head}>Punkte</th>
              <th className={head} title="Getippte Spiele mit Ergebnis">Tipps</th>
              <th className={head} title="Richtige Tendenz (Sieg/Unentschieden/Niederlage)">Tendenz</th>
              <th className={head} title="Genau richtiges Ergebnis">Volltreffer</th>
              <th className={head} title="Richtige Tendenz in Prozent der getippten Spiele">Quote</th>
              <th className={head} title="Spieltage mit mindestens einem Tipp">Spieltage</th>
              <th className={head} title="Spieltage mit den meisten Punkten (auch geteilt)">🏅</th>
              {hasBonus && (
                <th className={head} title="Punkte aus Sondertipps (in den Punkten enthalten)">
                  Sonder
                </th>
              )}
              {hasDuel && (
                <th className={head} title="Bonus für Spieltage, an denen der Experte geschlagen wurde (in den Punkten enthalten)">
                  🎓
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.playerId} className="border-t border-slate-800">
                <td className={`${num} font-semibold ${r.rank === 1 && r.points > 0 ? 'text-amber-300' : 'text-slate-400'}`}>{rows[i - 1]?.rank === r.rank ? '' : `${r.rank}.`}</td>
                <td className="px-2 py-1.5 whitespace-nowrap">
                  {r.rank === 1 && r.points > 0 && <span className="mr-1">👑</span>}
                  {r.name}
                </td>
                <td className={`${num} font-bold text-white`}>{r.points}</td>
                <td className={num}>{r.tipped}</td>
                <td className={num}>{r.tendencies}</td>
                <td className={num}>{r.exact}</td>
                <td className={num}>{r.quote === null ? '–' : `${r.quote} %`}</td>
                <td className={num}>{r.daysTipped}</td>
                <td className={`${num} text-amber-300`}>{r.dayWins || ''}</td>
                {hasBonus && <td className={num}>{r.bonus || ''}</td>}
                {hasDuel && <td className={num}>{r.duel || ''}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">
        {finished} Spiele mit Ergebnis. Punkte je Spiel: richtige Tendenz {game.rules.tendency}
        {game.rules.homeGoals ? `, dazu Heimtore richtig +${game.rules.homeGoals}` : ''}
        {game.rules.awayGoals ? `, Gasttore richtig +${game.rules.awayGoals}` : ''}
        {game.rules.difference ? `, Tordifferenz richtig +${game.rules.difference}` : ''} (höchstens {maxMatchPoints(game.rules)}). Bei gleichen Punkten entscheiden Volltreffer, dann die Tendenzen.
      </p>
      <TipExpertSeason game={game} />
      <TipExpertTable games={[game]} season />
    </div>
  )
}

const MODES: { key: TableMode; name: string }[] = [
  { key: 'all', name: 'Gesamt' },
  { key: 'home', name: 'Heim' },
  { key: 'away', name: 'Auswärts' },
]

/** League table from the entered results. */
export function TipLeagueTable({ game }: { game: TipGame }) {
  const [mode, setMode] = useState<TableMode>('all')
  const list = competitions(game)
  const [chosen, setChosen] = useState<string | null>(null)
  // default: the game's league (league-specific game), else all matches
  const competition = chosen === null ? mainCompetition(game) : chosen === '*' ? undefined : chosen
  const rows = leagueTable(game, mode, competition)
  const team = (id: string) => game.teams.find((t) => t.id === id)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
      {list.length > 1 && (
        <select className={inputClass} aria-label="Wettbewerb" value={competition ?? '*'} onChange={(e) => setChosen(e.target.value)}>
          <option value="*">Alle Spiele</option>
          {list.map((c) => (
            <option key={c} value={c}>
              {c || 'ohne Wettbewerb'}
            </option>
          ))}
        </select>
      )}
      <div role="group" aria-label="Tabelle" className="flex w-fit gap-1 rounded-lg bg-slate-800 p-1">
        {MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            aria-pressed={mode === m.key}
            onClick={() => setMode(m.key)}
            className={`min-h-8 rounded-md px-3 text-sm ${mode === m.key ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
          >
            {m.name}
          </button>
        ))}
      </div>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">Noch keine Spiele angelegt.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900 p-2">
          <table className="w-full text-sm text-slate-200">
            <thead className="text-xs text-slate-400">
              <tr>
                <th className={head}>#</th>
                <th className="px-2 pb-1.5 text-left font-semibold">Mannschaft</th>
                <th className={head}>Sp.</th>
                <th className={head}>S</th>
                <th className={head}>U</th>
                <th className={head}>N</th>
                <th className={head}>Tore</th>
                <th className={head}>Diff.</th>
                <th className={head}>Punkte</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const diff = r.goalsFor - r.goalsAgainst
                return (
                  <tr key={r.teamId} className="border-t border-slate-800">
                    <td className={`${num} text-slate-400`}>{rows[i - 1]?.rank === r.rank ? '' : `${r.rank}.`}</td>
                    <td className="max-w-56 px-2 py-1.5">
                      <TeamName team={team(r.teamId)} />
                    </td>
                    <td className={num}>{r.played}</td>
                    <td className={num}>{r.won}</td>
                    <td className={num}>{r.drawn}</td>
                    <td className={num}>{r.lost}</td>
                    <td className={num}>
                      {r.goalsFor}:{r.goalsAgainst}
                    </td>
                    <td className={num}>{diff > 0 ? `+${diff}` : diff}</td>
                    <td className={`${num} font-bold text-white`}>{r.points}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-slate-500">Aus den eingetragenen Ergebnissen: Sieg 3, Unentschieden 1 Punkt; bei Gleichstand zählen Tordifferenz, dann geschossene Tore.</p>
    </div>
  )
}
