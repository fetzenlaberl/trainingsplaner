import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { buttonClass } from '../components/ui'
import { isEditorDirty, saveDrillToLibrary, unlinkEditor } from '../library/libraryActions'
import { FIELD_TYPE_LABELS } from '../field/dimensions'
import { DrillFileError } from '../model/serialize'
import type { Drill } from '../model/types'
import { useDrillStore } from '../store/drillStore'
import { usePlaybackStore } from '../store/playbackStore'
import { useViewStore } from '../store/viewStore'
import { decodeDrillHash, hasDrillHash } from './shareLink'
import { drillFromPayload, onlineConfig, OnlineError, readShare, SHARE_HASH_KEY, shareTokenFromHash } from './onlineShare'
import { sessionFromPayload, type SharedSession } from './sessionShare'
import { SharedSessionView } from './SharedSessionView'

const PRIMARY = `${buttonClass} bg-emerald-700 hover:bg-emerald-600`

const DISCARD_QUESTION =
  'Die Übung im Editor hat Änderungen, die nicht in der Bibliothek gespeichert sind. Trotzdem die geteilte Übung öffnen?'

type Incoming = { drill: Drill } | { session: SharedSession } | { error: string } | { loading: true }

/** Reads a shared drill from the address once and removes it, so a reload does not ask again. */
function takeSharedDrill(): Incoming | null {
  const { hash, pathname, search } = window.location
  if (!hasDrillHash(hash)) return null
  window.history.replaceState(window.history.state, '', pathname + search)
  try {
    return { drill: decodeDrillHash(hash) }
  } catch (err) {
    return { error: err instanceof DrillFileError ? err.message : 'Der Link konnte nicht gelesen werden.' }
  }
}

/** Fetches the drill or session of a short link ("#teilen=TOKEN") from the online storage. */
async function fetchShortLink(token: string): Promise<Incoming> {
  try {
    const answer = await readShare(token)
    if (answer.kind !== 'session' && answer.kind !== 'drill') return { error: 'Der Link stammt aus einer neueren Version des Trainingsplaners. Bitte zuerst die App aktualisieren.' }
    return answer.kind === 'session' ? { session: sessionFromPayload(answer.data) } : { drill: drillFromPayload(answer.data) }
  } catch (err) {
    if (err instanceof OnlineError) return { error: err.message }
    if (err instanceof DrillFileError) return { error: err.message }
    return { error: 'Der Link konnte nicht gelesen werden.' }
  }
}

/**
 * Reads a short link from the address once and removes it. Without the online storage in this
 * build the link cannot be opened (message instead of silence).
 */
function takeShortLink(): string | null {
  const { hash, pathname, search } = window.location
  const token = shareTokenFromHash(hash)
  if (!token) return null
  window.history.replaceState(window.history.state, '', pathname + search)
  return token
}

/**
 * Watches the address for a shared drill ("#uebung=…" with the drill inside, "#teilen=…" a short
 * link whose drill is fetched online), at start and while the app is open (e.g. a link opened in
 * the installed app), and asks whether to take it over.
 */
export function SharedDrillGate() {
  const [incoming, setIncoming] = useState<Incoming | null>(() => takeSharedDrill() ?? (shareTokenFromHash(window.location.hash) ? { loading: true } : null))

  useEffect(() => {
    const openShort = (token: string) => {
      if (!onlineConfig()) {
        setIncoming({ error: 'Dieser Kurzlink lässt sich in dieser App nicht öffnen (Online-Speicher nicht eingerichtet).' })
        return
      }
      setIncoming({ loading: true })
      void fetchShortLink(token).then((next) => {
        // A session is read for a while: with the link back in the address a reload shows it again.
        if ('session' in next) window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#${SHARE_HASH_KEY}=${token}`)
        setIncoming(next)
      })
    }
    const onHashChange = () => {
      const next = takeSharedDrill()
      if (next) {
        setIncoming(next)
        return
      }
      const token = takeShortLink()
      if (token) openShort(token)
    }
    // a short link in the address at start
    const token = takeShortLink()
    if (token) openShort(token)
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  if (!incoming) return null
  if ('session' in incoming) {
    return (
      <SharedSessionView
        shared={incoming.session}
        onClose={() => {
          takeShortLink()
          setIncoming(null)
        }}
      />
    )
  }
  return <SharedDrillDialog incoming={incoming} onClose={() => setIncoming(null)} />
}

function SharedDrillDialog({ incoming, onClose }: { incoming: Exclude<Incoming, { session: SharedSession }>; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  const onCloseRef = useRef(onClose)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function open(drill: Drill) {
    if (isEditorDirty() && !window.confirm(DISCARD_QUESTION)) return
    usePlaybackStore.getState().stop()
    useDrillStore.getState().loadDrill(drill)
    unlinkEditor(null) // not in the library yet
    useViewStore.getState().setView('editor')
    onClose()
  }

  async function save(drill: Drill) {
    setBusy(true)
    setError(null)
    try {
      await saveDrillToLibrary(drill)
      useViewStore.getState().setView('library')
      onClose()
    } catch (err) {
      console.error(err)
      setError('Speichern in der Bibliothek ist fehlgeschlagen. Mit „Öffnen“ lässt sich die Übung trotzdem ansehen.')
      setBusy(false)
    }
  }

  const loading = 'loading' in incoming
  const drill = 'drill' in incoming ? incoming.drill : null
  const scenes = drill?.scenes.length ?? 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shared-title"
        className="flex w-full max-w-sm flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="shared-title" className="text-base font-semibold text-white">
          {loading ? 'Link wird geöffnet …' : drill ? 'Übung übernehmen?' : 'Link lässt sich nicht öffnen'}
        </h2>
        {drill ? (
          <>
            <p className="text-sm text-slate-300">Jemand hat dir eine Übung geschickt:</p>
            <div className="rounded-md bg-slate-800 p-3">
              <p className="font-semibold text-white">{drill.title || 'Unbenannte Übung'}</p>
              <p className="text-xs text-slate-400">
                {FIELD_TYPE_LABELS[drill.fieldType]} · {scenes} {scenes === 1 ? 'Szene' : 'Szenen'}
              </p>
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-300">{'error' in incoming ? incoming.error : 'Der Inhalt wird geholt …'}</p>
        )}
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            {drill || loading ? 'Abbrechen' : 'OK'}
          </button>
          {drill && (
            <>
              <button type="button" className={buttonClass} disabled={busy} onClick={() => void save(drill)}>
                {busy ? 'Speichert …' : 'In Bibliothek speichern'}
              </button>
              <button type="button" className={PRIMARY} disabled={busy} onClick={() => open(drill)}>
                Öffnen
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
