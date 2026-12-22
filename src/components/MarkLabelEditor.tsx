import { useDrillStore } from '../store/drillStore'
import { marksLayout, marksRange, markDefaultWeight, markDefaultStroke, MARK_COLORS, MARK_LABEL_SCALES, MARK_SHAPE_IDS, MARK_SHIFT_MAX, MARK_STROKES, MARK_TEXT_MAX, MARK_WEIGHTS } from '../field/pitchMarks'
import { ColorSwatches } from './controls'
import type { MarkStroke, MarkTweak } from '../field/pitchStyle'

const STEP = 1
const small = 'min-h-9 min-w-9 rounded-md bg-slate-800 px-2 text-sm text-slate-200 hover:bg-slate-700 disabled:opacity-40'
const tweaks0 = (m: { tweaks?: Record<string, MarkTweak> }) => m.tweaks ?? {}
const clampShift = (v: number) => Math.max(-MARK_SHIFT_MAX, Math.min(MARK_SHIFT_MAX, v))

type Key = 'dx' | 'dy' | 'mx' | 'my'

/** Own text, place and line thickness of the pressing lines, zones and functional zones (field window). */
export function MarkLabelEditor() {
  const marks = useDrillStore((s) => s.pitch.marks)
  const fieldType = useDrillStore((s) => s.fieldType)
  const setPitchMarks = useDrillStore((s) => s.setPitchMarks)
  if (!marks || !marksRange(fieldType)) return null
  // Usual texts, without the own changes; the funnel has a mark but no label.
  const usual = marksLayout({ ...marks, tweaks: undefined }, fieldType)
  const rows: { id: string; text: string | null }[] = usual.labels.filter((l) => l.id).map((l) => ({ id: l.id!, text: l.text }))
  if (marks.funnel) rows.push({ id: 'funnel', text: null })
  const usualColor = (id: string) => (usual.lines.find((l) => l.id === id) ?? usual.areas.find((a) => a.id === id))?.color ?? '#ffffff'
  const labelIds = rows.filter((r) => r.text !== null).map((r) => r.id)
  const allHidden = labelIds.length > 0 && labelIds.every((id) => tweaks0(marks)[id]?.lh)
  if (rows.length === 0) return null
  const tweaks = marks.tweaks ?? {}
  const setAllLabels = (hidden: boolean) => {
    const next = { ...tweaks }
    for (const id of labelIds) {
      const { lh: _old, ...rest } = next[id] ?? {}
      next[id] = hidden ? { ...rest, lh: true } : rest
    }
    setPitchMarks({ tweaks: next })
  }
  const change = (id: string, patch: Partial<MarkTweak>) => setPitchMarks({ tweaks: { ...tweaks, [id]: { ...tweaks[id], ...patch } } })
  const nudge = (id: string, key: Key, delta: number) => change(id, { [key]: clampShift((tweaks[id]?.[key] ?? 0) + delta) })
  const arrows = (id: string, kx: Key, ky: Key, what: string) => (
    <>
      <button type="button" className={small} aria-label={`${what} nach links`} title={`${what} nach links`} onClick={() => nudge(id, kx, -STEP)}>←</button>
      <button type="button" className={small} aria-label={`${what} nach rechts`} title={`${what} nach rechts`} onClick={() => nudge(id, kx, STEP)}>→</button>
      <button type="button" className={small} aria-label={`${what} nach oben`} title={`${what} nach oben`} onClick={() => nudge(id, ky, -STEP)}>↑</button>
      <button type="button" className={small} aria-label={`${what} nach unten`} title={`${what} nach unten`} onClick={() => nudge(id, ky, STEP)}>↓</button>
    </>
  )
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-400">Beschriftungen und Verschieben</span>
      <p className="text-xs text-slate-400">Text ändern (leer = Standard), Schild und Linie bzw. Fläche getrennt mit den Pfeilen verschieben (je 1 m; das Schild bleibt, wo es ist), Linienart und Stärke wählen.</p>
      {labelIds.length > 0 && (
        <div className="flex items-center gap-2">
          <button type="button" className={small} aria-pressed={!allHidden} onClick={() => setAllLabels(!allHidden)}>
            {allHidden ? '🏷 Alle Schilder einschalten' : '🏷 Alle Schilder ausschalten'}
          </button>
        </div>
      )}
      {rows.map((r) => {
        const t = tweaks[r.id]
        const shape = MARK_SHAPE_IDS.includes(r.id)
        const weight = t?.w ?? markDefaultWeight(r.id)
        return (
          <div key={r.id} className="flex flex-col gap-1 rounded-md border border-slate-800 p-1.5">
            {r.text !== null && (
              <div className="flex flex-wrap items-center gap-1">
                <input
                  aria-label={`Text für ${r.text}`}
                  className="min-h-9 min-w-0 flex-1 basis-36 rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-slate-200"
                  maxLength={MARK_TEXT_MAX}
                  placeholder={r.text}
                  value={t?.text ?? ''}
                  onChange={(e) => change(r.id, { text: e.target.value })}
                />
                {arrows(r.id, 'dx', 'dy', 'Schild')}
                <button type="button" className={`${small} ${t?.lh ? '' : 'bg-emerald-700 text-white'}`} aria-pressed={!t?.lh} title="Schild ein- oder ausschalten" onClick={() => change(r.id, { lh: t?.lh ? undefined : true })}>
                  {t?.lh ? 'Schild aus' : 'Schild an'}
                </button>
                <select aria-label={`Schildgröße ${r.text}`} title="Größe des Schilds" className="min-h-9 rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-slate-200" value={t?.ls ?? 1} onChange={(e) => change(r.id, { ls: Number(e.target.value) })}>
                  {MARK_LABEL_SCALES.map((o) => (
                    <option key={o.value} value={o.value}>
                      Größe {o.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {shape && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-xs text-slate-400">{r.text === null ? 'Trichter' : r.id.startsWith('line') ? 'Linie' : 'Fläche'}</span>
                {arrows(r.id, 'mx', 'my', r.text ?? 'Trichter')}
                <select
                  aria-label={`Art ${r.text ?? 'Trichter'}`}
                  title="Linienart"
                  className="min-h-9 rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-slate-200"
                  value={t?.s ?? markDefaultStroke(r.id)}
                  onChange={(e) => change(r.id, { s: e.target.value as MarkStroke })}
                >
                  {MARK_STROKES.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={`Stärke ${r.text ?? 'Trichter'}`}
                  title={r.id.startsWith('line') ? 'Linienstärke' : 'Rand der Fläche'}
                  className="min-h-9 rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-slate-200"
                  value={weight}
                  onChange={(e) => change(r.id, { w: Number(e.target.value) })}
                >
                  {MARK_WEIGHTS.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {shape && <ColorSwatches label="Farbe" colors={MARK_COLORS} value={(t?.c ?? usualColor(r.id)).toLowerCase()} custom onSelect={(c) => change(r.id, { c })} />}
            <div className="flex justify-end">
              <button type="button" className={small} title="Text, Platz und Stärke zurücksetzen" disabled={!t} onClick={() => setPitchMarks({ tweaks: { ...tweaks, [r.id]: {} } })}>
                ⟲ Zurücksetzen
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
