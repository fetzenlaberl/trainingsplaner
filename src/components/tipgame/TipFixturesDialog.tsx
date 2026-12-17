import { useEffect, useMemo, useState } from 'react'
import { amateurFixtures, fixturesFromSchedule, loadAmateur, saveAmateur, withLeague, type AmateurLeague } from '../../tipgame/amateurFixtures'
import { fileText, parseSchedule } from '../../tipgame/scheduleImport'
import { createId } from '../../teams/match'
import { APP_TZ, COMPETITIONS, tipWeek, zonedParts, type Fixture } from '../../tipgame/fixtureSources'
import { addFixtures, fetchFixtures, fixtureDays, groupFixtures, localKickoff, matchOfFixture, MIN_PICK, type FixtureLoad } from '../../tipgame/fixtures'
import { DEFAULT_PICK, maxPickFromData, PICK_CHOICES, type PickChoice } from '../../tipgame/badges'
import { kickoffText, type TipDay, type TipGame } from '../../tipgame/tipGame'
import { buttonClass, inputClass, toggleButtonClass } from '../ui'
import { Shell } from './TipDialogs'

const PRIMARY = buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600')
const COMPS_KEY = 'trainingsplaner.tipFixtureComps'
/** Leagues hidden in the amateur window (new leagues are shown) */
const HIDDEN_AMATEUR_KEY = 'trainingsplaner.tipAmateurHidden'

function loadHidden(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(HIDDEN_AMATEUR_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : []
  } catch {
    return []
  }
}

const todayText = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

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
 * grouped by competition; tick 3 to 10, 12 or 15 of them (`game.maxPick`) and they go into a match day of the tip game.
 * `amateur`: "⚽ NÖFV-Spiele der Woche" – the same from fixture lists pasted per league (amateurFixtures.ts).
 */
