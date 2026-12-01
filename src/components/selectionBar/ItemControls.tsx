import { FIGURE_POSE_NAMES, FIGURE_POSE_ORDER } from '../PlayerFigures'
import {
  BALL_STYLES,
  COLORABLE_TYPES,
  ITEM_SIZE_STEP,
  MARKER_LETTERS,
  MARKER_NUMBERS,
  MAX_ITEM_SIZE,
  MIN_ITEM_SIZE,
  markerValues,
  PLAYER_COLORS,
  PLAYER_SHAPES,
  ROTATABLE_TYPES,
  showsKit,
  stepMarker,
  TEXTBOX_COLORS,
} from '../../items/palette'
import type { Item } from '../../model/types'
import { useDrillStore } from '../../store/drillStore'
import { useToolStore } from '../../store/toolStore'
import { LabelInput } from '../controls'
import { ColorPopover } from '../Popover'
import { buttonClass, inputClass } from '../ui'
import { KitControls } from './KitControls'
import { GOAL_VIEWS, NO_FILL_OPTION, POLE_LEANS, ROTATE_STEP, SHAPE_LABELS, SHORT_NAME_TYPES, SYMBOL_STYLES, SYMBOL_TYPES, type Part } from './options'
import { TextBoxControls, TextBoxFrame } from './TextBoxControls'

