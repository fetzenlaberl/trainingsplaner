import { useWhatsNew } from '../whatsNew/whatsNewStore'
import { useJump } from '../search/useJump'
import { sectionsSummary } from '../model/drillSections'
import { PhoneFold } from './PhoneFold'
import { UiThemePicker } from './UiThemePicker'
import { LayoutModePicker } from './LayoutModePicker'
import { useIsPhone } from '../hooks/useIsPhone'
import { OverviewBar } from './LibraryOverviewBar'
import { useCallback, useEffect, useState } from 'react'
import { FIELD_TYPE_LABELS } from '../field/dimensions'
import { LibraryTagEditor } from './LibraryTagEditor'
import { classOptions, className, suggestClass, type ClassKind } from '../library/libraryClasses'
import { LibraryNotesEditor, RatingStars } from './LibraryEntryNotes'
import {
  drillUsage,
  FIELD_SIZE_CLASSES,
  LIBRARY_SORTS,
  loadLibrarySort,
  MATERIAL_FILTERS,
  matchesUsage,
  USAGE_FILTERS,
  saveLibrarySort,
  sortLibrary,
  usageText,
  type FieldSizeClass,
  type LibrarySort,
  type UsageFilter,
} from '../library/libraryFind'
import type { TrainingSession } from '../sessions/session'
import { toIsoDate } from '../sessions/week'
import {
  allTags,
  AREA_LABELS,
  CATEGORY_LABELS,
  duplicateEntry,
  filterEntries,
  withFavorite,
  withNotes,
  withRating,
  withTags,
  withClass,
  type LibraryEntry,
} from '../library/library'
import { applyDesignToEntry, isEditorDirty, openEntryInEditor, unlinkEditor } from '../library/libraryActions'
import type { Design } from '../design/design'
import { DesignDialog } from './DesignDialog'
import { MotionUpgradeDialog } from './MotionUpgradeDialog'
import { deleteEntry, listEntries, putEntry } from '../library/libraryDb'
import { useLibraryLink } from '../library/libraryStore'
import { AGE_GROUPS, drillInfoLine, PLAYER_RANGES, type AgeGroup, type PlayerRange } from '../model/drillInfo'
import { CATEGORIES } from '../model/serialize'
import { listSessions } from '../sessions/sessionDb'
import { listSeries } from '../library/seriesDb'
import { seriesOfEntry, stepLabel, type DrillSeries } from '../library/series'
import { SeriesPanel } from './SeriesPanel'
import { SetPiecePanel } from './SetPiecePanel'
import { BackupReminder } from './BackupReminder'
import { useBackupDialog } from '../library/backupDialogStore'
import type { Category, DrillArea } from '../model/types'
import { useViewStore } from '../store/viewStore'
import { buttonClass, dangerButtonClass, inputClass } from './ui'
import { CloudSyncPanel } from './CloudSyncControls'
import { useCloudRevision } from '../cloud/cloudSync'

const LOAD_ERROR =
  'Die Bibliothek konnte nicht geladen werden. Möglicherweise erlaubt dieser Browser (z. B. im privaten Modus) keine dauerhafte Speicherung.'

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

