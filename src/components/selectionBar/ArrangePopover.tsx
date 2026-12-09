import { useState } from 'react'
import {
  alignSelection,
  distributeSelection,
  layoutItems,
  MAX_DIAMETER,
  MAX_SPACING,
  MIN_DIAMETER,
  MIN_SPACING,
  mirrorSelection,
  type Selection,
} from '../../items/arrange'
import type { Item, Line, Zone } from '../../model/types'
import { currentScene, findElement, isLine, isZone, useDrillStore } from '../../store/drillStore'
import { Popover, PopoverSection } from '../Popover'
import { buttonClass, inputClass } from '../ui'

const SETTINGS_KEY = 'trainingsplaner.arrange'

interface Settings {
  spacing: number
  diameter: number
  columns: number
}

function loadSettings(): Settings {
  const fallback = { spacing: 5, diameter: 12, columns: 3 }
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>
    return {
      spacing: typeof raw.spacing === 'number' ? raw.spacing : fallback.spacing,
      diameter: typeof raw.diameter === 'number' ? raw.diameter : fallback.diameter,
      columns: typeof raw.columns === 'number' ? raw.columns : fallback.columns,
    }
  } catch {
    return fallback
  }
}

function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Not remembered (e.g. private mode).
  }
}

/** "⊞ Anordnen": align, distribute, mirror and lay out the selected elements (fixed ones stay). */
export function ArrangePopover() {
  const selectedIds = useDrillStore((s) => s.selectedIds)
  const scene = useDrillStore((s) => currentScene(s))
  const orientation = useDrillStore((s) => s.pitch.orientation)
  const apply = useDrillStore((s) => s.applyArrangement)
  const [settings, setSettings] = useState(loadSettings)

  const elements = selectedIds
    .map((id) => findElement(scene, id))
    .filter((el): el is Item | Line | Zone => el !== undefined && el.locked !== true)
  const sel: Selection = {
    items: elements.filter((el): el is Item => !isLine(el) && !isZone(el)),
    lines: elements.filter((el): el is Line => isLine(el)),
    zones: elements.filter((el): el is Zone => isZone(el)),
  }
  const count = elements.length
  if (count < 2) return null
  const items = sel.items.length

  function change(next: Partial<Settings>) {
    const merged = { ...settings, ...next }
    setSettings(merged)
    saveSettings(merged)
  }

  const run = (result: Selection) => apply(result)
  const layout = (result: Item[]) => apply({ items: result, lines: [], zones: [] })
  const button = (label: string, title: string, onClick: () => void, disabled = false) => (
    <button key={label} type="button" className={buttonClass} title={title} aria-label={title} disabled={disabled} onClick={onClick}>
      {label}
    </button>
  )
  const number = (label: string, value: number, min: number, max: number, step: number, key: keyof Settings, unit: string) => (
    <label className="flex items-center gap-1 text-xs text-slate-300">
      {label}
      <input
        type="number"
        inputMode="decimal"
        className={`${inputClass} w-16 text-right`}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const v = Number(e.target.value)
          if (Number.isFinite(v) && v > 0) change({ [key]: v })
        }}
      />
      {unit}
    </label>
  )

  return (
    <Popover label="⊞ Anordnen" title="Ausrichten, verteilen, spiegeln, als Reihe/Kreis/Raster" align="right" width="w-96" closeOnPick>
      <PopoverSection title="Ausrichten (wie auf dem Bildschirm)">
        {button('⇤', 'Links ausrichten', () => run(alignSelection(sel, 'left', orientation)))}
        {button('↔', 'Waagerecht mittig ausrichten', () => run(alignSelection(sel, 'centerX', orientation)))}
        {button('⇥', 'Rechts ausrichten', () => run(alignSelection(sel, 'right', orientation)))}
        {button('⤒', 'Oben ausrichten', () => run(alignSelection(sel, 'top', orientation)))}
        {button('↕', 'Senkrecht mittig ausrichten', () => run(alignSelection(sel, 'centerY', orientation)))}
        {button('⤓', 'Unten ausrichten', () => run(alignSelection(sel, 'bottom', orientation)))}
      </PopoverSection>
      <PopoverSection title="Gleich verteilen (ab 3)">
        {button('↔ Waagerecht', 'Gleiche Abstände von links nach rechts', () => run(distributeSelection(sel, 'horizontal', orientation)), count < 3)}
        {button('↕ Senkrecht', 'Gleiche Abstände von oben nach unten', () => run(distributeSelection(sel, 'vertical', orientation)), count < 3)}
      </PopoverSection>
      <PopoverSection title="Spiegeln">
        {button('⇋ Links ↔ rechts', 'Links und rechts tauschen (Objekte, Linien und Zonen)', () => run(mirrorSelection(sel, 'horizontal', orientation)))}
        {button('⇅ Oben ↔ unten', 'Oben und unten tauschen (Objekte, Linien und Zonen)', () => run(mirrorSelection(sel, 'vertical', orientation)))}
      </PopoverSection>
      <PopoverSection title={`Objekte neu anordnen${items < 2 ? ' (mindestens 2 Objekte)' : ''}`}>
        <div className="flex w-full flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {number('Abstand', settings.spacing, MIN_SPACING, MAX_SPACING, 0.5, 'spacing', 'm')}
            {button('Reihe ↔', 'Als waagerechte Reihe', () => layout(layoutItems(sel.items, { kind: 'row', axis: 'horizontal', spacing: settings.spacing }, orientation)), items < 2)}
            {button('Reihe ↕', 'Als senkrechte Reihe', () => layout(layoutItems(sel.items, { kind: 'row', axis: 'vertical', spacing: settings.spacing }, orientation)), items < 2)}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {number('Spalten', settings.columns, 1, 20, 1, 'columns', '')}
            {button('▦ Raster', 'Als Raster (Abstand wie oben)', () => layout(layoutItems(sel.items, { kind: 'grid', columns: settings.columns, spacing: settings.spacing }, orientation)), items < 2)}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {number('Durchmesser', settings.diameter, MIN_DIAMETER, MAX_DIAMETER, 1, 'diameter', 'm')}
            {button('◯ Kreis', 'Im Kreis (der erste oben, im Uhrzeigersinn)', () => layout(layoutItems(sel.items, { kind: 'circle', diameter: settings.diameter }, orientation)), items < 2)}
          </div>
        </div>
      </PopoverSection>
      {elements.length < selectedIds.length && <p className="text-xs text-slate-400">Fixierte Elemente bleiben an ihrem Platz.</p>}
    </Popover>
  )
}
