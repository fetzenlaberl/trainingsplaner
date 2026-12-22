import { useState } from 'react'
import { putEntry } from '../library/libraryDb'
import { saveDrillToLibrary } from '../library/libraryActions'
import { withTags, type LibraryEntry } from '../library/library'
import { extraSetPieceTags, filterSetPieceGroups, groupSetPieces, missingTemplates, SET_PIECE_TAG, templateTags } from '../library/setPieces'
import { fangoTemplateDrill } from '../model/fangoTemplates'
import { buttonClass } from './ui'

/** "Standards" in the library: corners, free kicks, throw-ins … drawn once, found at once. */
export function SetPiecePanel({
  entries,
  onOpen,
  onLibraryChanged,
}: {
  entries: LibraryEntry[]
  onOpen: (entry: LibraryEntry) => void
  onLibraryChanged: () => void
}) {
  const [tag, setTag] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const groups = filterSetPieceGroups(groupSetPieces(entries), tag)
  const extra = extraSetPieceTags(entries)
  const missing = missingTemplates(entries)

  async function takeOver(keys: string[]) {
    setBusy(true)
    try {
      for (const key of keys) {
        const drill = fangoTemplateDrill(key)
        const entry = await saveDrillToLibrary(drill)
        await putEntry(withTags(entry, templateTags(key), Date.now()))
      }
    } catch (err) {
      console.error(err)
      window.alert('Die Vorlage konnte nicht in die Bibliothek gelegt werden.')
    } finally {
      setBusy(false)
      onLibraryChanged()
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="mx-auto flex max-w-4xl flex-col gap-5">
        <p className="text-sm text-slate-300">
          Alle Spielzüge mit dem Schlagwort „{SET_PIECE_TAG}“, geordnet nach Ecken, Freistößen, Einwürfen … Eigene Spielzüge zeichnen, in der Bibliothek speichern und mit den
          Schlagwörtern „{SET_PIECE_TAG}“ und z. B. „Ecke“, „Angriff“ oder dem Namen der Mannschaft versehen (Schlagwörter an der Karte der Übung).
        </p>
        {extra.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter nach Schlagwort">
            <button type="button" aria-pressed={tag === null} onClick={() => setTag(null)} className={`min-h-9 rounded-full px-3 text-sm ${tag === null ? 'bg-emerald-600' : 'bg-slate-800 text-slate-300'}`}>
              Alle
            </button>
            {extra.map((t) => (
              <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(tag === t ? null : t)} className={`min-h-9 rounded-full px-3 text-sm ${tag === t ? 'bg-emerald-600' : 'bg-slate-800 text-slate-300'}`}>
                {t}
              </button>
            ))}
          </div>
        )}
        {groups.length === 0 && <p className="text-sm text-slate-400">Noch keine Standards in der Bibliothek.{missing.length > 0 ? ' Unten kannst du die fertigen Vorlagen übernehmen.' : ''}</p>}
        {groups.map((g) => (
          <section key={g.key} aria-label={g.title}>
            <h3 className="mb-2 font-semibold text-white">
              {g.title} <span className="text-sm font-normal text-slate-400">({g.entries.length})</span>
            </h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {g.entries.map((e) => (
                <li key={e.id} className="flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-900 p-2">
                  {e.thumbnail ? <img src={e.thumbnail} alt="" className="h-14 w-20 shrink-0 rounded object-cover" /> : <div className="h-14 w-20 shrink-0 rounded bg-slate-800" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-100">{e.drill.title}</p>
                    <p className="truncate text-xs text-slate-400">{(e.tags ?? []).filter((t) => t.toLocaleLowerCase('de') !== SET_PIECE_TAG.toLocaleLowerCase('de')).join(' · ')}</p>
                  </div>
                  <button type="button" className={buttonClass} onClick={() => onOpen(e)}>
                    Öffnen
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {missing.length > 0 && (
          <section aria-label="Fertige Vorlagen" className="rounded-xl border border-slate-700 bg-slate-900 p-3">
            <div className="mb-2 flex items-center gap-2">
              <h3 className="mr-auto font-semibold text-white">Fertige Vorlagen übernehmen</h3>
              <button type="button" disabled={busy} className={buttonClass} onClick={() => void takeOver(missing.map((t) => t.key))}>
                Alle {missing.length} übernehmen
              </button>
            </div>
            <ul className="flex flex-col gap-1">
              {missing.map((t) => (
                <li key={t.key} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="text-slate-100">{t.name}</span> <span className="text-slate-400">· {t.hint}</span>
                  </span>
                  <button type="button" disabled={busy} className={buttonClass} onClick={() => void takeOver([t.key])}>
                    ＋ Übernehmen
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
