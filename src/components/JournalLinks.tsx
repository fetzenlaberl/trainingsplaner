import { useCallback, useEffect, useRef, useState } from 'react'
import { useCloudRevision } from '../cloud/cloudSync'
import { downloadBlob } from '../export/download'
import { createJournalEntry, dateTimeText, editJournalEntry, safeWebUrl, type JournalEntry } from '../journal/journal'
import { deleteJournalEntry, listJournal, putJournalEntry } from '../journal/journalDb'
import {
  filterLinks,
  findDuplicateLink,
  linkCategory,
  linkHost,
  linksToText,
  linkTitle,
  linkTrash,
  MAX_CATEGORY_LENGTH,
  usedCategories,
} from '../journal/links'
import { buttonClass, dangerButtonClass, inputClass } from './ui'

const chipClass = (active: boolean) =>
  `min-h-9 rounded-full px-3 text-xs font-medium transition-colors ${
    active ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
  }`

/** Link list for resources: title, web address, category and note, with search (part of the journal, synced like it). */
export function JournalLinks() {
  const cloudRevision = useCloudRevision()
  const [entries, setEntries] = useState<JournalEntry[] | null>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  /** Entry being edited (id), or 'new' */
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [showTrash, setShowTrash] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const all = (await listJournal()).filter((e) => !!e.url)
      // The oldest deleted links go for good.
      const { purge } = linkTrash(all)
      for (const e of purge) await deleteJournalEntry(e.id)
      setEntries(all.filter((e) => !purge.includes(e)))
    } catch (err) {
      console.error(err)
      setEntries([])
    }
  }, [])

  useEffect(() => {
    void reload()
    // reload when the Google Drive sync brought links from another device
  }, [reload, cloudRevision])

  async function store(entry: JournalEntry) {
    setEntries((all) => (all?.some((e) => e.id === entry.id) ? all.map((e) => (e.id === entry.id ? entry : e)) : [entry, ...(all ?? [])]))
    try {
      await putJournalEntry(entry)
      setError(null)
    } catch (err) {
      console.error(err)
      setError('Speichern fehlgeschlagen. Bitte noch einmal versuchen.')
    }
  }

  async function deleteForGood(entry: JournalEntry) {
    if (!window.confirm(`„${linkTitle(entry)}“ endgültig löschen?`)) return
    setEntries((all) => all?.filter((e) => e.id !== entry.id) ?? null)
    await deleteJournalEntry(entry.id)
  }

  if (entries === null) return <p className="p-4 text-sm text-slate-400">Wird geladen …</p>

  const visible = filterLinks(entries, query, category)
  const categories = usedCategories(entries).filter((c) => entries.some((e) => e.deletedAt === null && linkCategory(e) === c))
  const { trash } = linkTrash(entries)
  const editingEntry = editing && editing !== 'new' ? (entries.find((e) => e.id === editing) ?? null) : null

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 md:p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className={`${buttonClass} bg-emerald-700 text-white hover:bg-emerald-600`} onClick={() => setEditing('new')}>
          + Neuer Link
        </button>
        <input
          type="search"
          className={`${inputClass} min-w-40 flex-1 md:max-w-sm`}
          placeholder="Links suchen …"
          aria-label="Links durchsuchen"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="button"
          className={buttonClass}
          disabled={visible.length === 0}
          title="Die angezeigten Links als Textdatei"
          onClick={() => downloadBlob(new Blob([linksToText(visible)], { type: 'text/plain;charset=utf-8' }), 'links.txt')}
        >
          Als Text
        </button>
        <button type="button" className={buttonClass} aria-expanded={showTrash} onClick={() => setShowTrash((v) => !v)}>
          Papierkorb ({trash.length})
        </button>
      </div>

      {categories.length > 0 && (
        <div role="group" aria-label="Nach Kategorie filtern" className="flex flex-wrap gap-1">
          <button type="button" className={chipClass(category === null)} onClick={() => setCategory(null)}>
            Alle
          </button>
          {categories.map((c) => (
            <button key={c} type="button" className={chipClass(category === c)} onClick={() => setCategory(category === c ? null : c)}>
              {c}
            </button>
          ))}
        </div>
      )}

      {(editing === 'new' || editingEntry) && (
        <LinkForm
          key={editing}
          entry={editingEntry}
          categories={usedCategories(entries)}
          allLinks={entries}
          onCancel={() => setEditing(null)}
          onSave={async (entry) => {
            await store(entry)
            setEditing(null)
            setStatus(null)
          }}
        />
      )}

      {error && <p className="text-sm text-red-300">{error}</p>}
      {status && <p className="text-xs text-emerald-300">{status}</p>}

      <ul className="flex flex-col gap-1.5">
        {visible.length === 0 && (
          <li className="p-2 text-sm text-slate-400">
            {entries.some((e) => e.deletedAt === null) ? 'Nichts gefunden.' : 'Noch keine Links. Lege mit „+ Neuer Link“ den ersten an.'}
          </li>
        )}
        {visible.map((e, i) => (
          <li key={e.id}>
            {(i === 0 || linkCategory(visible[i - 1]) !== linkCategory(e)) && (
              <h3 className="mb-1 mt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{linkCategory(e)}</h3>
            )}
            <div className="flex items-start gap-2 rounded-lg bg-slate-800/60 px-3 py-2">
              <a
                href={e.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-w-0 flex-1 flex-col gap-0.5 text-left"
                title={e.url}
              >
                <span className="truncate text-sm font-semibold text-sky-300 hover:underline">{linkTitle(e)}</span>
                <span className="truncate text-xs text-slate-400">{linkHost(e.url ?? '')}</span>
                {e.text.trim() && <span className="line-clamp-2 whitespace-pre-line text-xs text-slate-300">{e.text.trim()}</span>}
              </a>
              <button type="button" className={buttonClass} aria-label={`${linkTitle(e)} bearbeiten`} onClick={() => setEditing(e.id)}>
                ✎
              </button>
              <button
                type="button"
                className={buttonClass}
                aria-label={`Adresse von ${linkTitle(e)} kopieren`}
                title="Adresse kopieren"
                onClick={() =>
                  navigator.clipboard?.writeText(e.url ?? '').then(
                    () => setStatus('Adresse kopiert'),
                    () => setStatus('Kopieren nicht möglich'),
                  )
                }
              >
                ⧉
              </button>
              <button
                type="button"
                className={dangerButtonClass}
                aria-label={`${linkTitle(e)} löschen`}
                onClick={() => void store({ ...e, deletedAt: Date.now() })}
              >
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>

      {showTrash && (
        <div className="flex flex-col gap-1 rounded-lg bg-slate-800/60 p-2">
          {trash.length === 0 && <p className="text-xs text-slate-400">Der Papierkorb ist leer.</p>}
          {trash.map((e) => (
            <div key={e.id} className="flex items-center gap-1.5">
              <span className="min-w-0 flex-1 truncate text-sm text-slate-300">
                {linkTitle(e)} <span className="text-xs text-slate-500">{e.deletedAt ? dateTimeText(e.deletedAt) : ''}</span>
              </span>
              <button type="button" className={buttonClass} onClick={() => void store({ ...e, deletedAt: null })}>
                Zurückholen
              </button>
              <button type="button" className={dangerButtonClass} aria-label="Endgültig löschen" onClick={() => void deleteForGood(e)}>
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-slate-500">
        Die Links gehören zum Journal: sie werden über Google Drive abgeglichen und kommen mit in die Sicherung.
      </p>
    </div>
  )
}

function LinkForm({
  entry,
  categories,
  allLinks,
  onSave,
  onCancel,
}: {
  entry: JournalEntry | null
  categories: string[]
  allLinks: JournalEntry[]
  onSave: (entry: JournalEntry) => Promise<void>
  onCancel: () => void
}) {
  const [title, setTitle] = useState(entry?.title ?? '')
  const [url, setUrl] = useState(entry?.url ?? '')
  const [cat, setCat] = useState(entry?.tags[0] ?? '')
  const [note, setNote] = useState(entry?.text ?? '')
  const [error, setError] = useState<string | null>(null)
  /** Address already in the list: asked once, the second save goes through. */
  const [dupOf, setDupOf] = useState<string | null>(null)
  const urlRef = useRef<HTMLInputElement>(null)
  useEffect(() => urlRef.current?.focus(), [])

  async function submit() {
    const safe = safeWebUrl(url)
    if (!safe) {
      setError('Das ist keine gültige Web-Adresse (z. B. www.fussball.at).')
      return
    }
    const dup = findDuplicateLink(allLinks, safe, entry?.id)
    if (dup && dupOf !== safe) {
      setDupOf(safe)
      setError(`Diese Adresse gibt es schon: „${linkTitle(dup)}“. Nochmal auf „Trotzdem speichern“ tippen, wenn du sie doppelt haben willst.`)
      return
    }
    const tags = cat.trim() ? [cat.trim().slice(0, MAX_CATEGORY_LENGTH)] : []
    const now = Date.now()
    await onSave(
      entry
        ? editJournalEntry(entry, { title: title.trim(), url: safe, text: note, tags }, now)
        : createJournalEntry(now, { title: title.trim(), url: safe, text: note, tags }),
    )
  }

  return (
    <form
      className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <input
        ref={urlRef}
        className={inputClass}
        placeholder="Web-Adresse, z. B. www.fussball.at"
        aria-label="Web-Adresse"
        inputMode="url"
        value={url}
        onChange={(e) => {
          setUrl(e.target.value)
          setError(null)
          setDupOf(null)
        }}
      />
      <input className={inputClass} placeholder="Name (leer = Adresse)" aria-label="Name" value={title} onChange={(e) => setTitle(e.target.value)} />
      <input
        className={inputClass}
        placeholder="Kategorie (wählen oder neu eintippen)"
        aria-label="Kategorie"
        list="link-categories"
        maxLength={MAX_CATEGORY_LENGTH}
        value={cat}
        onChange={(e) => setCat(e.target.value)}
      />
      <datalist id="link-categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <textarea className={`${inputClass} min-h-16`} placeholder="Notiz (optional)" aria-label="Notiz" value={note} onChange={(e) => setNote(e.target.value)} />
      {error && <p className="text-sm text-red-300">{error}</p>}
      <div className="flex gap-1.5">
        <button type="submit" className={`${buttonClass} bg-emerald-700 text-white hover:bg-emerald-600`}>
          {dupOf ? 'Trotzdem speichern' : 'Speichern'}
        </button>
        <button type="button" className={buttonClass} onClick={onCancel}>
          Abbrechen
        </button>
      </div>
    </form>
  )
}
