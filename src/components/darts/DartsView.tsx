import { useEffect, useRef, useState } from 'react'
import { useCloudRevision } from '../../cloud/cloudSync'
import { createId } from '../../teams/match'
import { createMatch, outName, START_OPTIONS, type DartsMatch, type DartsSettings, type OutRule, type InRule } from '../../darts/darts'
import { loadDarts, saveDarts, type DartsData } from '../../darts/dartsStorage'
import { buttonClass, inputClass } from '../ui'
import { DartsBoard } from './DartsBoard'
import { DartsStatsTable } from './DartsStatsTable'

type Tab = 'game' | 'past'

/** Darts scoreboard (301/501 …): players throw at a real board, the app counts down, suggests finishes and keeps averages. */
export function DartsView() {
  const [data, setData] = useState<DartsData>(() => loadDarts())
  const [tab, setTab] = useState<Tab>('game')
  const [error, setError] = useState('')
  // After a Google Drive sync the working copy may be newer (changed on another device): take it.
  const cloudRevision = useCloudRevision()
  const seenRevision = useRef(cloudRevision)
  useEffect(() => {
    if (seenRevision.current === cloudRevision) return
    seenRevision.current = cloudRevision
    setData(loadDarts())
  }, [cloudRevision])
  const [names, setNames] = useState<string | null>(null)
  const [starter, setStarter] = useState(0)

  function update(change: (d: DartsData) => DartsData) {
    const next = change(data)
    setData(next)
    if (!saveDarts(next)) setError('Speichern hat nicht geklappt (Speicher voll?).')
  }

  const nameText = names ?? data.lastPlayers.join('\n')
  const list = nameText.split('\n').map((n) => n.trim()).filter(Boolean)
  const s = data.settings

  function start(players = list, settings = s, first = starter) {
    try {
      const m = createMatch(createId('darts'), players, settings, Date.now(), first)
      update((d) => ({ ...d, match: m, lastPlayers: m.players, settings: m.settings }))
      setNames(null)
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Das ging nicht.')
    }
  }

  function changeMatch(m: DartsMatch) {
    update((d) => ({ ...d, match: m }))
  }

  function finish(keep: boolean) {
    update((d) => ({ ...d, match: null, past: keep && d.match && d.match.legs.some((l) => l.visits.length) ? [d.match, ...d.past].slice(0, 30) : d.past }))
  }

  function rematch() {
    const m = data.match
    if (!m) return
    const first = (m.legs[0].starter + 1) % m.players.length
    try {
      const next = createMatch(createId('darts'), m.players, m.settings, Date.now(), first)
      update((d) => ({ ...d, past: [m, ...d.past].slice(0, 30), match: next }))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Das ging nicht.')
    }
  }

  const setSetting = (patch: Partial<DartsSettings>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }))

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex shrink-0 flex-col gap-2 border-b border-slate-700 bg-slate-900 px-3 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          <span aria-hidden>🎯</span>
          <b className="text-white">Darts</b>
          <span className="text-xs text-slate-400">
            {data.match ? `${data.match.settings.start} · ${outName(data.match.settings.out)} · ` : ''}nur auf diesem Gerät
          </span>
        </div>
        <nav className="flex gap-1" aria-label="Darts">
          {(
            [
              ['game', 'Spiel'],
              ['past', 'Frühere Spiele'],
            ] as const
          ).map(([key, name]) => (
            <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)} className={`border-b-2 px-3 py-2 text-sm font-semibold ${tab === key ? 'border-emerald-400 text-emerald-300' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>
              {name}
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
          {tab === 'game' &&
            (data.match ? (
              <DartsBoard match={data.match} onChange={changeMatch} onError={setError} onRematch={rematch} onEnd={finish} />
            ) : (
              <section className="flex flex-col gap-3 rounded-lg border border-slate-700 bg-slate-900 p-3">
                <b className="text-lg text-white">Neues Spiel</b>
                <p className="text-sm text-slate-300">Geworfen wird auf die echte Scheibe – die App zählt herunter, zeigt Finish-Wege und rechnet die Schnitte.</p>
                <label className="flex flex-col gap-1 text-sm text-slate-300">
                  Spieler in Wurfreihenfolge (einer pro Zeile, bis 8)
                  <textarea className={`${inputClass} py-1`} rows={4} placeholder={'Anna\nBen'} value={nameText} onChange={(ev) => setNames(ev.target.value)} />
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-sm text-slate-300">
                    Spiel
                    <select className={inputClass} value={s.start} onChange={(ev) => setSetting({ start: Number(ev.target.value) })}>
                      {START_OPTIONS.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm text-slate-300">
                    Auschecken
                    <select className={inputClass} value={s.out} onChange={(ev) => setSetting({ out: ev.target.value as OutRule })}>
                      <option value="double">Double Out</option>
                      <option value="single">Single Out</option>
                      <option value="master">Master Out (Double/Triple)</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm text-slate-300">
                    Einstieg
                    <select className={inputClass} value={s.in} onChange={(ev) => setSetting({ in: ev.target.value as InRule })}>
                      <option value="straight">Straight In</option>
                      <option value="double">Double In</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm text-slate-300">
                    Legs zum Sieg{s.sets > 1 ? ' (je Satz)' : ''}
                    <select className={inputClass} value={s.legs} onChange={(ev) => setSetting({ legs: Number(ev.target.value) })}>
                      {[1, 2, 3, 4, 5, 6, 7, 11].map((n) => (
                        <option key={n} value={n}>
                          First to {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm text-slate-300">
                    Sätze
                    <select className={inputClass} value={s.sets} onChange={(ev) => setSetting({ sets: Number(ev.target.value) })}>
                      <option value={1}>ohne Sätze</option>
                      {[2, 3, 4, 5, 7].map((n) => (
                        <option key={n} value={n}>
                          First to {n} Sätze
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm text-slate-300">
                    Wer beginnt?
                    <select className={inputClass} value={Math.min(starter, Math.max(0, list.length - 1))} onChange={(ev) => setStarter(Number(ev.target.value))}>
                      {list.map((n, i) => (
                        <option key={`${n}-${i}`} value={i}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <button type="button" className={`${buttonClass} self-start bg-emerald-700 hover:bg-emerald-600`} disabled={list.length < 1} onClick={() => start()}>
                  Spiel starten
                </button>
              </section>
            ))}
          {tab === 'past' &&
            (data.past.length === 0 ? (
              <p className="text-sm text-slate-400">Noch keine beendeten Spiele.</p>
            ) : (
              data.past.map((m) => (
                <section key={m.id} className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <b className="text-white">{m.players.join(' vs. ')}</b>
                    <span className="text-slate-400">
                      {new Date(m.createdAt).toLocaleDateString('de-AT')} · {m.settings.start} · {outName(m.settings.out)}
                    </span>
                    {m.winner !== undefined && <span className="text-amber-300">🏆 {m.players[m.winner]}</span>}
                  </div>
                  <DartsStatsTable match={m} />
                </section>
              ))
            ))}
          {tab === 'past' && data.past.length > 0 && (
            <button type="button" className={`${buttonClass} self-start`} onClick={() => window.confirm('Alle früheren Spiele löschen?') && update((d) => ({ ...d, past: [] }))}>
              🗑 Liste leeren
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
