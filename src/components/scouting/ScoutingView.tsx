import { useEffect, useRef, useState } from 'react'
import { createId } from '../../teams/match'
import { useIsPhone } from '../../hooks/useIsPhone'
import type { Position } from '../../teams/team'
import {
  ageOf,
  createScout,
  filterScouts,
  overallAverage,
  positionName,
  SCOUT_POSITIONS,
  SORTS,
  sortScouts,
  STATUSES,
  type ScoutFilter,
  type ScoutPlayer,
  type ScoutSort,
} from '../../scouting/scout'
import { deleteScout, listScouts, putScouts } from '../../scouting/scoutDb'
import { buttonClass, inputClass } from '../ui'
import { ScoutEditor } from './ScoutEditor'
import { MarkBadge } from './ScoutParts'

const SORT_KEY = 'trainingsplaner.scoutSort'

const todayText = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function ScoutCard({ p, today, active, onOpen }: { p: ScoutPlayer; today: string; active: boolean; onOpen: () => void }) {
  const status = STATUSES.find((s) => s.key === p.status)!
  const age = ageOf(p.born, today)
  const done = p.status === 'signed' || p.status === 'dropped'
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active ? 'true' : undefined}
      className={`flex w-full flex-col gap-1 rounded-lg border px-3 py-2 text-left ${active ? 'border-emerald-500 bg-emerald-900/40' : 'border-slate-700 bg-slate-900 hover:bg-slate-800'} ${done ? 'opacity-60' : ''}`}
    >
      <span className="flex items-center gap-2">
        <span className={`rounded px-1.5 text-xs font-bold ${p.priority === 'A' ? 'bg-amber-400 text-slate-900' : p.priority === 'B' ? 'bg-slate-600 text-white' : 'bg-slate-800 text-slate-300'}`} title={`Priorität ${p.priority}`}>
          {p.priority}
        </span>
        <span className="min-w-0 flex-1 truncate font-semibold text-slate-100">{p.name || 'Ohne Namen'}</span>
        <MarkBadge value={overallAverage(p)} title="Ø Einschätzung" />
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
        {p.positions.length > 0 && (
          <span className="font-semibold text-slate-200" title={p.positions.map(positionName).join(', ')}>
            {p.positions.join(' · ')}
          </span>
        )}
        {age !== null && <span>{age} J.</span>}
        {p.height && <span>{p.height} cm</span>}
        {(p.club || p.squad) && <span className="truncate">{[p.club, p.squad].filter(Boolean).join(' ')}</span>}
      </span>
      <span className="flex items-center gap-2 text-xs text-slate-400">
        <span>
          {status.icon} {status.name}
        </span>
        {(p.level > 0 || p.potential > 0) && (
          <span>
            Niveau {p.level || '–'} · Potenzial {p.potential || '–'}
          </span>
        )}
      </span>
    </button>
  )
}

