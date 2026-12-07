import { useEffect, useRef, useState } from 'react'
import type { BoardBackground } from '../../board/board'
import { drillBackground } from '../../board/pageGeometry'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import type { LibraryEntry } from '../../library/library'
import { listEntries } from '../../library/libraryDb'
import { DrillPicker } from '../DrillPicker'
import { buttonClass } from '../ui'

/** Chooses a library drill (and a scene of it) as the background of a drawing-board page. */
export function DrillBackgroundDialog({ onPick, onClose }: { onPick: (background: BoardBackground) => void; onClose: () => void }) {
  const [entries, setEntries] = useState<LibraryEntry[] | null>(null)
  const [chosen, setChosen] = useState<LibraryEntry | null>(null)
  useEffect(() => {
    void listEntries()
      .then(setEntries)
      .catch(() => setEntries([]))
  }, [])
  if (entries === null) return null
  if (!chosen) {
    return (
      <DrillPicker
        entries={entries}
        onClose={onClose}
        onPick={(entry) => {
          if (entry.drill.scenes.length > 1) setChosen(entry)
          else onPick(drillBackground(entry.drill, 0))
        }}
      />
    )
  }
  return <SceneChooser entry={chosen} onPick={(i) => onPick(drillBackground(chosen.drill, i))} onBack={() => setChosen(null)} onClose={onClose} />
}

function SceneChooser({ entry, onPick, onBack, onClose }: { entry: LibraryEntry; onPick: (index: number) => void; onBack: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  useEffect(() => ref.current?.focus(), [])
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose()
      }}
    >
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="scene-chooser-title" className="flex max-h-[85vh] w-full max-w-md flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none">
        <h2 id="scene-chooser-title" className="text-base font-semibold text-white">
          Welche Szene von „{entry.drill.title}“?
        </h2>
        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {entry.drill.scenes.map((scene, i) => (
            <li key={i}>
              <button type="button" onClick={() => onPick(i)} className="w-full rounded-lg p-2 text-left text-slate-200 hover:bg-slate-800">
                <span className="font-medium text-white">Szene {i + 1}</span>
                {scene.caption && <span className="ml-2 text-sm text-slate-400">{scene.caption}</span>}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex justify-between">
          <button type="button" className={buttonClass} onClick={onBack}>
            ← Andere Übung
          </button>
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
        </div>
      </div>
    </div>
  )
}
