import { useEffect, useMemo, useState } from 'react'
import { createId } from '../../teams/match'
import { APP_TZ, COMPETITIONS, tipWeek, zonedParts, type Fixture } from '../../tipgame/fixtureSources'
import { addFixtures, fetchFixtures, fixtureDays, groupFixtures, localKickoff, matchOfFixture, MAX_PICK, MIN_PICK, type FixtureLoad } from '../../tipgame/fixtures'
import { kickoffText, type TipDay, type TipGame } from '../../tipgame/tipGame'
import { buttonClass, inputClass, toggleButtonClass } from '../ui'
import { Shell } from './TipDialogs'

const PRIMARY = buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600')
const COMPS_KEY = 'trainingsplaner.tipFixtureComps'

function loadComps(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(COMPS_KEY) ?? 'null')
    if (Array.isArray(v)) return v.filter((k): k is string => typeof k === 'string' && COMPETITIONS.some((c) => c.key === k))
  } catch {
    // ignore
  }
  return COMPETITIONS.map((c) => c.key)
}

/** "15.12." on the clock in Vienna */
const dayText = (ms: number) => {
  const [, m, d] = zonedParts(ms, APP_TZ).date.split('-')
  return `${d}.${m}.`
}

/** First week to show: the next one when the current one ends within a day and a half (e.g. on Monday). */
function startOffset(now: number): number {
  return tipWeek(now).to - now < 36 * 3600000 ? 1 : 0
}

/**
 * "🌍 Profi-Spiele der Woche": all matches of the big competitions from Tuesday 04:00 to Tuesday 04:00,
 * grouped by competition; tick 3 to 10 of them and they go into a match day of the tip game.
 */
