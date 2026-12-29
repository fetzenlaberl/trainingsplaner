import { useMemo, useRef, useState } from 'react'
import { useCloudSync } from '../cloud/cloudSync'
import { DescriptionBlockList } from '../components/DrillDescriptionView'
import { DrillPlayer } from '../components/DrillPlayer'
import { buttonClass } from '../components/ui'
import { getViewport } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { createThumbnail } from '../library/libraryActions'
import { listEntries, putEntries } from '../library/libraryDb'
import { descriptionBlocks } from '../model/descriptionBlocks'
import { drillInfoLine } from '../model/drillInfo'
import type { Drill } from '../model/types'
import { useJumpStore } from '../search/jumpStore'
import { phaseInfo, scheduleRows, sessionMetaLine, totalMinutes } from '../sessions/session'
import { putSession } from '../sessions/sessionDb'
import { useViewStore } from '../store/viewStore'
import { libraryForSession, sessionFromShared, type SharedSession } from './sessionShare'

const PRIMARY = `${buttonClass} bg-emerald-700 hover:bg-emerald-600`

/**
 * A training session behind a short link: plan and drills to look at (one drill open at a time),
 * and taking all of it over into the own app.
 */
export function SharedSessionView({ shared, onClose }: { shared: SharedSession; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  // Only for showing: the same helpers as for own sessions.
  const session = useMemo(() => sessionFromShared(shared, shared.drills.map((_, i) => String(i)), 0), [shared])
  const [open, setOpen] = useState<number | null>(() => {
    const first = shared.blocks.findIndex((b) => b.drill !== null)
    return first < 0 ? null : first
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function take() {
    setBusy(true)
    setError(null)
    try {
      const now = Date.now()
      const { ids, added } = libraryForSession(shared, await listEntries(), now)
      const entries = []
      for (const entry of added) entries.push({ ...entry, thumbnail: await createThumbnail(entry.drill) })
      if (entries.length > 0) await putEntries(entries)
      const own = sessionFromShared(shared, ids, now)
      await putSession(own)
      // Lists that are already on screen load again.
      useCloudSync.setState((s) => ({ revision: s.revision + 1 }))
      useViewStore.getState().setView('sessions')
      useJumpStore.getState().jump({ kind: 'session', id: own.id })
      onClose()
    } catch (err) {
      console.error(err)
      setError('Das Übernehmen ist fehlgeschlagen. Möglicherweise erlaubt dieser Browser (z. B. im privaten Modus) keine dauerhafte Speicherung.')
      setBusy(false)
    }
  }

  const { plan } = shared
  return (
    <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="shared-session-title" className="fixed inset-0 z-50 flex flex-col bg-slate-950 outline-none">
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-700 bg-slate-900 px-4 py-3">
        <div className="min-w-0 flex-1 basis-56">
          <h1 id="shared-session-title" className="text-lg font-semibold text-white">
            {plan.title || 'Trainingseinheit'}
          </h1>
          <p className="text-sm text-slate-400">{[sessionMetaLine(session), `${totalMinutes(session)} min`].filter(Boolean).join(' · ')}</p>
        </div>
        <button type="button" className={buttonClass} onClick={onClose}>
          Schließen
        </button>
        <button type="button" className={PRIMARY} disabled={busy} onClick={() => void take()}>
          {busy ? 'Übernimmt …' : 'In meine App übernehmen'}
        </button>
        {error && (
          <p role="alert" className="basis-full text-sm text-red-400">
            {error}
          </p>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          {plan.goal.trim() && (
            <p className="text-sm text-slate-200">
              <span className="font-semibold text-white">Ziel: </span>
              {plan.goal}
            </p>
          )}
          {plan.notes.trim() && <p className="text-sm whitespace-pre-line text-slate-300">{plan.notes}</p>}
          <ol className="flex flex-col gap-2">
            {scheduleRows(session).map(({ block, number, time }, i) => {
              const index = shared.blocks[i].drill
              const drill = index === null ? null : shared.drills[index]
              const phase = block.phase ? phaseInfo(block.phase) : null
              const head = (
                <>
                  <span className="w-6 shrink-0 text-right font-semibold text-slate-400">{number}.</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-white">{block.title || 'Freier Block'}</span>
                    <span className="block text-xs text-slate-400 tabular-nums">{[time, `${block.durationMin} min`, phase?.name].filter(Boolean).join(' · ')}</span>
                  </span>
                </>
              )
              return (
                <li key={block.id} className="overflow-hidden rounded-xl border border-l-4 border-slate-700 bg-slate-900" style={phase ? { borderLeftColor: phase.color } : undefined}>
                  {drill ? (
                    <button type="button" aria-expanded={open === i} className="flex w-full items-center gap-3 p-3 text-left hover:bg-slate-800" onClick={() => setOpen(open === i ? null : i)}>
                      {head}
                      <span className="shrink-0 text-sm text-emerald-300">{open === i ? '▾ Übung' : '▸ Übung'}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-3 p-3">{head}</div>
                  )}
                  {block.notes.trim() && <p className="px-3 pb-3 pl-12 text-sm whitespace-pre-line text-slate-300">{block.notes}</p>}
                  {drill && open === i && <SharedDrill drill={drill} />}
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </div>
  )
}

function SharedDrill({ drill }: { drill: Drill }) {
  const blocks = descriptionBlocks(drill.description, drill.sections, drillInfoLine(drill.info))
  // As high as the field needs at this width (plus the scene bar), so a phone shows no empty bands.
  const field = viewRect(getViewport(drill.fieldType, drill.pitch.area, drill.pitch.surround), drill.pitch.orientation)
  return (
    <div className="flex flex-col gap-3 border-t border-slate-700 p-3">
      <div style={{ height: `min(65dvh, 28rem, calc(${(100 * field.height) / field.width}vw + 3.5rem))` }}>
        <DrillPlayer drill={drill} />
      </div>
      {blocks.length > 0 && (
        <div className="text-sm text-slate-200">
          <DescriptionBlockList blocks={blocks} />
        </div>
      )}
    </div>
  )
}
