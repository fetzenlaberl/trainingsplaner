import { useDrillStore } from '../store/drillStore'
import { marksLayout, marksRange, MARK_SHIFT_MAX, MARK_TEXT_MAX } from '../field/pitchMarks'
import type { MarkTweak } from '../field/pitchStyle'

const STEP = 1
const small = 'min-h-9 min-w-9 rounded-md bg-slate-800 px-2 text-sm text-slate-200 hover:bg-slate-700 disabled:opacity-40'

/** Own text and place for the labels of pressing lines, zones and functional zones (field window). */
export function MarkLabelEditor() {
  const marks = useDrillStore((s) => s.pitch.marks)
  const fieldType = useDrillStore((s) => s.fieldType)
  const setPitchMarks = useDrillStore((s) => s.setPitchMarks)
  if (!marks || !marksRange(fieldType)) return null
  // Usual texts and places, without the own changes.
  const usual = marksLayout({ ...marks, tweaks: undefined }, fieldType).labels.filter((l) => l.id)
  if (usual.length === 0) return null
  const tweaks = marks.tweaks ?? {}
  const change = (id: string, patch: Partial<MarkTweak>) => setPitchMarks({ tweaks: { ...tweaks, [id]: { ...tweaks[id], ...patch } } })
  const nudge = (id: string, key: 'dx' | 'dy', delta: number) => {
    const now = tweaks[id]?.[key] ?? 0
    change(id, { [key]: Math.max(-MARK_SHIFT_MAX, Math.min(MARK_SHIFT_MAX, now + delta)) })
  }
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-400">Beschriftungen</span>
      <p className="text-xs text-slate-400">Text ändern (leer = Standard) und das Schild verschieben (Pfeile, je 1 m).</p>
      {usual.map((l) => {
        const t = tweaks[l.id!]
        return (
          <div key={l.id} className="flex flex-wrap items-center gap-1">
            <input
              aria-label={`Text für ${l.text}`}
              className="min-h-9 min-w-0 flex-1 basis-36 rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-slate-200"
              maxLength={MARK_TEXT_MAX}
              placeholder={l.text}
              value={t?.text ?? ''}
              onChange={(e) => change(l.id!, { text: e.target.value })}
            />
            <button type="button" className={small} aria-label="Nach links" title="Nach links" onClick={() => nudge(l.id!, 'dx', -STEP)}>←</button>
            <button type="button" className={small} aria-label="Nach rechts" title="Nach rechts" onClick={() => nudge(l.id!, 'dx', STEP)}>→</button>
            <button type="button" className={small} aria-label="Nach oben" title="Nach oben" onClick={() => nudge(l.id!, 'dy', -STEP)}>↑</button>
            <button type="button" className={small} aria-label="Nach unten" title="Nach unten" onClick={() => nudge(l.id!, 'dy', STEP)}>↓</button>
            <button type="button" className={small} aria-label="Zurücksetzen" title="Text und Platz zurücksetzen" disabled={!t} onClick={() => setPitchMarks({ tweaks: { ...tweaks, [l.id!]: {} } })}>⟲</button>
          </div>
        )
      })}
    </div>
  )
}
