import { useState } from 'react'
import { createId } from '../../teams/match'
import { applySchedule, parseSchedule, type ParsedSchedule } from '../../tipgame/scheduleImport'
import { findTeam, maxMatchPoints, MAX_POINTS_RULE, shortName, TEAM_COLORS, teamInUse, withoutPlayer, type TipGame, type TipRules } from '../../tipgame/tipGame'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'
import { TeamBadge } from './TipParts'

const clock = () => Date.now()

function todayText(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const RULE_FIELDS: { key: keyof TipRules; name: string; hint: string }[] = [
  { key: 'tendency', name: 'Richtige Tendenz', hint: 'Sieg, Unentschieden oder Niederlage richtig' },
  { key: 'homeGoals', name: 'Heimtore richtig', hint: 'zusätzlich, nur mit richtiger Tendenz' },
  { key: 'awayGoals', name: 'Gasttore richtig', hint: 'zusätzlich, nur mit richtiger Tendenz' },
  { key: 'difference', name: 'Tordifferenz richtig', hint: 'zusätzlich, nur mit richtiger Tendenz' },
]

/** Name, points, teams, fellow players and the fixture list import of a tip game. */
export function TipSettings({ game, onChange, onDelete }: { game: TipGame; onChange: (g: TipGame) => void; onDelete: () => void }) {
  const [teamName, setTeamName] = useState('')
  const [playerName, setPlayerName] = useState('')
  const [scheduleText, setScheduleText] = useState('')
  const [preview, setPreview] = useState<ParsedSchedule | null>(null)
  const change = (values: Partial<TipGame>) => onChange({ ...game, ...values, updatedAt: clock() })

  function addTeam() {
    const name = teamName.trim()
    if (!name || findTeam(game, name)) return
    change({ teams: [...game.teams, { id: createId('tt'), name: name.slice(0, 80), short: shortName(name), color: TEAM_COLORS[game.teams.length % TEAM_COLORS.length] }] })
    setTeamName('')
  }

  function addPlayers() {
    // Several names at once: one per line or separated by commas
    const names = playerName
      .split(/[\n,;]/)
      .map((n) => n.trim().slice(0, 80))
      .filter((n) => n && !game.players.some((p) => p.name.toLocaleLowerCase('de') === n.toLocaleLowerCase('de')))
    if (!names.length) return
    change({ players: [...game.players, ...[...new Set(names)].map((name) => ({ id: createId('tp'), name }))] })
    setPlayerName('')
  }

  const box = 'flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3'
  return (
    <div className="flex flex-col gap-3">
      <section aria-label="Allgemein" className={box}>
        <div className="flex flex-wrap gap-2">
          <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs text-slate-400">
            Name des Tippspiels
            <input className={inputClass} value={game.name} maxLength={80} onChange={(e) => change({ name: e.target.value })} />
          </label>
          <label className="flex w-36 flex-col gap-1 text-xs text-slate-400">
            Saison
            <input className={inputClass} value={game.season} maxLength={40} placeholder="z. B. 2026/27" onChange={(e) => change({ season: e.target.value })} />
          </label>
        </div>
      </section>

      <section aria-label="Preise und Saisonende" className={box}>
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          🎁 Preise (steht über der Rangliste und im PDF)
          <textarea className={`${inputClass} min-h-16 py-2 text-sm`} maxLength={2000} value={game.prizes ?? ''} placeholder="z. B. 1. Platz: Trikot, 2. Platz: Kinokarten …" onChange={(e) => change({ prizes: e.target.value })} />
        </label>
        <label className="flex min-h-10 items-center gap-2 text-sm text-slate-200">
          <input
            type="checkbox"
            className="h-5 w-5 accent-emerald-500"
            checked={game.closed === true}
            onChange={(e) => {
              const next = { ...game, updatedAt: clock() }
              if (e.target.checked) next.closed = true
              else delete next.closed
              onChange(next)
            }}
          />
          Saison abgeschlossen – die drei Besten kommen in die Hall of Fame
        </label>
      </section>

      <section aria-label="Punkte" className={box}>
        <h3 className="text-sm font-semibold text-white">Punkte je Spiel</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {RULE_FIELDS.map((f) => (
            <label key={f.key} className="flex items-center gap-2 text-sm text-slate-200">
              <input
                type="number"
                min={0}
                max={MAX_POINTS_RULE}
                className={`${inputClass} w-16 text-center`}
                value={game.rules[f.key]}
                onChange={(e) => {
                  const n = Math.min(MAX_POINTS_RULE, Math.max(0, Math.floor(Number(e.target.value) || 0)))
                  change({ rules: { ...game.rules, [f.key]: n } })
                }}
              />
              <span>
                {f.name}
                <span className="block text-xs text-slate-500">{f.hint}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="text-xs text-slate-500">Höchstens {maxMatchPoints(game.rules)} Punkte pro Spiel. Wer die Tendenz nicht trifft, bekommt 0 Punkte. Änderungen rechnen alle Spieltage neu.</p>
      </section>

      <section aria-label="Mannschaften" className={box}>
        <h3 className="text-sm font-semibold text-white">Mannschaften ({game.teams.length})</h3>
        <ul className="flex flex-col divide-y divide-slate-800">
          {game.teams.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-2 py-1.5">
              <TeamBadge team={t} />
              <input className={`${inputClass} min-w-40 flex-1`} aria-label="Name" value={t.name} maxLength={80} onChange={(e) => change({ teams: game.teams.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)) })} />
              <input
                className={`${inputClass} w-20 text-center uppercase`}
                aria-label="Kürzel"
                title="Kürzel im Wappen (bis 4 Zeichen)"
                value={t.short}
                maxLength={4}
                onChange={(e) => change({ teams: game.teams.map((x) => (x.id === t.id ? { ...x, short: e.target.value.toLocaleUpperCase('de') } : x)) })}
              />
              <input type="color" aria-label="Farbe" className="h-10 w-12 cursor-pointer rounded-md border border-slate-600 bg-slate-800" value={t.color} onChange={(e) => change({ teams: game.teams.map((x) => (x.id === t.id ? { ...x, color: e.target.value } : x)) })} />
              <button
                type="button"
                className={dangerButtonClass}
                aria-label={`${t.name} löschen`}
                disabled={teamInUse(game, t.id)}
                title={teamInUse(game, t.id) ? 'Spielt in einem Spiel mit – erst das Spiel löschen' : 'Löschen'}
                onClick={() => change({ teams: game.teams.filter((x) => x.id !== t.id) })}
              >
                🗑
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <input className={`${inputClass} min-w-48 flex-1`} placeholder="Neue Mannschaft" aria-label="Neue Mannschaft" value={teamName} maxLength={80} onChange={(e) => setTeamName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTeam()} />
          <button type="button" className={buttonClass} disabled={!teamName.trim() || !!findTeam(game, teamName)} onClick={addTeam}>
            + Mannschaft
          </button>
        </div>
      </section>

      <section aria-label="Mitspieler" className={box}>
        <h3 className="text-sm font-semibold text-white">Mitspieler ({game.players.length})</h3>
        <ul className="flex flex-col divide-y divide-slate-800">
          {game.players.map((p) => (
            <li key={p.id} className="flex items-center gap-2 py-1.5">
              <input className={`${inputClass} flex-1`} aria-label="Name" value={p.name} maxLength={80} onChange={(e) => change({ players: game.players.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)) })} />
              <button
                type="button"
                className={dangerButtonClass}
                aria-label={`${p.name} löschen`}
                onClick={() => {
                  if (!window.confirm(`${p.name} mit allen Tipps löschen?`)) return
                  onChange(withoutPlayer(game, p.id, clock()))
                }}
              >
                🗑
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <input
            className={`${inputClass} min-w-48 flex-1`}
            placeholder="Name (mehrere mit Komma trennen)"
            aria-label="Neue Mitspieler"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addPlayers()}
          />
          <button type="button" className={buttonClass} disabled={!playerName.trim()} onClick={addPlayers}>
            + Mitspieler
          </button>
        </div>
        <p className="text-xs text-slate-500">Nur Spitznamen oder Vornamen – keine Kontaktdaten nötig. Alles bleibt auf diesem Gerät.</p>
      </section>

      <section aria-label="Spielplan einfügen" className={box}>
        <h3 className="text-sm font-semibold text-white">Spielplan einfügen</h3>
        <p className="text-xs text-slate-400">
          Text von einer Webseite, aus einem PDF oder einer Nachricht einfügen: Zeilen wie „1. Spieltag“ beginnen einen Spieltag, Zeilen wie „Sa 12.09. 15:30 SV Alpha - FC Beta“ werden Spiele (ein Ergebnis wie „2:1“ wird übernommen). Auch CSV mit Spalten Spieltag; Datum; Zeit; Heim; Gast; Ergebnis. Neue Mannschaften werden angelegt.
        </p>
        <textarea
          className={`${inputClass} min-h-32 py-2 font-mono text-xs`}
          aria-label="Spielplan"
          value={scheduleText}
          onChange={(e) => {
            setScheduleText(e.target.value)
            setPreview(null)
          }}
          placeholder={'1. Spieltag\nSa 12.09. 15:30 SV Alpha - FC Beta\nSo 13.09. 10:30 Union Gamma - Neustadt'}
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass} disabled={!scheduleText.trim()} onClick={() => setPreview(parseSchedule(scheduleText, game, todayText()))}>
            Vorschau
          </button>
          {preview && preview.days.length > 0 && (
            <button
              type="button"
              className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`}
              onClick={() => {
                onChange(applySchedule(game, preview, clock(), createId))
                setPreview(null)
                setScheduleText('')
              }}
            >
              Übernehmen ({preview.days.reduce((n, d) => n + d.matches.length, 0)} Spiele)
            </button>
          )}
        </div>
        {preview && (
          <div className="rounded-lg bg-slate-800/60 p-2 text-sm text-slate-200">
            {preview.days.length === 0 && <p className="text-amber-300">Keine Spiele erkannt.</p>}
            {preview.days.map((d) => (
              <div key={d.name} className="mb-1">
                <p className="font-semibold">
                  {d.name}
                  {game.days.some((x) => x.name === d.name) && <span className="ml-1 text-xs font-normal text-slate-400">(gibt es schon – Spiele werden angehängt)</span>}
                </p>
                <ul className="ml-3 text-xs text-slate-300">
                  {d.matches.map((m, i) => (
                    <li key={i}>
                      {m.date && `${m.date.split('-').reverse().join('.')} `}
                      {m.time && `${m.time} `}
                      {m.home} – {m.away}
                      {m.result && ` ${m.result.home}:${m.result.away}`}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {preview.newTeams.length > 0 && <p className="text-xs text-emerald-300">Neue Mannschaften: {preview.newTeams.join(', ')}</p>}
            {preview.unread.length > 0 && <p className="text-xs text-amber-300">Nicht verstanden ({preview.unread.length}): {preview.unread.slice(0, 5).join(' · ')}</p>}
          </div>
        )}
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          className={dangerButtonClass}
          onClick={() => {
            if (window.confirm(`Tippspiel „${game.name}“ mit allen Spieltagen und Tipps löschen?`)) onDelete()
          }}
        >
          🗑 Tippspiel löschen
        </button>
      </div>
    </div>
  )
}
