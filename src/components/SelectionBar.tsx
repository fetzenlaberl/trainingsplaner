import { LINE_COLORS } from '../lines/styles'
import { currentScene, findElement, isLine, isZone, useDrillStore } from '../store/drillStore'
import { ColorSwatches } from './controls'
import { Popover, PopoverSection } from './Popover'
import { buttonClass, dangerButtonClass } from './ui'
import { AllScenesButton } from './selectionBar/AllScenesButton'
import { AlphaSlider } from './selectionBar/AlphaSlider'
import { ItemControls } from './selectionBar/ItemControls'
import { LineControls } from './selectionBar/LineControls'
import { LockButton } from './selectionBar/LockButton'
import { MultiControls } from './selectionBar/MultiControls'
import type { Part } from './selectionBar/options'
import { OrderButtons } from './selectionBar/OrderButtons'
import { ZoneControls } from './selectionBar/ZoneControls'

/** Actions for the selected item, line or zone, plus duplicate and delete. */
export function SelectionBar() {
  const selected = useDrillStore((s) => findElement(currentScene(s), s.selectedId))
  const selectedCount = useDrillStore((s) => s.selectedIds.length)
  const insertCopy = useDrillStore((s) => s.insertCopy)
  const deleteElement = useDrillStore((s) => s.deleteElement)
  const setElementsColor = useDrillStore((s) => s.setElementsColor)

  if (selectedCount > 1) return <MultiControls />
  if (!selected) return null

  const controls = (part: Part) =>
    isZone(selected) ? (
      <ZoneControls zone={selected} part={part} />
    ) : isLine(selected) ? (
      <LineControls line={selected} part={part} />
    ) : (
      <ItemControls item={selected} part={part} />
    )

  return (
    <div role="group" aria-label="Auswahl bearbeiten" className="flex flex-wrap items-center gap-1.5">
      {controls('main')}
      <button
        type="button"
        className={buttonClass}
        title="Duplizieren (Strg+D)"
        onClick={() => insertCopy(selected)}
      >
        Duplizieren
      </button>
      <button
        type="button"
        className={dangerButtonClass}
        title="Löschen (Entf)"
        onClick={() => deleteElement(selected.id)}
      >
        Löschen
      </button>
      <Popover label="Mehr" title="Weitere Einstellungen" align="right" width="w-96">
        {isLine(selected) && (
          <PopoverSection title="Farbe">
            <ColorSwatches
              label="Linienfarbe"
              colors={LINE_COLORS}
              value={selected.color}
              onSelect={(color) => setElementsColor([selected.id], color)}
            />
          </PopoverSection>
        )}
        <div className="flex flex-wrap items-center gap-1.5">{controls('more')}</div>
        <PopoverSection title="Ebene und Sichtbarkeit">
          <AlphaSlider ids={[selected.id]} value={selected.alpha ?? 1} />
          <OrderButtons ids={[selected.id]} />
          <LockButton ids={[selected.id]} locked={selected.locked === true} />
          <AllScenesButton ids={[selected.id]} />
        </PopoverSection>
      </Popover>
    </div>
  )
}