export function TipFixturesDialog({ game, day, amateur = false, onApply, onClose }: { game: TipGame; day: TipDay | undefined; amateur?: boolean; onApply: (g: TipGame, summary: string, dayId: string) => void; onClose: () => void }) {
  const [leagues, setLeagues] = useState<AmateurLeague[]>(loadAmateur)
  const [hidden, setHidden] = useState<string[]>(loadHidden)
  const [pasting, setPasting] = useState(() => amateur && loadAmateur().length === 0)
  const [now] = useState(Date.now)
  const [offset, setOffset] = useState(() => startOffset(now))
  const week = useMemo(() => tipWeek(now, offset), [now, offset])
  // what was loaded for which week (offset)
  const [loaded, setLoaded] = useState<{ offset: number; load: FixtureLoad | null; error: boolean } | null>(null)
  const amateurLoad = useMemo<FixtureLoad | null>(() => (amateur ? { fixtures: amateurFixtures(leagues, week.from, week.to), sources: {}, fetchedAt: '' } : null), [amateur, leagues, week])
  const load = amateur ? amateurLoad : loaded?.offset === offset ? loaded.load : null
  const error = !amateur && loaded?.offset === offset && loaded.error
  const [comps, setComps] = useState<string[]>(loadComps)
  const [chosen, setChosen] = useState<string[]>([])
  /** Most matches per round (10, 12 or 15), kept at the tip game on "Übernehmen" */
  const [maxPick, setMaxPick] = useState<PickChoice>(game.maxPick ?? DEFAULT_PICK)
  /** Only the matches of this day (Vienna date), null = all days */
  const [onlyDay, setOnlyDay] = useState<string | null>(null)
  const weekName = `Tipprunde ${dayText(week.from)}–${dayText(week.to - 86400000)}`
  const [target, setTarget] = useState<string>(day && day.matches.length === 0 ? day.id : 'new')
  const [customName, setCustomName] = useState<string | null>(null)
  const newName = customName ?? weekName

  useEffect(() => {
    if (amateur) return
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
  }, [week, offset, amateur])

  function goWeek(next: number) {
    setOffset(next)
    setChosen([])
    setCustomName(null)
    setOnlyDay(null)
  }

  const playable = (load?.fixtures ?? []).filter((f) => f.status !== 'postponed')
  const isOn = (key: string) => (amateur ? !hidden.includes(key) : comps.includes(key))
  const days = fixtureDays(playable.filter((f) => isOn(f.comp)))
  const day0 = days.some((d) => d.date === onlyDay) ? onlyDay : null
  const groups = groupFixtures(day0 ? playable.filter((f) => localKickoff(f).date === day0) : playable)
  const shown = groups.filter((g) => isOn(g.key))
  const chips = amateur ? leagues.map((l) => ({ key: l.name, name: l.name })) : COMPETITIONS
  const byId = new Map((load?.fixtures ?? []).map((f) => [f.id, f]))
  const targetDay = target === 'new' ? undefined : game.days.find((d) => d.id === target)
  const total = (targetDay?.matches.length ?? 0) + chosen.length
  const full = chosen.length >= maxPick

  function toggleComp(key: string) {
    if (amateur) {
      const next = hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key]
      setHidden(next)
      localStorage.setItem(HIDDEN_AMATEUR_KEY, JSON.stringify(next))
      return
    }
    const next = comps.includes(key) ? comps.filter((k) => k !== key) : [...comps, key]
    setComps(next)
    localStorage.setItem(COMPS_KEY, JSON.stringify(next))
  }

  function toggle(f: Fixture) {
    setChosen((c) => (c.includes(f.id) ? c.filter((id) => id !== f.id) : c.length >= maxPick ? c : [...c, f.id]))
  }

  function apply() {
    const picked = chosen.map((id) => byId.get(id)).filter((f): f is Fixture => !!f)
    const withPick = { ...game }
    if (maxPick !== DEFAULT_PICK) withPick.maxPick = maxPick as 12 | 15
    else delete withPick.maxPick
    const res = addFixtures(withPick, targetDay ? { dayId: targetDay.id } : { newDayName: newName.trim() || weekName }, picked, Date.now(), createId)
    const dayId = targetDay?.id ?? res.game.days.at(-1)!.id
    onApply(res.game, `${res.added} Spiel${res.added === 1 ? '' : 'e'} übernommen${res.newTeams.length ? `, neue Mannschaften: ${res.newTeams.join(', ')}` : ''}.`, dayId)
  }

  const sourceNames = [...new Set(Object.values(load?.sources ?? {}))]
  return (
    <Shell title={amateur ? '⚽ NÖFV-Spiele der Woche' : '🌍 Profi-Spiele der Woche'} onClose={onClose} wide>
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
        {chips.map((c) => (
          <button key={c.key} type="button" className={`${toggleButtonClass(isOn(c.key))} h-8 px-2 text-xs`} aria-pressed={isOn(c.key)} onClick={() => toggleComp(c.key)}>
            {c.name}
            {load && <span className="ml-1 text-slate-400">{groups.find((g) => g.key === c.key)?.fixtures.length ?? 0}</span>}
          </button>
        ))}
      </div>

      {amateur && (
        <AmateurLeagues
          leagues={leagues}
          open={pasting}
          onOpen={setPasting}
          onChange={(next) => {
            setLeagues(next)
            saveAmateur(next)
          }}
        />
      )}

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
      {load && shown.length === 0 && (!amateur || leagues.length > 0) && <p className="text-sm text-slate-400">{day0 ? 'An diesem Tag' : 'In dieser Woche'} keine Spiele in den gewählten Wettbewerben.</p>}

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
              {chosen.length} von höchstens{' '}
              <select
                className="rounded border border-slate-600 bg-slate-800 px-1 text-slate-100"
                aria-label="Höchstens Spiele je Tipprunde"
                value={maxPick}
                onChange={(e) => {
                  const n = (maxPickFromData(Number(e.target.value)) ?? DEFAULT_PICK) as PickChoice
                  setMaxPick(n)
                  setChosen((c) => c.slice(0, n))
                }}
              >
                {PICK_CHOICES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>{' '}
              gewählt
              {chosen.length > 0 && total < MIN_PICK && ` – eine Tipprunde braucht mindestens ${MIN_PICK} Spiele`}
            </span>
            <button type="button" className={PRIMARY} disabled={chosen.length === 0 || total < MIN_PICK} onClick={apply}>
              Übernehmen ({chosen.length})
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            {amateur ? (
              'Quelle: deine eingefügten Spielpläne (nur auf diesem Gerät). Ergebnisse: den Spielplan mit Ergebnissen neu einfügen und „🔄 Ergebnisse holen“, oder „📥 Ergebnisse einlesen“.'
            ) : (
              <>
                Quelle: {sourceNames.length ? sourceNames.join(', ') : '–'}
                {load.fetchedAt && `, Stand ${new Date(load.fetchedAt).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })}`}. Ergebnisse holt „🔄 Ergebnisse holen“ später von selbst.
              </>
            )}
          </p>
        </div>
      )}
    </Shell>
  )
}