/** "🔭 Spieler im Fokus": players of other clubs for possible transfers, only on this device. */
export function ScoutingView() {
  const phone = useIsPhone()
  const [players, setPlayers] = useState<ScoutPlayer[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [filter, setFilter] = useState<ScoutFilter>({ text: '', status: 'open', position: '' })
  const [sort, setSort] = useState<ScoutSort>(() => (SORTS.some((s) => s.key === localStorage.getItem(SORT_KEY)) ? (localStorage.getItem(SORT_KEY) as ScoutSort) : 'priority'))
  const [today] = useState(todayText)
  const saveFailed = useRef(false)

  useEffect(() => {
    let cancelled = false
    listScouts().then(
      (list) => {
        if (!cancelled) setPlayers(list)
      },
      (err) => {
        console.error(err)
        if (!cancelled) {
          setPlayers([])
          setError('Die Spieler im Fokus konnten nicht geladen werden.')
        }
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  function save(next: ScoutPlayer) {
    setPlayers((list) => [...(list ?? []).filter((p) => p.id !== next.id), next])
    putScouts([next]).then(
      () => {
        if (saveFailed.current) setError(null)
        saveFailed.current = false
      },
      (err) => {
        console.error(err)
        saveFailed.current = true
        setError('Speichern hat nicht geklappt – bitte noch einmal ändern oder die Seite neu laden.')
      },
    )
  }

  function add() {
    const p = createScout(createId('scout'), Date.now())
    save(p)
    setOpenId(p.id)
    setFilter((f) => ({ ...f, status: f.status === 'open' || f.status === 'all' || f.status === 'watch' ? f.status : 'open' }))
  }

  function remove(p: ScoutPlayer) {
    if (!window.confirm(`„${p.name || 'Ohne Namen'}“ aus „Spieler im Fokus“ löschen?`)) return
    setPlayers((list) => (list ?? []).filter((x) => x.id !== p.id))
    setOpenId(null)
    deleteScout(p.id).catch((err) => {
      console.error(err)
      setError('Löschen hat nicht geklappt.')
    })
  }

  const all = players ?? []
  const shown = sortScouts(filterScouts(all, filter), sort)
  const open = all.find((p) => p.id === openId) ?? null
  const counts = Object.fromEntries(STATUSES.map((s) => [s.key, all.filter((p) => p.status === s.key).length]))
  const openCount = all.filter((p) => p.status !== 'signed' && p.status !== 'dropped').length

  const list = (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input className={`${inputClass} min-w-0 flex-1`} type="search" aria-label="Suchen" placeholder="Name, Verein, Stärke …" value={filter.text} onChange={(e) => setFilter({ ...filter, text: e.target.value })} />
        <button type="button" className={buttonClass} onClick={add}>
          + Spieler
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <select className={`${inputClass} min-w-0 flex-1`} aria-label="Status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value as ScoutFilter['status'] })}>
          <option value="open">Offen ({openCount})</option>
          <option value="all">Alle ({all.length})</option>
          {STATUSES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.icon} {s.name} ({counts[s.key]})
            </option>
          ))}
        </select>
        <select className={`${inputClass} min-w-0 flex-1`} aria-label="Position" value={filter.position} onChange={(e) => setFilter({ ...filter, position: e.target.value as Position | '' })}>
          <option value="">Alle Positionen</option>
          {SCOUT_POSITIONS.map((c) => (
            <option key={c} value={c}>
              {c} – {positionName(c)}
            </option>
          ))}
        </select>
        <select
          className={`${inputClass} min-w-0 flex-1`}
          aria-label="Sortieren"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as ScoutSort)
            localStorage.setItem(SORT_KEY, e.target.value)
          }}
        >
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              ↕ {s.name}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
      {players === null ? (
        <p className="text-sm text-slate-400">Wird geladen …</p>
      ) : all.length === 0 ? (
        <p className="rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-slate-400">
          Hier sammelst du interessante Spieler anderer Vereine – mit Steckbrief, Positionen, Einschätzung, Stärken, Schwächen und Charakter. Leg mit „+ Spieler“ los. Alles bleibt nur auf diesem Gerät.
        </p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-slate-400">Keine Spieler zu diesem Filter.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {shown.map((p) => (
            <li key={p.id}>
              <ScoutCard p={p} today={today} active={p.id === openId} onOpen={() => setOpenId(p.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )

  const editor = open && <ScoutEditor key={open.id} player={open} today={today} onChange={save} onDelete={() => remove(open)} />

  if (phone)
    return (
      <div className="h-full overflow-y-auto p-3">
        {open ? (
          <div className="flex flex-col gap-2">
            <button type="button" className={`${buttonClass} self-start`} onClick={() => setOpenId(null)}>
              ‹ Alle Spieler
            </button>
            {editor}
          </div>
        ) : (
          list
        )}
      </div>
    )

  return (
    <div className="flex h-full overflow-hidden">
      <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-r border-slate-700 bg-slate-950 p-3">{list}</aside>
      <section className="min-w-0 flex-1 overflow-y-auto p-4">
        {editor || <p className="text-sm text-slate-400">{all.length ? 'Wähle links einen Spieler.' : ''}</p>}
      </section>
    </div>
  )
}
