import { useEffect, useMemo, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { listJournal } from '../journal/journalDb'
import { isEditorDirty, openEntryInEditor } from '../library/libraryActions'
import { listEntries } from '../library/libraryDb'
import { listSeries } from '../library/seriesDb'
import { groupHits, searchAll, type SearchData, type SearchHit } from '../search/globalSearch'
import { useJumpStore } from '../search/jumpStore'
import { listSessions } from '../sessions/sessionDb'
import { useViewStore, type View } from '../store/viewStore'
import { listMatches } from '../teams/matchDb'
import { listTeams } from '../teams/teamDb'
import { inputClass } from './ui'

const VIEW_OF: Record<SearchHit['kind'], View> = {
  drill: 'editor',
  session: 'sessions',
  journal: 'journal',
  player: 'teams',
  match: 'teams',
  series: 'library',
}

/** "🔍 Suchen" (also Strg+K): one box for drills, sessions, players, match reports, journal and series. */
export function GlobalSearch() {
  const open = useJumpStore((s) => s.open)
  const hide = useJumpStore((s) => s.hide)
  const show = useJumpStore((s) => s.show)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        show()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [show])
  return open ? <SearchWindow onClose={hide} /> : null
}

function SearchWindow({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [data, setData] = useState<SearchData | null>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const jump = useJumpStore((s) => s.jump)
  const setView = useViewStore((s) => s.setView)

  useEffect(() => {
    let cancelled = false
    Promise.all([listEntries(), listSessions(), listJournal(), listTeams(), listMatches(), listSeries()]).then(
      ([entries, sessions, journal, teams, matches, series]) => !cancelled && setData({ entries, sessions, journal, teams, matches, series }),
      console.error,
    )
    return () => {
      cancelled = true
    }
  }, [])

  const groups = useMemo(() => (data ? groupHits(searchAll(data, query)) : []), [data, query])
  const flat = groups.flatMap((g) => g.hits)

  function choose(hit: SearchHit) {
    if (hit.kind === 'drill') {
      const entry = data?.entries.find((e) => e.id === hit.id)
      if (!entry) return
      if (isEditorDirty() && !window.confirm('Die geöffnete Übung hat ungespeicherte Änderungen. Trotzdem diese Übung öffnen?')) return
      openEntryInEditor(entry)
      onClose()
      setView('editor')
      return
    }
    jump({ kind: hit.kind, id: hit.id, teamId: hit.teamId })
    setView(VIEW_OF[hit.kind])
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-0 pt-[max(0.5rem,env(safe-area-inset-top))] sm:p-6" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Suchen"
        className="flex max-h-[90vh] w-full max-w-xl flex-col gap-2 rounded-b-2xl border border-slate-700 bg-slate-900 p-3 shadow-2xl outline-none sm:rounded-2xl"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
          else if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.min(flat.length - 1, a + 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(0, a - 1))
          } else if (e.key === 'Enter' && flat[active]) {
            e.preventDefault()
            choose(flat[active])
          }
        }}
      >
        <div className="flex items-center gap-2">
          <input
            className={`${inputClass} flex-1 text-base`}
            type="search"
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            placeholder="Suchen: Übung, Einheit, Spieler, Gegner, Journal …"
            aria-label="Suchbegriff"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
          />
          <button type="button" className="min-h-10 rounded-lg px-3 text-sm text-slate-300 hover:bg-slate-800" onClick={onClose}>
            Schließen
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {data === null && <p className="p-2 text-sm text-slate-400">Wird geladen …</p>}
          {data && query.trim() === '' && (
            <p className="p-2 text-sm text-slate-400">
              Sucht in allen Übungen (auch Beschreibung, Schlagwörter, Erfahrungen), Einheiten, Spielern, Spielberichten, Journal-Einträgen und Reihen. Tipp: mehrere Wörter grenzen ein; Strg+K öffnet die Suche überall.
            </p>
          )}
          {data && query.trim() !== '' && groups.length === 0 && <p className="p-2 text-sm text-slate-400">Nichts gefunden.</p>}
          {groups.map((g) => (
            <section key={g.kind} className="mb-2">
              <h3 className="px-2 py-1 text-xs font-semibold tracking-wide text-slate-400 uppercase">
                {g.icon} {g.title}
              </h3>
              <ul>
                {g.hits.map((h) => {
                  const index = flat.indexOf(h)
                  return (
                    <li key={`${h.kind}-${h.id}`}>
                      <button
                        type="button"
                        onClick={() => choose(h)}
                        onMouseEnter={() => setActive(index)}
                        className={`flex min-h-11 w-full flex-col items-start rounded-lg px-2 py-1 text-left ${index === active ? 'bg-emerald-800/60' : 'hover:bg-slate-800'}`}
                      >
                        <span className="text-sm font-medium text-white">{h.title}</span>
                        {h.subtitle && <span className="text-xs text-slate-400">{h.subtitle}</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
              {g.more > 0 && <p className="px-2 text-xs text-slate-500">… und {g.more} weitere – genauer suchen</p>}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