/** Pasted fixture lists per league: list with number of matches, paste a new one or replace one. */
function AmateurLeagues({ leagues, open, onOpen, onChange }: { leagues: AmateurLeague[]; open: boolean; onOpen: (open: boolean) => void; onChange: (leagues: AmateurLeague[]) => void }) {
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const parsed = useMemo(() => (text.trim() ? parseSchedule(text, { teams: [], days: [] }, todayText(), name) : null), [text, name])
  const fixtures = parsed && name.trim() ? fixturesFromSchedule(parsed, name) : []
  const withoutDate = parsed ? parsed.days.flatMap((d) => d.matches).filter((m) => !m.date).length : 0
  const exists = leagues.some((l) => l.name.toLocaleLowerCase('de') === name.trim().toLocaleLowerCase('de'))

  async function readFile(file: File) {
    setError(null)
    try {
      setText(await fileText(file))
      if (!name.trim()) setName(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 60))
    } catch (err) {
      console.error(err)
      setError('Die Datei konnte nicht gelesen werden.')
    }
  }

  return (
    <section aria-label="Eigene Spielpläne" className="rounded-lg bg-slate-800/50 p-2 text-sm text-slate-300">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex-1 text-xs text-slate-400">
          {leagues.length ? `${leagues.length} Liga${leagues.length === 1 ? '' : 'en'} gespeichert` : 'Noch keine Spielpläne – füge den Spielplan einer Liga ein (Saison oder Runde).'}
        </span>
        <button type="button" className={`${toggleButtonClass(open)} h-8 px-2 text-xs`} aria-pressed={open} onClick={() => onOpen(!open)}>
          ＋ Spielplan einfügen
        </button>
      </div>
      {open && (
        <div className="mt-2 flex flex-col gap-2">
          <p className="text-xs text-slate-400">
            Auf oefb.at bzw. in der ÖFB-App die Liga öffnen → Spielplan → alles markieren und kopieren (oder als PDF speichern). Zeilen wie „Sa 14.03. 15:00 SC Mautern – USC Grafenwörth“ werden erkannt, ein Ergebnis wie „2:1“ wird übernommen. Dieselbe Liga noch einmal einfügen ersetzt ihren Spielplan.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input className={`${inputClass} min-w-48 flex-1`} list="amateur-leagues" maxLength={60} placeholder="Liga, z. B. 1. Klasse Nordwest" aria-label="Liga" value={name} onChange={(e) => setName(e.target.value)} />
            <datalist id="amateur-leagues">
              {leagues.map((l) => (
                <option key={l.name} value={l.name} />
              ))}
            </datalist>
            <label className={`${buttonClass} cursor-pointer`}>
              📄 Datei (PDF/CSV/Text)
              <input
                type="file"
                accept=".csv,.txt,.pdf,text/csv,text/plain,application/pdf"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void readFile(f)
                  e.target.value = ''
                }}
              />
            </label>
          </div>
          <textarea className={`${inputClass} min-h-28 py-2 font-mono text-xs`} aria-label="Spielplan" placeholder={'Sa 14.03. 15:00 SC Mautern - USC Grafenwörth\nSo 15.03. 16:00 SV Gföhl - FC Krems'} value={text} onChange={(e) => setText(e.target.value)} />
          {error && <p className="text-sm text-red-300">{error}</p>}
          {parsed && (
            <p className="text-xs text-slate-400">
              {fixtures.length} Spiele erkannt
              {withoutDate > 0 && `, ${withoutDate} ohne Datum (bleiben weg)`}
              {parsed.unread.length > 0 && `, ${parsed.unread.length} Zeilen nicht verstanden`}
              {!name.trim() && ' – bitte noch die Liga eintragen'}
            </p>
          )}
          <div>
            <button
              type="button"
              className={PRIMARY}
              disabled={!name.trim() || fixtures.length === 0}
              onClick={() => {
                onChange(withLeague(leagues, name, fixtures, Date.now()))
                setText('')
                setName('')
                onOpen(false)
              }}
            >
              {exists ? 'Spielplan ersetzen' : 'Spielplan speichern'} ({fixtures.length})
            </button>
          </div>
        </div>
      )}
      {leagues.length > 0 && open && (
        <ul className="mt-2 divide-y divide-slate-700/60 text-xs">
          {leagues.map((l) => (
            <li key={l.name} className="flex items-center gap-2 py-1">
              <span className="flex-1">
                {l.name} <span className="text-slate-500">· {l.fixtures.length} Spiele · eingefügt {new Date(l.savedAt).toLocaleDateString('de-AT')}</span>
              </span>
              <button
                type="button"
                className="rounded px-2 py-1 text-slate-400 hover:bg-red-800 hover:text-white"
                aria-label={`Spielplan ${l.name} löschen`}
                onClick={() => window.confirm(`Spielplan „${l.name}“ löschen? Spiele, die schon im Tippspiel stehen, bleiben.`) && onChange(leagues.filter((x) => x !== l))}
              >
                🗑
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
