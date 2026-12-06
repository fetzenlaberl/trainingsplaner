import { CHANGEABLE_LINE_TYPES, LINE_TYPE_NAMES } from '../../lines/lineType'
import type { Line, LineType } from '../../model/types'
import { useDrillStore } from '../../store/drillStore'
import { selectClass } from './options'

/** Switches the kind of the selected lines (Pass, Laufweg, Dribbling, Schuss, Linie). */
export function LineTypeSelect({ lines }: { lines: Line[] }) {
  const setLinesType = useDrillStore((s) => s.setLinesType)
  const value = lines.every((l) => l.type === lines[0].type) ? lines[0].type : ''
  return (
    <label className="flex items-center gap-1 text-sm text-slate-400">
      Art
      <select
        className={selectClass}
        aria-label="Linienart"
        title="Art der Linie ändern, z. B. Pass in Laufweg"
        value={value}
        onChange={(e) => setLinesType(lines.map((l) => l.id), e.target.value as LineType)}
      >
        {value === '' && <option value="">gemischt</option>}
        {CHANGEABLE_LINE_TYPES.map((type) => (
          <option key={type} value={type}>
            {LINE_TYPE_NAMES[type]}
          </option>
        ))}
      </select>
    </label>
  )
}