export function ItemControls({ item, part }: { item: Item; part: Part }) {
  const rotateItem = useDrillStore((s) => s.rotateItem)
  const setItemSize = useDrillStore((s) => s.setItemSize)
  const setAllItemSizes = useDrillStore((s) => s.setAllItemSizes)
  const setItemShape = useDrillStore((s) => s.setItemShape)
  const setItemLabel = useDrillStore((s) => s.setItemLabel)
  const setItemName = useDrillStore((s) => s.setItemName)
  const setItemHighlight = useDrillStore((s) => s.setItemHighlight)
  const setItemFacing = useDrillStore((s) => s.setItemFacing)
  const setItemColor = useDrillStore((s) => s.setItemColor)

  return (
    <>
      {part === 'main' && (
      <div role="group" aria-label="Größe" className="flex items-center gap-1">
        <button
          type="button"
          className={buttonClass}
          title="Kleiner"
          aria-label="Kleiner"
          disabled={item.size <= MIN_ITEM_SIZE}
          onClick={() => setItemSize(item.id, item.size - ITEM_SIZE_STEP)}
        >
          −
        </button>
        <span className="w-12 text-center text-sm text-slate-300 tabular-nums">
          {Math.round(item.size * 100)} %
        </span>
        <button
          type="button"
          className={buttonClass}
          title="Größer"
          aria-label="Größer"
          disabled={item.size >= MAX_ITEM_SIZE}
          onClick={() => setItemSize(item.id, item.size + ITEM_SIZE_STEP)}
        >
          +
        </button>
      </div>
      )}
      {part === 'more' && (
        <button
          type="button"
          className={buttonClass}
          title="Diese Größe für alle Objekte in allen Szenen übernehmen"
          onClick={() => setAllItemSizes(item.size)}
        >
          Größe auf alle anwenden
        </button>
      )}

      {part === 'main' && item.type === 'ball' && (
        <ColorPopover label="Ball" colors={BALL_STYLES} value={item.color} onSelect={(color) => setItemColor(item.id, color)} />
      )}
      {part === 'main' && COLORABLE_TYPES.includes(item.type) && (
        <ColorPopover
          label={showsKit(item) ? 'Hemd' : 'Farbe'}
          colors={PLAYER_COLORS}
          value={item.color}
          onSelect={(color) => setItemColor(item.id, color)}
        />
      )}
      {part === 'main' && showsKit(item) && <KitControls items={[item]} />}

      {part === 'more' && item.type === 'player' && (
        <div role="group" aria-label="Form" className="flex gap-1 rounded-lg bg-slate-800 p-1">
          {PLAYER_SHAPES.map((shape) => (
            <button
              key={shape}
              type="button"
              title={SHAPE_LABELS[shape].name}
              aria-label={SHAPE_LABELS[shape].name}
              aria-pressed={item.shape === shape}
              onClick={() => setItemShape(item.id, shape)}
              className={`min-h-8 min-w-8 rounded-md text-sm ${
                item.shape === shape ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              {SHAPE_LABELS[shape].icon}
            </button>
          ))}
        </div>
      )}

      {part === 'more' && SYMBOL_TYPES.includes(item.type) && (
        <div role="group" aria-label="Darstellung" className="flex gap-1 rounded-lg bg-slate-800 p-1" title="Bleibt für die nächsten, bis du es änderst">
          {SYMBOL_STYLES.map((o) => (
            <button
              key={o.label}
              type="button"
              aria-pressed={(item.symbol ?? null) === o.value}
              onClick={() => useDrillStore.getState().setSymbolStyle(item.id, o.value)}
              className={`min-h-8 rounded-md px-2 text-sm ${
                (item.symbol ?? null) === o.value ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      {part === 'more' && item.type === 'figure' && (
        <div role="group" aria-label="Haltung" className="flex flex-wrap gap-1 rounded-lg bg-slate-800 p-1">
          {FIGURE_POSE_ORDER.map((pose) => (
            <button
              key={pose}
              type="button"
              aria-pressed={(item.pose ?? 'stand') === pose}
              onClick={() => useDrillStore.getState().setItemPose(item.id, pose)}
              className={`min-h-8 rounded-md px-2 text-sm ${
                (item.pose ?? 'stand') === pose ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              {FIGURE_POSE_NAMES[pose]}
            </button>
          ))}
        </div>
      )}

      {part === 'more' && (item.type === 'goalFront' || item.type === 'minigoalFront') && (
        <div role="group" aria-label="Ansicht" className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-800 p-1">
          <span className="px-1 text-sm text-slate-400">Ansicht</span>
          {GOAL_VIEWS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={(item.view ?? 'front') === o.value}
              onClick={() => useDrillStore.getState().setGoalView(item.id, o.value)}
              className={`min-h-8 rounded-md px-2 text-sm ${
                (item.view ?? 'front') === o.value ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      {part === 'more' && item.type === 'discPole' && (
        <div role="group" aria-label="Neigung" className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-800 p-1">
          <span className="px-1 text-sm text-slate-400">Neigung</span>
          {POLE_LEANS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={(item.lean ?? 'right') === o.value}
              onClick={() => useDrillStore.getState().setItemLean(item.id, o.value)}
              className={`min-h-8 rounded-md px-2 text-sm ${
                (item.lean ?? 'right') === o.value ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      {part === 'main' && ROTATABLE_TYPES.includes(item.type) && (
        <>
          <button
            type="button"
            className={buttonClass}
            title="Gegen den Uhrzeigersinn drehen"
            onClick={() => rotateItem(item.id, item.rotation - ROTATE_STEP)}
          >
            ⟲ 15°
          </button>
          <button
            type="button"
            className={buttonClass}
            title="Im Uhrzeigersinn drehen"
            onClick={() => rotateItem(item.id, item.rotation + ROTATE_STEP)}
          >
            ⟳ 15°
          </button>
        </>
      )}

      {part === 'main' && item.type === 'marker' && (
        <div role="group" aria-label="Wert der Marke" className="flex items-center gap-1">
          <button
            type="button"
            className={buttonClass}
            aria-label="Vorheriger Wert"
            onClick={() => setItemLabel(item.id, stepMarker(item.label, -1))}
          >
            −
          </button>
          <select
            className={inputClass}
            aria-label="Wert"
            value={markerValues(item.label).includes(item.label) ? item.label : ''}
            onChange={(e) => setItemLabel(item.id, e.target.value)}
          >
            <optgroup label="Nummern">
              {MARKER_NUMBERS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </optgroup>
            <optgroup label="Buchstaben">
              {MARKER_LETTERS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </optgroup>
          </select>
          <button
            type="button"
            className={buttonClass}
            aria-label="Nächster Wert"
            onClick={() => setItemLabel(item.id, stepMarker(item.label, 1))}
          >
            +
          </button>
        </div>
      )}

      {part === 'main' && (item.type === 'player' || item.type === 'figure' || item.type === 'text' || SHORT_NAME_TYPES.includes(item.type)) && (
        <LabelInput
          caption={item.type === 'player' || item.type === 'figure' ? 'Nummer' : SHORT_NAME_TYPES.includes(item.type) ? 'Kürzel' : 'Beschriftung'}
          value={item.label}
          onChange={(label) => setItemLabel(item.id, label)}
        />
      )}

      {part === 'more' && (item.type === 'player' || item.type === 'figure') && (
        <>
          <LabelInput
            caption="Name"
            placeholder="für Aufstellung"
            value={item.name}
            onChange={(name) => setItemName(item.id, name)}
          />
          <button
            type="button"
            aria-pressed={item.highlight}
            title="Leuchtenden Rahmen um den Spieler anzeigen"
            onClick={() => setItemHighlight(item.id, !item.highlight)}
            className={`${buttonClass} ${item.highlight ? 'bg-yellow-500 text-slate-900 hover:bg-yellow-400' : ''}`}
          >
            ✦ Hervorheben
          </button>
          {item.type === 'player' && item.shape !== 'shirt' && (
          <button
            type="button"
            aria-pressed={item.facing !== false}
            title="Pfeil für die Blickrichtung anzeigen oder ausblenden"
            onClick={() => setItemFacing(item.id, item.facing === false)}
            className={`${buttonClass} ${item.facing !== false ? 'bg-emerald-700 hover:bg-emerald-600' : ''}`}
          >
            ➤ Richtungspfeil
          </button>
          )}
        </>
      )}

      {part === 'main' && item.type === 'crest' && (
        <button
          type="button"
          className={buttonClass}
          onClick={() => useToolStore.getState().setEditingContentId(item.id)}
        >
          {item.label ? 'Wappen ändern' : 'Wappen einfügen'}
        </button>
      )}

      {part === 'main' && item.type === 'textbox' && (
        <>
          <ColorPopover
            label="Hintergrund"
            colors={[...TEXTBOX_COLORS, NO_FILL_OPTION]}
            value={item.box?.noFill ? NO_FILL_OPTION.value : item.color}
            onSelect={(color) => {
              if (color === NO_FILL_OPTION.value) {
                useDrillStore.getState().setTextBoxStyle(item.id, { noFill: true })
                return
              }
              if (item.box?.noFill) useDrillStore.getState().setTextBoxStyle(item.id, { noFill: undefined })
              setItemColor(item.id, color)
            }}
          />
          <TextBoxFrame item={item} />
          <button
            type="button"
            className={buttonClass}
            onClick={() => useToolStore.getState().setEditingContentId(item.id)}
          >
            Text bearbeiten
          </button>
        </>
      )}
      {part === 'more' && item.type === 'textbox' && <TextBoxControls item={item} />}
    </>
  )
}
