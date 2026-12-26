import { useEffect, useMemo, useState } from 'react'
import { useCloudRevision } from '../cloud/cloudSync'
import { DEFAULT_PITCH_STYLE } from '../field/pitchStyle'
import { cleanTurfName, createTurfId, MAX_TURF_NAME, savedTurfFrom, showsSavedTurf, withSavedTurf, type SavedTurf } from '../field/savedTurf'
import { deleteSavedTurf, listSavedTurfs, putSavedTurfs } from '../field/savedTurfDb'
import { turfPreview } from '../field/turfImage'
import { useLoadedImage } from '../import/imageCache'
import { useDrillStore } from '../store/drillStore'
import { useTurfEditor } from '../store/turfEditorStore'
import { buttonClass, dangerButtonClass } from './ui'

const byName = (a: SavedTurf, b: SavedTurf) => a.name.localeCompare(b.name, 'de')

/** Part "Meine Rasen" of the turf editor: own turfs saved by name, for every drill. */
export function SavedTurfSection() {
  const pitch = useDrillStore((s) => s.pitch)
  const fieldType = useDrillStore((s) => s.fieldType)
  const images = useDrillStore((s) => s.images)
  const applySavedTurf = useDrillStore((s) => s.applySavedTurf)
  const { savedId, setSavedId, setHand } = useTurfEditor()
  const [turfs, setTurfs] = useState<SavedTurf[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const revision = useCloudRevision()

  useEffect(() => {
    let alive = true
    listSavedTurfs().then(
      (list) => alive && setTurfs(list),
      (err) => {
        console.error(err)
        if (alive) setError('Deine gespeicherten Rasen lassen sich in diesem Browser nicht laden.')
      },
    )
    return () => {
      alive = false
    }
  }, [revision])

  const shown = turfs?.find((t) => showsSavedTurf(pitch, fieldType, images, t))
  // The one last tapped or saved stays chosen while its turf is being changed.
  const chosen = turfs?.find((t) => t.id === savedId) ?? shown

  const store = async (turf: SavedTurf) => {
    try {
      await putSavedTurfs([turf])
      setTurfs((list) => [...(list ?? []).filter((t) => t.id !== turf.id), turf].sort(byName))
      setSavedId(turf.id)
      setError(null)
    } catch (err) {
      console.error(err)
      setError('Der Rasen konnte nicht gespeichert werden.')
    }
  }

  /** The turf on the pitch takes the place of a saved one, which keeps its name. */
  const overwrite = (old: SavedTurf) => store({ ...savedTurfFrom(pitch, images, old.name, old.id, Date.now()), createdAt: old.createdAt })

  const askName = (question: string, suggestion: string) => cleanTurfName(window.prompt(question, suggestion) ?? '')
  const sameName = (name: string, except?: string) => turfs?.find((t) => t.id !== except && t.name.toLocaleLowerCase('de') === name.toLocaleLowerCase('de'))

  const save = () => {
    const name = askName(`Name für diesen Rasen (höchstens ${MAX_TURF_NAME} Zeichen):`, chosen ? '' : 'Heimplatz')
    if (!name) return
    const old = sameName(name)
    if (!old) void store(savedTurfFrom(pitch, images, name, createTurfId(), Date.now()))
    else if (window.confirm(`„${old.name}“ gibt es schon. Mit dem jetzigen Rasen überschreiben?`)) void overwrite(old)
  }

  const rename = (turf: SavedTurf) => {
    const name = askName('Neuer Name:', turf.name)
    if (!name || name === turf.name) return
    if (sameName(name, turf.id)) setError(`„${name}“ gibt es schon. Bitte einen anderen Namen wählen.`)
    else void store({ ...turf, name, updatedAt: Date.now() })
  }

  const remove = async (turf: SavedTurf) => {
    if (!window.confirm(`Rasen „${turf.name}“ löschen? Übungen, die ihn verwenden, behalten ihr Aussehen.`)) return
    try {
      await deleteSavedTurf(turf.id)
      setTurfs((list) => (list ?? []).filter((t) => t.id !== turf.id))
      setSavedId(null)
      setError(null)
    } catch (err) {
      console.error(err)
      setError('Der Rasen konnte nicht gelöscht werden.')
    }
  }

  return (
    <div className="flex flex-col gap-2 border-b border-slate-800 px-3 py-3">
      <h3 className="text-sm font-semibold text-slate-100">Meine Rasen</h3>
      {turfs && turfs.length > 0 && (
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Meine Rasen">
          {turfs.map((t) => (
            <button
              key={t.id}
              type="button"
              title={t.name}
              aria-pressed={t === shown}
              onClick={() => {
                setHand(null)
                setSavedId(t.id)
                if (t !== shown) applySavedTurf(t)
              }}
              className="flex min-w-0 flex-col gap-1 text-center text-xs text-slate-200"
            >
              <TurfTile saved={t} active={t === shown} />
              <span className="truncate">{t.name}</span>
            </button>
          ))}
        </div>
      )}
      {chosen && (
        <div className="flex flex-wrap items-center gap-1">
          {chosen !== shown && (
            <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={() => void overwrite(chosen)}>
              Änderungen in „{chosen.name}“ speichern
            </button>
          )}
          <button type="button" className={buttonClass} onClick={() => rename(chosen)}>
            Umbenennen
          </button>
          <button type="button" className={dangerButtonClass} onClick={() => void remove(chosen)}>
            Löschen
          </button>
        </div>
      )}
      {turfs?.length === 0 && <p className="text-xs text-slate-400">Gib deinem Rasen einen Namen, dann steht er hier für jede Übung bereit, samt Logo oder Foto.</p>}
      {turfs && (
        <button type="button" className={`${buttonClass} self-start`} onClick={save}>
          💾 {turfs.length > 0 ? 'Als neuen Rasen speichern …' : 'Diesen Rasen speichern …'}
        </button>
      )}
      {error && <p className="text-sm text-red-300">{error}</p>}
    </div>
  )
}

/** Small picture of a saved turf on the big pitch, with its logo */
function TurfTile({ saved, active }: { saved: SavedTurf; active: boolean }) {
  const img = useLoadedImage(saved.image)
  const src = useMemo(() => turfPreview(withSavedTurf(DEFAULT_PITCH_STYLE, 'full', saved, img && 'preview'), img), [saved, img])
  return (
    <span
      className={`block aspect-[105/68] w-full rounded-md border-2 bg-cover bg-center ${active ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
      style={src ? { backgroundImage: `url(${src})` } : { background: saved.turf.dark }}
    />
  )
}
