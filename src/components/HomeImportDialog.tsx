import { useRef, useState } from 'react'
import type { LibraryEntry } from '../library/library'
import { createThumbnail } from '../library/libraryActions'
import { putEntries } from '../library/libraryDb'
import { useFocusTrap } from '../hooks/useFocusTrap'
import type { HomeProgram } from '../teams/homeProgram'
import { putHomePrograms } from '../teams/homeProgramDb'
import { libraryForDrills, matchPlayers, programFromFile, type ParsedHomeFile } from '../teams/homeProgramFile'
import { createId, dateText } from '../teams/match'
import type { Team } from '../teams/team'
import { buttonClass } from './ui'

const clock = () => Date.now()

interface Props {
  file: ParsedHomeFile
  team: Team
  entries: LibraryEntry[]
  onClose: () => void
  /** The stored programme and the drills added to the library */
  onImported: (program: HomeProgram, added: LibraryEntry[]) => void
}

/** Preview of an opened home programme file: drills new or known, which players were found. */
export function HomeImportDialog({ file, team, entries, onClose, onImported }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [now] = useState(clock)
  const [withList, setWithList] = useState(true)
  const [saving, setSaving] = useState(false)
  const library = libraryForDrills(file.drills, entries, now)
  const { matched, unmatched } = matchPlayers(file.players, team)
  const known = library.ids.length - library.added.length

  async function confirm() {
    setSaving(true)
    try {
      const added = await Promise.all(library.added.map(async (e) => ({ ...e, thumbnail: await createThumbnail(e.drill) })))
      const program = programFromFile(file, team.id, library.ids, withList ? matched : new Map(), createId('home'), clock())
      if (added.length) await putEntries(added)
      await putHomePrograms([program])
      onImported(program, added)
    } catch (err) {
      console.error(err)
      setSaving(false)
      window.alert('Das Heimprogramm konnte nicht gespeichert werden.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose()
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="home-import-title"
        className="flex max-h-full w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="home-import-title" className="text-base font-semibold text-white">
          Heimprogramm öffnen
        </h2>
        <div className="rounded-lg bg-slate-800 p-3 text-sm">
          <div className="font-semibold text-white">{file.program.title || 'Heimprogramm'}</div>
          <div className="text-slate-400">
            {dateText(file.program.from)} – {dateText(file.program.to)} · {file.program.weekly ? 'Woche für Woche' : 'ganzer Zeitraum'}
          </div>
          <div className="mt-1 text-slate-300">Kommt zur Mannschaft „{team.name}“.</div>
        </div>
        <p className="text-sm text-slate-300">
          {file.drills.length === 0
            ? 'Keine Übungen in der Datei.'
            : `${file.drills.length} ${file.drills.length === 1 ? 'Übung' : 'Übungen'}: ${known} schon in der Bibliothek, ${library.added.length} ${library.added.length === 1 ? 'kommt' : 'kommen'} neu dazu.`}
        </p>
        {file.players.length > 0 ? (
          <div className="flex flex-col gap-1.5 text-sm">
            <label className="flex items-center gap-2 text-slate-200">
              <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={withList} onChange={(e) => setWithList(e.target.checked)} />
              Teilnehmerliste übernehmen ({matched.size} von {file.players.length} Spielern gefunden)
            </label>
            {withList && unmatched.length > 0 && (
              <p className="rounded-lg border border-amber-700/60 bg-amber-900/20 px-3 py-2 text-amber-200">
                Nicht im Kader gefunden (Einträge werden weggelassen): {unmatched.map((p) => [p.number, p.name].filter(Boolean).join(' ')).join(', ')}
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-400">Ohne Teilnehmerliste – die Einträge beginnen leer.</p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass} disabled={saving} onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className={`${buttonClass} !bg-emerald-700 hover:!bg-emerald-600`} disabled={saving} onClick={() => void confirm()}>
            {saving ? 'Wird gespeichert …' : 'Übernehmen'}
          </button>
        </div>
      </div>
    </div>
  )
}
