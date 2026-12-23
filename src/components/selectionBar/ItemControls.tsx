import { Figure3dControls } from './Figure3dControls'
import { hasFigures3d } from '../../model/p3'
import {
  BALL_STYLES,
  COLORABLE_TYPES,
  itemSizeStep,
  maxItemSize,
  MARKER_LETTERS,
  MARKER_NUMBERS,
  MIN_ITEM_SIZE,
  markerValues,
  PLAYER_COLORS,
  RIM_TYPES,
  ROTATABLE_TYPES,
  showsKit,
  stepMarker,
  TEXTBOX_COLORS,
} from '../../items/palette'
import type { Item } from '../../model/types'
import { realFigureOf } from '../../realfigures/figureList'
import { RealFigureControls } from './RealFigureControls'
import { canGaze } from '../../items/gaze'
import { RealToggle } from './RealToggle'
import { GazePopover } from './GazePopover'
import { useDrillStore } from '../../store/drillStore'
import { useToolStore } from '../../store/toolStore'
import { LabelInput } from '../controls'
import { MonoButton } from './MonoButton'
import { TypeInButton } from './TypeInButton'
import { canTypeIn } from '../../animation/typeIn'
import { canBeMono } from '../../items/mono'
import { ColorPopover } from '../Popover'
import { buttonClass, inputClass } from '../ui'
import { KitControls } from './KitControls'
import { HalfColorControls } from './HalfColorControls'
import { canHalfColor } from '../../items/palette'
import { FacingButton, GlowColorPicker, GlowLookPicker, HighlightButton, PosePicker, RimPicker, ShapePicker, SpotButton, SymbolPicker } from './LookPickers'
import { BadgeControls } from './BadgeControls'
import { SPOT_TYPES } from '../../items/spotlight'
import { GOAL_VIEWS, NO_FILL_OPTION, POLE_LEANS, ROTATE_STEP, SHORT_NAME_TYPES, SYMBOL_TYPES, type Part } from './options'
import { TextBoxControls, TextBoxFrame } from './TextBoxControls'
import { TextLookControls } from './TextLookControls'
import { PictureLookControls } from './PictureLookControls'
import { TiltPopover } from './TiltPopover'
import { GrassButton } from './GrassButton'
import { canLieOnGrass } from '../../perspective/upright'
import { canLabelTilt, canTilt } from '../../items/tilt'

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
  const view3d = useDrillStore((s) => s.camera.on)
  // A realistic figure is a picture: form, border and the like of the symbol do not apply.
  const real = realFigureOf(item) !== undefined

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
          onClick={() => setItemSize(item.id, item.size - itemSizeStep(item.size - 0.01))}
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
          disabled={item.size >= maxItemSize(item.type)}
          onClick={() => setItemSize(item.id, item.size + itemSizeStep(item.size))}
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

      {part === 'main' && real && <RealFigureControls items={[item]} />}
      {part === 'main' && canGaze(item) && <GazePopover items={[item]} />}
      {part === 'main' && item.type === 'ball' && (
        <ColorPopover label="Ball" colors={BALL_STYLES} value={item.color} onSelect={(color) => setItemColor(item.id, color)} />
      )}
      {part === 'main' && COLORABLE_TYPES.includes(item.type) && !showsKit(item) && (
        <ColorPopover
          label="Farbe"
          colors={PLAYER_COLORS}
          value={item.color}
          onSelect={(color) => setItemColor(item.id, color)}
          custom
        />
      )}
      {part === 'main' && showsKit(item) && <KitControls items={[item]} shirt={COLORABLE_TYPES.includes(item.type)} />}
      {part === 'main' && !real && item.type === 'player' && item.shape === 'badge' && <BadgeControls items={[item]} />}
      {part === 'main' && canHalfColor(item) && <HalfColorControls items={[item]} />}

      {part === 'more' && canTypeIn(item.type) && <TypeInButton ids={[item.id]} on={item.typeIn === true} />}
      {part === 'more' && canBeMono(item.type) && <MonoButton ids={[item.id]} on={item.mono === true} />}
      {part === 'more' && item.type === 'player' && <RealToggle players={[item]} />}
      {part === 'more' && !real && item.type === 'player' && <ShapePicker value={item.shape} onChange={(shape) => setItemShape(item.id, shape)} />}

      {part === 'more' && !real && SYMBOL_TYPES.includes(item.type) && (
        <SymbolPicker value={item.symbol ?? null} onChange={(symbol) => useDrillStore.getState().setSymbolStyle(item.id, symbol)} />
      )}

      {part === 'more' && !real && RIM_TYPES.includes(item.type) && item.symbol === undefined && (
        <RimPicker value={item.rim ?? ''} onChange={(rim) => useDrillStore.getState().setItemsRim([item.id], rim)} />
      )}

      {part === 'more' && item.type === 'figure' && (
        <PosePicker value={item.pose ?? 'stand'} onChange={(pose) => useDrillStore.getState().setItemPose(item.id, pose)} />
      )}

      {part === 'more' && hasFigures3d([item]) && <Figure3dControls items={[item]} heading />}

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

      {part === 'main' && !real && ROTATABLE_TYPES.includes(item.type) && (
        <>
          <button
            type="button"
            className={buttonClass}
            title="Um 15° gegen den Uhrzeigersinn drehen"
            aria-label="Um 15° gegen den Uhrzeigersinn drehen"
            onClick={() => rotateItem(item.id, item.rotation - ROTATE_STEP)}
          >
            ⟲
          </button>
          <button
            type="button"
            className={buttonClass}
            title="Um 15° im Uhrzeigersinn drehen"
            aria-label="Um 15° im Uhrzeigersinn drehen"
            onClick={() => rotateItem(item.id, item.rotation + ROTATE_STEP)}
          >
            ⟳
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

      {part === 'main' && item.type === 'text' && (
        <button
          type="button"
          className="min-h-10 max-w-48 truncate rounded-md bg-slate-800 px-3 text-sm text-slate-200 hover:bg-slate-700"
          title="Text bearbeiten (auch mehrzeilig)"
          onClick={() => useToolStore.getState().setEditingContentId(item.id)}
        >
          ✎ {item.label.split('\n')[0] || 'Text'}
          {item.label.includes('\n') ? ' …' : ''}
        </button>
      )}
      {part === 'main' && (item.type === 'player' || item.type === 'figure' || item.type === 'figureDummy' || SHORT_NAME_TYPES.includes(item.type)) && (
        <LabelInput
          caption={item.type === 'player' || item.type === 'figure' || item.type === 'figureDummy' ? 'Nummer' : SHORT_NAME_TYPES.includes(item.type) ? 'Kürzel' : 'Beschriftung'}
          value={item.label}
          onChange={(label) => setItemLabel(item.id, label)}
        />
      )}
      {part === 'main' && !real && canLieOnGrass(item.type) && <GrassButton items={[item]} />}
      {part === 'main' && item.type === 'text' && <TextLookControls item={item} />}
      {/* Leaning only shows in 3D: in the bar while the 3D view is on, otherwise under "Mehr". */}
      {part === (view3d ? 'main' : 'more') && (canTilt(item) || canLabelTilt(item)) && <TiltPopover items={[item]} />}
      {part === 'main' && (item.type === 'image' || item.type === 'crest') && <PictureLookControls item={item} type={item.type} />}

      {part === 'more' && SPOT_TYPES.includes(item.type) && (
        <SpotButton on={item.spot === true} onChange={(on) => useDrillStore.getState().setItemsSpot([item.id], on)} />
      )}
      {part === 'more' && (item.type === 'player' || item.type === 'figure') && (
        <>
          <LabelInput
            caption="Name"
            placeholder="für Aufstellung"
            value={item.name}
            onChange={(name) => setItemName(item.id, name)}
          />
          <HighlightButton on={item.highlight} onChange={(on) => setItemHighlight(item.id, on)} />
          <GlowColorPicker value={item.glowColor ?? ''} onChange={(color) => useDrillStore.getState().setItemsGlowColor([item.id], color)} />
          <GlowLookPicker style={item.glowStyle} size={item.glowSize} shade={item.glowShade} onChange={(look) => useDrillStore.getState().setItemsGlowLook([item.id], look)} />
          {!real && item.type === 'player' && item.shape !== 'shirt' && item.shape !== 'badge' && (
            <FacingButton on={item.facing !== false} onChange={(on) => setItemFacing(item.id, on)} />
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
            custom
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
