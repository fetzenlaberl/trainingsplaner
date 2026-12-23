import { useDrillStore } from '../../store/drillStore'
import { groupedPositions, POSITIONS } from '../../teams/team'
import type { Item } from '../../model/types'
import { ColorSwatches } from '../controls'
import { selectClass } from './options'

const LETTER_COLORS = [
  { value: '', name: 'Passend (Standard)', swatch: 'linear-gradient(135deg, #ffffff 50%, #111827 50%)' },
  { value: '#ffffff', name: 'Weiß' },
  { value: '#111827', name: 'Schwarz' },
  { value: '#facc15', name: 'Gelb' },
  { value: '#dc2626', name: 'Rot' },
  { value: '#1d4ed8', name: 'Blau' },
]

/**
 * Position icon (shape 'badge'): position code grouped by Tor/Abwehr/Mittelfeld/Angriff and the
 * letter color. Fill (Farbe) and ring (Randfarbe) use the usual player pickers.
 */
export function BadgeControls({ items }: { items: Item[] }) {
  const ids = items.map((i) => i.id)
  const codes = new Set(items.map((i) => i.position ?? ''))
  const code = codes.size === 1 ? [...codes][0] : 'mixed'
  const letters = new Set(items.map((i) => i.badgeText ?? ''))
  const letter = letters.size === 1 ? [...letters][0] : 'mixed'
  const setBadge = useDrillStore((s) => s.setItemsBadge)
  return (
    <>
      <select
        className={`${selectClass} max-w-52`}
        aria-label="Position"
        title="Kürzel im Positions-Icon"
        value={code}
        onChange={(e) => setBadge(ids, { position: e.target.value || null })}
      >
        {code === 'mixed' && <option value="mixed">Position: verschieden</option>}
        <option value="">Position: Nummer zeigen</option>
        {code !== 'mixed' && code !== '' && !POSITIONS.some((p) => p.code === code) && <option value={code}>{code}</option>}
        {groupedPositions().map((g) => (
          <optgroup key={g.group} label={g.group}>
            {g.positions.map((p) => (
              <option key={p.code} value={p.code}>
                {p.code} · {p.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <ColorSwatches label="Schrift" colors={LETTER_COLORS} value={letter} custom onSelect={(color) => setBadge(ids, { badgeText: color || null })} />
    </>
  )
}
