import { useState } from 'react'
import { createId } from '../../teams/match'
import { competitions, findTeam, maxMatchPoints, MAX_COMPETITION, MAX_POINTS_RULE, shortName, TEAM_COLORS, teamInUse, withCompetitionColor, withoutPlayer, type TipGame, type TipRules, type TipTeam } from '../../tipgame/tipGame'
import { BADGE_STYLES, DEFAULT_PICK, maxPickFromData, PICK_CHOICES } from '../../tipgame/badges'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'
import { CompetitionChip, TeamBadge } from './TipParts'
import { TipExpertSettings } from './TipExpert'
import { TipLeagues } from './TipLeagues'
import { TipScheduleImport } from './TipScheduleImport'
import { useTipLeagues } from './useTipLeagues'

const clock = () => Date.now()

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
  const [scheduleNotice, setScheduleNotice] = useState<string | null>(null)
  const [leagues] = useTipLeagues()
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
  const previewTeams: TipTeam[] = game.teams.length >= 2 ? game.teams.slice(0, 2) : [
    { id: 'p1', name: 'Heim', short: 'HEI', color: TEAM_COLORS[0] },
    { id: 'p2', name: 'Gast', short: 'GAS', color: TEAM_COLORS[1] },
  ]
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
          <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-slate-400">
            Liga (ligaspezifisches Tippspiel)
            <input
              className={inputClass}
              list="tip-league-names"
              value={game.league ?? ''}
              maxLength={MAX_COMPETITION}
              placeholder="leer = frei: nationale und internationale Spiele"
              onChange={(e) => {
                const next = { ...game, updatedAt: clock() }
                if (e.target.value.trim()) next.league = e.target.value
                else delete next.league
                onChange(next)
              }}
            />
            <datalist id="tip-league-names">
              {leagues.map((l) => (
                <option key={l.id} value={l.name} />
              ))}
            </datalist>
          </label>
        </div>
      </section>

      <section aria-label="Darstellung und Spiele je Runde" className={box}>
        <h3 className="text-sm font-semibold text-white">Wappen oder Ball</h3>
        <p className="text-xs text-slate-500">Was neben den Mannschaften steht – überall im Tippspiel und bei den Mitspielern online. Die Fetzenlaberl-Logos und die farbigen Bälle bekommen die Vereinsfarbe oder eine Farbe für alle; die Bälle zeichnet die App selbst nach dem typischen Aussehen ihrer Zeit.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Wappen oder Ball">
          {BADGE_STYLES.map((st) => {
            const on = (game.badges ?? 'crest') === st.key
            return (
              <button
                key={st.key}
                type="button"
                role="radio"
                aria-checked={on}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-center text-xs ${on ? 'border-emerald-500 bg-emerald-950 text-white' : 'border-slate-700 bg-slate-800 text-slate-300'}`}
                onClick={() => {
                  const next = { ...game, updatedAt: clock() }
                  if (st.key === 'crest') delete next.badges
                  else next.badges = st.key
                  onChange(next)
                }}
              >
                <span className="flex gap-1">
                  {previewTeams.map((t) => (
                    <TeamBadge key={t.id} team={t} size={26} style={st.key} tint={game.badgeTint} />
                  ))}
                </span>
                {st.name}
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200" role="radiogroup" aria-label="Farbe der Logos und Bälle">
          Farbe:
          <label className="flex min-h-10 items-center gap-2">
            <input
              type="radio"
              className="h-5 w-5 accent-emerald-500"
              checked={!game.badgeTint}
              onChange={() => {
                const next = { ...game, updatedAt: clock() }
                delete next.badgeTint
                onChange(next)
              }}
            />
            Vereinsfarben
          </label>
          <label className="flex min-h-10 items-center gap-2">
            <input type="radio" className="h-5 w-5 accent-emerald-500" checked={!!game.badgeTint} onChange={() => change({ badgeTint: '#111827' })} />
            Eine Farbe für alle
          </label>
          {game.badgeTint && (
            <input type="color" aria-label="Farbe für alle" className="h-10 w-12 cursor-pointer rounded-md border border-slate-600 bg-slate-800" value={game.badgeTint} onChange={(e) => change({ badgeTint: e.target.value })} />
          )}
        </div>
        <label className="flex flex-wrap items-center gap-2 text-sm text-slate-200">
          Spiele je Tipprunde aus „Spiele der Woche“: höchstens
          <select
            className={`${inputClass} w-20`}
            aria-label="Höchstens Spiele je Tipprunde"
            value={game.maxPick ?? DEFAULT_PICK}
            onChange={(e) => {
              const next = { ...game, updatedAt: clock() }
              const n = maxPickFromData(Number(e.target.value))
              if (n) next.maxPick = n
              else delete next.maxPick
              onChange(next)
            }}
          >
            {PICK_CHOICES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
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
        <label className="flex min-h-10 items-center gap-2 text-sm text-slate-200">
          <input
            type="checkbox"
            className="h-5 w-5 accent-amber-500"
            checked={game.jokerOn === true}
            onChange={(e) => {
              const next = { ...game, updatedAt: clock() }
              if (e.target.checked) next.jokerOn = true
              else delete next.jokerOn
              onChange(next)
            }}
          />
          🃏 Joker – jeder Mitspieler darf je Spieltag ein Spiel doppelt zählen lassen (auch im Tippschein)
        </label>
      </section>

      {competitions(game).some(Boolean) && (
        <section aria-label="Farben der Wettbewerbe" className={box}>
          <h3 className="text-sm font-semibold text-white">Farben der Wettbewerbe</h3>
          <p className="text-xs text-slate-500">Die Spiele jedes Wettbewerbs bekommen einen farbigen Streifen und ihr Etikett diese Farbe – auch bei den Mitspielern online.</p>
          <ul className="flex flex-col gap-2">
            {competitions(game).map((c) => {
              const current = game.colors?.[c]
              return (
                <li key={c || '-'} className="flex flex-wrap items-center gap-2">
                  <span className="w-40 min-w-0">{c ? <CompetitionChip name={c} color={current} /> : <span className="text-sm text-slate-400">Ohne Wettbewerb</span>}</span>
                  <span className="flex flex-wrap gap-1" role="radiogroup" aria-label={`Farbe für ${c || 'Spiele ohne Wettbewerb'}`}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={!current}
                      aria-label="Keine Farbe"
                      className={`h-8 w-8 rounded-full border-2 bg-slate-800 text-xs text-slate-400 ${!current ? 'border-white' : 'border-slate-600'}`}
                      onClick={() => onChange(withCompetitionColor(game, c, null, clock()))}
                    >
                      –
                    </button>
                    {TEAM_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        role="radio"
                        aria-checked={current === color}
                        aria-label={`Farbe ${color}`}
                        className={`h-8 w-8 rounded-full border-2 ${current === color ? 'border-white' : 'border-transparent'}`}
                        style={{ background: color }}
                        onClick={() => onChange(withCompetitionColor(game, c, color, clock()))}
                      />
                    ))}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <TipExpertSettings game={game} onChange={onChange} />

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
              <input
                className={`${inputClass} w-32`}
                aria-label={`Liga von ${t.name}`}
                title="Liga der Mannschaft (optional)"
                placeholder="Liga"
                list="tip-league-names"
                value={t.league ?? ''}
                maxLength={MAX_COMPETITION}
                onChange={(e) =>
                  change({
                    teams: game.teams.map((x) => {
                      if (x.id !== t.id) return x
                      const n: TipTeam = { ...x, league: e.target.value }
                      if (!e.target.value.trim()) delete n.league
                      return n
                    }),
                  })
                }
              />
              <input
                className={`${inputClass} w-28`}
                aria-label={`Land von ${t.name}`}
                title="Land (für internationale Spiele, optional)"
                placeholder="Land"
                value={t.country ?? ''}
                maxLength={40}
                onChange={(e) =>
                  change({
                    teams: game.teams.map((x) => {
                      if (x.id !== t.id) return x
                      const n: TipTeam = { ...x, country: e.target.value }
                      if (!e.target.value.trim()) delete n.country
                      return n
                    }),
                  })
                }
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

      <TipLeagues game={game} onChange={onChange} />

      <section aria-label="Spielplan einfügen" className={box}>
        <h3 className="text-sm font-semibold text-white">Spielplan / Spieltage importieren</h3>
        <TipScheduleImport
          game={game}
          knownCompetitions={leagues.map((l) => l.name)}
          onApply={(g, summary) => {
            onChange(g)
            setScheduleNotice(summary)
          }}
        />
        {scheduleNotice && (
          <p role="status" className="text-sm text-emerald-300">
            {scheduleNotice}
          </p>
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