export function TipFixturesDialog({ game, day, onApply, onClose }: { game: TipGame; day: TipDay | undefined; onApply: (g: TipGame, summary: string, dayId: string) => void; onClose: () => void }) {
  const [now] = useState(Date.now)
  const [offset, setOffset] = useState(() => startOffset(now))
  const week = useMemo(() => tipWeek(now, offset), [now, offset])
  // what was loaded for which week (offset)
  const [loaded, setLoaded] = useState<{ offset: number; load: FixtureLoad | null; error: boolean } | null>(null)
  const load = loaded?.offset === offset ? loaded.load : null
  const error = loaded?.offset === offset && loaded.error
  const [comps, setComps] = useState<string[]>(loadComps)
  const [chosen, setChosen] = useState<string[]>([])
  /** Only the matches of this day (Vienna date), null = all days */
  const [onlyDay, setOnlyDay] = useState<string | null>(null)
  const weekName = `Tipprunde ${dayText(week.from)}–${dayText(week.to - 86400000)}`
  const [target, setTarget] = useState<string>(day && day.matches.length === 0 ? day.id : 'new')
  const [customName, setCustomName] = useState<string | null>(null)
  const newName = customName ?? weekName

  useEffect(() => {
    let alive = true
    fetchFixtures(week.from, week.to)
      .then((l) => alive && setLoaded({ offset, load: l, error: false }))
      .catch((err) => {
        console.error(err)
        if (alive) setLoaded({ offset, load: null, error: true })
      })
    return () => {
      alive = false
    }
  }, [week, offset])

  function goWeek(next: number) {
    setOffset(next)
    setChosen([])
    setCustomName(null)
    setOnlyDay(null)
  }

  const playable = (load?.fixtures ?? []).filter((f) => f.status !== 'postponed')
  const days = fixtureDays(playable.filter((f) => comps.includes(f.comp)))
  const day0 = days.some((d) => d.date === onlyDay) ? onlyDay : null
  const groups = groupFixtures(day0 ? playable.filter((f) => localKickoff(f).date === day0) : playable)
  const shown = groups.filter((g) => comps.includes(g.key))
  const byId = new Map((load?.fixtures ?? []).map((f) => [f.id, f]))
  const targetDay = target === 'new' ? undefined : game.days.find((d) => d.id === target)
  const total = (targetDay?.matches.length ?? 0) + chosen.length
  const full = chosen.length >= MAX_PICK

  function toggleComp(key: string) {
    const next = comps.includes(key) ? comps.filter((k) => k !== key) : [...comps, key]
    setComps(next)
    localStorage.setItem(COMPS_KEY, JSON.stringify(next))
  }

  function toggle(f: Fixture) {
    setChosen((c) => (c.includes(f.id) ? c.filter((id) => id !== f.id) : c.length >= MAX_PICK ? c : [...c, f.id]))
  }

  function apply() {
    const picked = chosen.map((id) => byId.get(id)).filter((f): f is Fixture => !!f)
    const res = addFixtures(game, targetDay ? { dayId: targetDay.id } : { newDayName: newName.trim() || weekName }, picked, Date.now(), createId)
    const dayId = targetDay?.id ?? res.game.days.at(-1)!.id
    onApply(res.game, `${res.added} Spiel${res.added === 1 ? '' : 'e'} übernommen${res.newTeams.length ? `, neue Mannschaften: ${res.newTeams.join(', ')}` : ''}.`, dayId)
  }

  const sourceNames = [...new Set(Object.values(load?.sources ?? {}))]
  return (
    <Shell title="🌍 Profi-Spiele der Woche" onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} aria-label="Woche davor" onClick={() => goWeek(offset - 1)} disabled={offset <= -4}>
          ‹
        </button>
        <span className="min-w-52 text-center text-sm font-semibold text-white">
          Di {dayText(week.from)} 04:00 – Di {dayText(week.to)} 04:00
        </span>
        <button type="button" className={buttonClass} aria-label="Woche danach" onClick={() => goWeek(offset + 1)} disabled={offset >= 3}>
          ›
        </button>
      </div>
      <div className="flex flex-wrap gap-1" aria-label="Wettbewerbe">
        {COMPETITIONS.map((c) => (
          <button key={c.key} type="button" className={`${toggleButtonClass(comps.includes(c.key))} h-8 px-2 text-xs`} aria-pressed={comps.includes(c.key)} onClick={() => toggleComp(c.key)}>
            {c.name}
            {load && <span className="ml-1 text-slate-400">{groups.find((g) => g.key === c.key)?.fixtures.length ?? 0}</span>}
          </button>
        ))}
      </div>

      {days.length > 0 && (
        <div className="flex flex-wrap gap-1" aria-label="Tage">
          <button type="button" className={`${toggleButtonClass(day0 === null)} h-8 px-2 text-xs`} aria-pressed={day0 === null} onClick={() => setOnlyDay(null)}>
            Alle Tage
          </button>
          {days.map((d) => (
            <button key={d.date} type="button" className={`${toggleButtonClass(day0 === d.date)} h-8 px-2 text-xs`} aria-pressed={day0 === d.date} onClick={() => setOnlyDay(day0 === d.date ? null : d.date)}>
              {d.label}
              <span className="ml-1 text-slate-400">{d.count}</span>
            </button>
          ))}
        </div>
      )}

      {!load && !error && <p className="text-sm text-slate-400">Spiele werden geladen …</p>}
      {error && <p className="text-sm text-red-300">Die Spiele konnten nicht geladen werden. Bist du online?</p>}
      {load && shown.length === 0 && <p className="text-sm text-slate-400">{day0 ? 'An diesem Tag' : 'In dieser Woche'} keine Spiele in den gewählten Wettbewerben.</p>}

      <div className="flex flex-col gap-3">
        {shown.map((g) => (
          <section key={g.key} aria-label={g.name}>
            <h3 className="mb-1 text-sm font-semibold text-white">
              {g.name} <span className="font-normal text-slate-400">({g.fixtures.length})</span>
            </h3>
            <ul className="divide-y divide-slate-800 rounded-lg bg-slate-800/50">
              {g.fixtures.map((f) => {
                const inGame = !!matchOfFixture(game, f)
                const on = chosen.includes(f.id)
                return (
                  <li key={f.id}>
                    <label className={`flex items-center gap-2 px-2 py-1.5 text-sm ${inGame ? 'text-slate-500' : 'cursor-pointer text-slate-100'}`}>
                      <input type="checkbox" className="h-5 w-5 shrink-0" checked={on || inGame} disabled={inGame || (!on && full)} onChange={() => toggle(f)} />
                      <span className="w-24 shrink-0 text-xs tabular-nums text-slate-400">{kickoffText(localKickoff(f))}</span>
                      <span className="min-w-0 flex-1">
                        {f.home} – {f.away}
                        {f.result && <span className="ml-1 text-slate-400">{`${f.result.home}:${f.result.away}`}</span>}
                      </span>
                      {inGame && <span className="text-xs">✓ schon im Tippspiel</span>}
                    </label>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>

      {load && (
        <div className="sticky -bottom-5 -mx-5 -mb-5 flex flex-col gap-2 border-t border-slate-700 bg-slate-900 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
            <label className="flex items-center gap-2">
              In
              <select className={`${inputClass} min-w-40`} value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Spieltag">
                <option value="new">Neuer Spieltag</option>
                {game.days.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.matches.length} Spiele)
                  </option>
                ))}
              </select>
            </label>
            {target === 'new' && <input className={`${inputClass} min-w-0 flex-1`} aria-label="Name des neuen Spieltags" maxLength={80} value={newName} onChange={(e) => setCustomName(e.target.value)} />}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`flex-1 text-sm ${chosen.length > 0 && total < MIN_PICK ? 'text-amber-300' : 'text-slate-400'}`}>
              {chosen.length} von höchstens {MAX_PICK} gewählt
              {chosen.length > 0 && total < MIN_PICK && ` – eine Tipprunde braucht mindestens ${MIN_PICK} Spiele`}
            </span>
            <button type="button" className={PRIMARY} disabled={chosen.length === 0 || total < MIN_PICK} onClick={apply}>
              Übernehmen ({chosen.length})
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            Quelle: {sourceNames.length ? sourceNames.join(', ') : '–'}
            {load.fetchedAt && `, Stand ${new Date(load.fetchedAt).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })}`}. Ergebnisse holt „🔄 Ergebnisse holen“ später von selbst.
          </p>
        </div>
      )}
    </Shell>
  )
}