/** Overview of all saved drills with search, categories and backup. */
export function LibraryView() {
  const phone = useIsPhone()
  const cloudRevision = useCloudRevision()
  const [entries, setEntries] = useState<LibraryEntry[] | null>(null)
  /** Entry whose design is being chosen */
  const [designFor, setDesignFor] = useState<LibraryEntry | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | null>(null)
  const [area, setArea] = useState<DrillArea | null>(null)
  /** Tab "Reihen" instead of the drill list */
  const [seriesMode, setSeriesMode] = useState(false)
  /** Tab "Standards" (set pieces) instead of the drill list */
  const [standardsMode, setStandardsMode] = useState(false)
  const [seriesList, setSeriesList] = useState<DrillSeries[]>([])
  /** Series to open when the tab is shown from a card's hint */
  const [seriesFocus, setSeriesFocus] = useState<string | null>(null)
  useJump(['series'], true, (t) => {
    setSeriesFocus(t.id)
    setSeriesMode(true)
  })
  const [ageGroup, setAgeGroup] = useState<AgeGroup | null>(null)
  const [players, setPlayers] = useState<PlayerRange | null>(null)
  const [favorites, setFavorites] = useState(false)
  const [tag, setTag] = useState<string | null>(null)
  const [theme, setTheme] = useState<string | null>(null)
  const [idea, setIdea] = useState<string | null>(null)
  const [material, setMaterial] = useState<string | null>(null)
  const [size, setSize] = useState<FieldSizeClass | null>(null)
  const [rating, setRating] = useState<number | 'unrated' | null>(null)
  const [usageFilter, setUsageFilter] = useState<UsageFilter | null>(null)
  /** Entry whose experiences are being edited */
  const [notesFor, setNotesFor] = useState<string | null>(null)
  const [sort, setSort] = useState<LibrarySort>(loadLibrarySort)
  /** Training sessions, to show how often a drill was used */
  const [sessions, setSessions] = useState<TrainingSession[]>([])
  /** Entry whose tags are being edited */
  const [tagsFor, setTagsFor] = useState<string | null>(null)
  const linkedId = useLibraryLink((s) => s.libraryId)
  const setView = useViewStore((s) => s.setView)
  const showBackup = useBackupDialog((s) => s.show)
  const [now] = useState(() => Date.now())
  /** "Übersicht drucken": choosing drills instead of opening them */
  const [picking, setPicking] = useState(false)
  /** Window "Bewegung umstellen" */
  const [upgrading, setUpgrading] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const togglePicked = (id: string) => setPicked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const reload = useCallback(async () => {
    try {
      setEntries(await listEntries())
      setError(null)
      setSessions(await listSessions().catch(() => []))
    } catch (err) {
      console.error(err)
      setError(LOAD_ERROR)
    }
  }, [])

  // Initial load (and again after Google Drive brought changes); ignored if the view is closed before the data arrives.
  useEffect(() => {
    let cancelled = false
    listEntries().then(
      (loaded) => {
        if (!cancelled) setEntries(loaded)
      },
      (err) => {
        console.error(err)
        if (!cancelled) setError(LOAD_ERROR)
      },
    )
    // Series hints on the cards are extra information as well.
    listSeries().then(
      (loaded) => {
        if (!cancelled) setSeriesList(loaded)
      },
      (err) => console.error(err),
    )
    // Usage in sessions is extra information: without it the library still works.
    listSessions().then(
      (loaded) => {
        if (!cancelled) setSessions(loaded)
      },
      (err) => console.error(err),
    )
    return () => {
      cancelled = true
    }
  }, [cloudRevision])

  async function run(action: () => Promise<unknown>) {
    try {
      await action()
    } catch (err) {
      console.error(err)
      window.alert('Die Aktion ist fehlgeschlagen. Bitte versuche es noch einmal.')
    }
    await reload()
  }

  function handleOpen(entry: LibraryEntry) {
    if (entry.id !== linkedId && isEditorDirty()) {
      const ok = window.confirm(
        'Die Übung im Editor hat Änderungen, die nicht in der Bibliothek gespeichert sind. Trotzdem öffnen?',
      )
      if (!ok) return
    }
    openEntryInEditor(entry)
    setView('editor')
  }

  function handleDesign(entry: LibraryEntry, design: Design | null, names: Record<string, string>) {
    setDesignFor(null)
    if (!design && Object.keys(names).length === 0) return
    const question = design
      ? `„${entry.drill.title}“ auf das Design „${design.name}“ umstellen? Die gespeicherte Übung wird geändert (Positionen und Texte bleiben).`
      : `Die Namensschilder in „${entry.drill.title}“ ändern? Die gespeicherte Übung wird geändert.`
    if (!window.confirm(question)) return
    void run(() => applyDesignToEntry(entry, design, names))
  }

  function handleDelete(entry: LibraryEntry) {
    if (!window.confirm(`„${entry.drill.title}“ wirklich aus der Bibliothek löschen?`)) return
    void run(async () => {
      await deleteEntry(entry.id)
      // The drill stays open in the editor, but is no longer in the library.
      if (entry.id === useLibraryLink.getState().libraryId) unlinkEditor(null)
    })
  }

  const tagList = entries ? allTags(entries) : []
  // A tag that no drill has any more is no filter.
  const activeTag = tag && tagList.some((t) => t.tag.toLocaleLowerCase('de') === tag.toLocaleLowerCase('de')) ? tag : null
  const today = toIsoDate(new Date(now))
  const usage = drillUsage(sessions, today)
  const visible = entries
    ? sortLibrary(
        filterEntries(entries, query, category, {
          area,
          ageGroup,
          players,
          favorites,
          theme,
          idea,
          tag: activeTag,
          material,
          size,
          rating,
        }).filter((e) => !usageFilter || matchesUsage(usage.get(e.id), usageFilter, today)),
        sort,
        usage,
      )
    : []
  const activeFilters =
    (category ? 1 : 0) +
    (ageGroup ? 1 : 0) +
    (players ? 1 : 0) +
    (favorites ? 1 : 0) +
    (activeTag ? 1 : 0) +
    (theme ? 1 : 0) +
    (idea ? 1 : 0) +
    (material ? 1 : 0) +
    (size ? 1 : 0) +
    (rating ? 1 : 0) +
    (usageFilter ? 1 : 0)

  function toggleFavorite(entry: LibraryEntry) {
    void run(() => putEntry(withFavorite(entry, !entry.favorite, Date.now())))
  }

  function changeTags(entry: LibraryEntry, tags: string[]) {
    void run(() => putEntry(withTags(entry, tags, Date.now())))
  }

  function changeClass(entry: LibraryEntry, kind: ClassKind, keys: string[]) {
    void run(() => putEntry(withClass(entry, kind, keys, Date.now())))
  }

  function changeRating(entry: LibraryEntry, value: number | null) {
    void run(() => putEntry(withRating(entry, value, Date.now())))
  }

  function changeNotes(entry: LibraryEntry, notes: string) {
    void run(() => putEntry(withNotes(entry, notes, Date.now())))
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        role="tablist"
        aria-label="Bereich"
        className="flex gap-1 overflow-x-auto border-b border-slate-700 bg-slate-900 px-4 pt-2"
      >
        {(
          [
            [null, 'Alle'],
            ['drill', 'Trainingsformen'],
            ['tactic', 'Taktik & Aufstellungen'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={!seriesMode && !standardsMode && area === key}
            onClick={() => {
              setArea(key)
              setSeriesMode(false)
              setStandardsMode(false)
            }}
            className={`shrink-0 rounded-t-md px-4 py-2 text-sm font-semibold whitespace-nowrap ${
              !seriesMode && !standardsMode && area === key ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={seriesMode}
          onClick={() => {
            setSeriesFocus(null)
            setSeriesMode(true)
            setStandardsMode(false)
          }}
          title="Übungen in einer festen Reihenfolge, vom Leichten zum Schweren"
          className={`shrink-0 rounded-t-md px-4 py-2 text-sm font-semibold whitespace-nowrap ${
            seriesMode ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          📚 Reihen
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={standardsMode}
          onClick={() => {
            setStandardsMode(true)
            setSeriesMode(false)
          }}
          title="Ecken, Freistöße, Einwürfe: Spielzüge mit dem Schlagwort „Standard“"
          className={`shrink-0 rounded-t-md px-4 py-2 text-sm font-semibold whitespace-nowrap ${
            standardsMode ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          ⚽ Standards
        </button>
      </div>
      {seriesMode && <SeriesPanel key={seriesFocus ?? ''} entries={entries ?? []} sessions={sessions} initialOpenId={seriesFocus} onChanged={setSeriesList} onLibraryChanged={() => void reload()} />}
      {standardsMode && <SetPiecePanel entries={entries ?? []} onOpen={handleOpen} onLibraryChanged={() => void reload()} />}
      {!seriesMode && !standardsMode && (
      <>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-700 bg-slate-900 px-4 py-2">
        <input
          type="search"
          className={`${inputClass} w-56 max-w-full`}
          placeholder="Suchen …"
          aria-label="Übungen durchsuchen"
          title="Sucht in Titel, Beschreibung, Schlagwörtern, Szenentexten und Texten auf dem Feld"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className={inputClass}
          aria-label="Sortieren"
          value={sort}
          onChange={(e) => {
            const next = e.target.value as LibrarySort
            setSort(next)
            saveLibrarySort(next)
          }}
        >
          {LIBRARY_SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              ↕ {s.name}
            </option>
          ))}
        </select>
        <PhoneFold label="Filter" activeCount={activeFilters}>
        <button
          type="button"
          aria-pressed={favorites}
          onClick={() => setFavorites(!favorites)}
          className={`min-h-9 rounded-full px-3 text-sm ${
            favorites ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          {favorites ? '★' : '☆'} Favoriten
        </button>
        <div role="group" aria-label="Kategorie" className="flex flex-wrap gap-1">
          {[null, ...CATEGORIES].map((c) => (
            <button
              key={c ?? 'all'}
              type="button"
              aria-pressed={c === category}
              onClick={() => setCategory(c)}
              className={`min-h-9 rounded-full px-3 text-sm ${
                c === category ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {c ? CATEGORY_LABELS[c] : 'Alle'}
            </button>
          ))}
        </div>
        <select
          className={inputClass}
          aria-label="Altersklasse"
          value={ageGroup ?? ''}
          onChange={(e) => setAgeGroup(e.target.value === '' ? null : (e.target.value as AgeGroup))}
        >
          <option value="">Alle Altersklassen</option>
          {AGE_GROUPS.map((a) => (
            <option key={a.key} value={a.key}>
              {a.name}
            </option>
          ))}
        </select>
        {(['themes', 'ideas'] as const).map((kind) => {
          const value = kind === 'themes' ? theme : idea
          const set = kind === 'themes' ? setTheme : setIdea
          const counts = new Map<string, number>()
          for (const e of entries ?? []) for (const k of e[kind] ?? []) counts.set(k, (counts.get(k) ?? 0) + 1)
          return (
            <select
              key={kind}
              className={inputClass}
              aria-label={kind === 'themes' ? 'Thema' : 'Spielidee'}
              value={value ?? ''}
              onChange={(e) => set(e.target.value === '' ? null : e.target.value)}
            >
              <option value="">{kind === 'themes' ? 'Alle Themen' : 'Alle Spielideen'}</option>
              {classOptions(kind).map((o) => (
                <option key={o.key} value={o.key}>
                  {o.name} ({counts.get(o.key) ?? 0})
                </option>
              ))}
            </select>
          )
        })}
        <select
          className={inputClass}
          aria-label="Spieleranzahl"
          value={players ?? ''}
          onChange={(e) => setPlayers(e.target.value === '' ? null : (e.target.value as PlayerRange))}
        >
          <option value="">Alle Spielerzahlen</option>
          {PLAYER_RANGES.map((r) => (
            <option key={r.key} value={r.key}>
              {r.name}
            </option>
          ))}
        </select>
        <select
          className={inputClass}
          aria-label="Material"
          value={material ?? ''}
          onChange={(e) => setMaterial(e.target.value === '' ? null : e.target.value)}
        >
          <option value="">Jedes Material</option>
          {MATERIAL_FILTERS.map((m) => (
            <option key={m.key} value={m.key}>
              {m.name}
            </option>
          ))}
        </select>
        <select
          className={inputClass}
          aria-label="Feldgröße"
          value={size ?? ''}
          onChange={(e) => setSize(e.target.value === '' ? null : (e.target.value as FieldSizeClass))}
        >
          <option value="">Jede Feldgröße</option>
          {FIELD_SIZE_CLASSES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className={inputClass}
          aria-label="Bewertung"
          value={rating ?? ''}
          onChange={(e) => {
            const v = e.target.value
            setRating(v === '' ? null : v === 'unrated' ? 'unrated' : Number(v))
          }}
        >
          <option value="">Jede Bewertung</option>
          <option value="3">ab ★★★</option>
          <option value="4">ab ★★★★</option>
          <option value="5">★★★★★</option>
          <option value="unrated">noch nicht bewertet</option>
        </select>
        <select
          className={inputClass}
          aria-label="Nutzung im Training"
          value={usageFilter ?? ''}
          onChange={(e) => setUsageFilter(e.target.value === '' ? null : (e.target.value as UsageFilter))}
        >
          <option value="">Jede Nutzung</option>
          {USAGE_FILTERS.map((u) => (
            <option key={u.key} value={u.key}>
              {u.name}
            </option>
          ))}
        </select>
        {activeFilters > 0 && (
          <button
            type="button"
            className="min-h-9 rounded-full px-3 text-sm text-slate-300 underline hover:text-white"
            onClick={() => {
              setCategory(null)
              setAgeGroup(null)
              setPlayers(null)
              setFavorites(false)
              setTag(null)
              setTheme(null)
              setIdea(null)
              setMaterial(null)
              setSize(null)
              setRating(null)
              setUsageFilter(null)
            }}
          >
            Filter zurücksetzen
          </button>
        )}
        {tagList.length > 0 && (
          <div role="group" aria-label="Schlagwörter" className="flex w-full flex-wrap items-center gap-1">
            <span className="mr-1 text-xs text-slate-400">🏷 Schlagwörter:</span>
            {tagList.map(({ tag: t, count }) => {
              const on = activeTag !== null && activeTag.toLocaleLowerCase('de') === t.toLocaleLowerCase('de')
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTag(on ? null : t)}
                  className={`min-h-8 rounded-full px-2.5 text-xs ${
                    on ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {t} <span className="opacity-60">{count}</span>
                </button>
              )
            })}
          </div>
        )}
        </PhoneFold>
        <PhoneFold label="Sicherung">
        <div className="ml-auto flex flex-wrap gap-1.5">
          <button type="button" className={buttonClass} onClick={showBackup} title="Datei mit allem speichern oder einlesen (auch Kader, Spielberichte, Journal), auf Wunsch mit Passwort">
            💾 Datensicherung …
          </button>
        </div>
        {phone && <CloudSyncPanel />}
        </PhoneFold>
        {phone && (
          <PhoneFold label="Darstellung">
            <div className="flex flex-col gap-3">
              <UiThemePicker />
              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-slate-400">Ansicht</span>
                <LayoutModePicker />
              </div>
              <button type="button" className={`${buttonClass} self-start`} onClick={() => useWhatsNew.getState().showAll()}>
                ✨ Was ist neu?
              </button>
            </div>
          </PhoneFold>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mb-4">
          <BackupReminder what="Sichere deine Daten regelmäßig als Datei – sie liegen nur in diesem Browser." />
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        {!error && entries === null && <p className="text-sm text-slate-400">Wird geladen …</p>}
        {!error && entries?.length === 0 && (
          <p className="text-sm text-slate-400">
            Die Bibliothek ist noch leer. Bau im Editor eine Übung und klicke auf „In Bibliothek speichern“.
          </p>
        )}
        {!error && entries && entries.length > 0 && visible.length === 0 && (
          <p className="text-sm text-slate-400">
            Keine Übung passt zur Suche{activeFilters > 0 ? ' und den Filtern' : ''}.
          </p>
        )}
        {!phone && entries && entries.length > 0 && (
          <OverviewBar
            picking={picking}
            picked={picked.map((id) => entries.find((e) => e.id === id)).filter((e): e is LibraryEntry => e !== undefined)}
            onStart={() => setPicking(true)}
            onUpgrade={() => setUpgrading(true)}
            onAllVisible={() => setPicked((ids) => [...ids, ...visible.map((e) => e.id).filter((id) => !ids.includes(id))])}
            onNone={() => setPicked([])}
            onDone={() => {
              setPicking(false)
              setPicked([])
            }}
          />
        )}
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4">
          {visible.map((entry) => (
            <li
              key={entry.id}
              className={`flex flex-col overflow-hidden rounded-xl border bg-slate-900 ${
                picking && picked.includes(entry.id) ? 'border-sky-400 ring-2 ring-sky-400' : entry.id === linkedId ? 'border-emerald-500' : 'border-slate-700'
              }`}
            >
              <div className="relative">
                <button
                  type="button"
                  className="aspect-[3/2] w-full bg-emerald-900"
                  title={picking ? 'Für die Übersicht auswählen' : 'Im Editor öffnen'}
                  aria-pressed={picking ? picked.includes(entry.id) : undefined}
                  onClick={() => (picking ? togglePicked(entry.id) : handleOpen(entry))}
                >
                  {picking && (
                    <span
                      aria-hidden
                      className={`absolute top-1.5 left-1.5 flex h-8 w-8 items-center justify-center rounded-md border-2 text-lg font-bold ${
                        picked.includes(entry.id) ? 'border-sky-300 bg-sky-500 text-white' : 'border-white bg-slate-900/70 text-transparent'
                      }`}
                    >
                      {picked.includes(entry.id) ? picked.indexOf(entry.id) + 1 : '✓'}
                    </span>
                  )}
                  {entry.thumbnail ? (
                    <img src={entry.thumbnail} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-sm text-emerald-200">Keine Vorschau</span>
                  )}
                </button>
                <button
                  type="button"
                  aria-pressed={entry.favorite === true}
                  aria-label={entry.favorite ? 'Aus den Favoriten nehmen' : 'Zu den Favoriten'}
                  title={entry.favorite ? 'Aus den Favoriten nehmen' : 'Zu den Favoriten'}
                  onClick={() => toggleFavorite(entry)}
                  className={`absolute top-1.5 right-1.5 flex h-10 w-10 items-center justify-center rounded-full text-xl shadow ${
                    entry.favorite ? 'bg-amber-500 text-slate-950' : 'bg-slate-900/70 text-white hover:bg-slate-900'
                  }`}
                >
                  {entry.favorite ? '★' : '☆'}
                </button>
              </div>
              <div className="flex flex-1 flex-col gap-1 p-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold break-words text-white">{entry.drill.title}</h3>
                  {entry.drill.category && (
                    <span className="shrink-0 rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-200">
                      {CATEGORY_LABELS[entry.drill.category]}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  {FIELD_TYPE_LABELS[entry.drill.fieldType]} · {entry.drill.scenes.length}{' '}
                  {entry.drill.scenes.length === 1 ? 'Szene' : 'Szenen'} · geändert {formatDate(entry.updatedAt)}
                </p>
                {seriesOfEntry(seriesList, entry.id).map(({ series, step }) => (
                  <button
                    key={series.id}
                    type="button"
                    className="w-fit rounded-full bg-sky-800/70 px-2 py-0.5 text-left text-xs text-sky-100 hover:bg-sky-700"
                    title="Zur Reihe"
                    onClick={() => {
                      setSeriesFocus(series.id)
                      setSeriesMode(true)
                    }}
                  >
                    📚 {stepLabel(series, step)}
                  </button>
                ))}
                {entry.drill.area === 'tactic' && (
                  <span className="w-fit rounded-full bg-violet-700/70 px-2 py-0.5 text-xs text-violet-100">
                    {AREA_LABELS.tactic}
                  </span>
                )}
                {drillInfoLine(entry.drill.info) && (
                  <p className="text-xs text-slate-300">{drillInfoLine(entry.drill.info)}</p>
                )}
                <RatingStars rating={entry.rating} onChange={(value) => changeRating(entry, value)} />
                {usageText(usage.get(entry.id)) && (
                  <p className="text-xs text-sky-300">📅 {usageText(usage.get(entry.id))}</p>
                )}
                {entry.id === linkedId && <p className="text-xs text-emerald-300">Gerade im Editor geöffnet</p>}
                {entry.drill.description && (
                  <p className="line-clamp-2 text-sm text-slate-300">{entry.drill.description}</p>
                )}
                {sectionsSummary(entry.drill.sections) && (
                  <p className="text-xs text-amber-200">📋 {sectionsSummary(entry.drill.sections)}</p>
                )}
                {notesFor === entry.id ? (
                  <LibraryNotesEditor
                    notes={entry.notes ?? ''}
                    onSave={(notes) => changeNotes(entry, notes)}
                    onClose={() => setNotesFor(null)}
                  />
                ) : (
                  entry.notes && (
                    <button
                      type="button"
                      title="Erfahrungen bearbeiten"
                      onClick={() => setNotesFor(entry.id)}
                      className="rounded-md border-l-2 border-amber-500/70 bg-slate-800/60 px-2 py-1 text-left text-xs whitespace-pre-line text-slate-300 hover:bg-slate-800"
                    >
                      <span className="line-clamp-3">📝 {entry.notes}</span>
                    </button>
                  )
                )}
                {tagsFor === entry.id ? (
                  <LibraryTagEditor
                    tags={entry.tags ?? []}
                    suggestions={tagList.map((t) => t.tag)}
                    themes={entry.themes ?? []}
                    ideas={entry.ideas ?? []}
                    suggested={{ themes: suggestClass('themes', entry.drill), ideas: suggestClass('ideas', entry.drill) }}
                    onChange={(tags) => changeTags(entry, tags)}
                    onClassChange={(kind, keys) => changeClass(entry, kind, keys)}
                    onClose={() => setTagsFor(null)}
                  />
                ) : (
                  ((entry.tags ?? []).length > 0 || (entry.themes ?? []).length > 0 || (entry.ideas ?? []).length > 0) && (
                    <ul className="flex flex-wrap gap-1" aria-label="Schlagwörter">
                      {(['themes', 'ideas'] as const).flatMap((kind) =>
                        (entry[kind] ?? []).map((k) => (
                          <li key={`${kind}-${k}`}>
                            <button
                              type="button"
                              title={`Nur Übungen mit „${className(kind, k)}“ zeigen`}
                              onClick={() => (kind === 'themes' ? setTheme(k) : setIdea(k))}
                              className="min-h-7 rounded-full bg-emerald-900/70 px-2 text-xs text-emerald-100 hover:bg-emerald-800"
                            >
                              {className(kind, k)}
                            </button>
                          </li>
                        )),
                      )}
                      {(entry.tags ?? []).map((t) => (
                        <li key={t}>
                          <button
                            type="button"
                            title={`Nur Übungen mit „${t}“ zeigen`}
                            onClick={() => setTag(t)}
                            className="min-h-7 rounded-full bg-sky-900/70 px-2 text-xs text-sky-100 hover:bg-sky-800"
                          >
                            {t}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )
                )}
                <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
                  <button type="button" className={buttonClass} onClick={() => handleOpen(entry)}>
                    Öffnen
                  </button>
                  <button
                    type="button"
                    className={buttonClass}
                    onClick={() => void run(() => putEntry(duplicateEntry(entry, Date.now())))}
                  >
                    Duplizieren
                  </button>
                  <button
                    type="button"
                    className={buttonClass}
                    title="Feld, Farben, Spieler und Linien dieser Übung auf ein Design umstellen"
                    onClick={() => setDesignFor(entry)}
                  >
                    🎨 Design
                  </button>
                  <button
                    type="button"
                    className={buttonClass}
                    aria-expanded={tagsFor === entry.id}
                    onClick={() => setTagsFor(tagsFor === entry.id ? null : entry.id)}
                  >
                    🏷 Thema & Schlagwörter
                  </button>
                  <button
                    type="button"
                    className={buttonClass}
                    aria-expanded={notesFor === entry.id}
                    onClick={() => setNotesFor(notesFor === entry.id ? null : entry.id)}
                  >
                    📝 Erfahrungen
                  </button>
                  <button type="button" className={dangerButtonClass} onClick={() => handleDelete(entry)}>
                    Löschen
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
      </>
      )}
      {upgrading && entries && <MotionUpgradeDialog all={entries} visible={visible} onChanged={reload} onClose={() => setUpgrading(false)} />}
      {designFor && (
        <DesignDialog
          mode="apply"
          drill={designFor.drill}
          onChoose={(design, names) => handleDesign(designFor, design, names)}
          onClose={() => setDesignFor(null)}
        />
      )}
    </div>
  )
}
