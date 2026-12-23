import { LINE_COLORS } from '../../lines/styles'
import { COLORABLE_TYPES, ITEM_SIZE_STEP, PLAYER_COLORS, RIM_TYPES, showsKit, SYMBOL_TYPES } from '../../items/palette'
import type { Item, Line } from '../../model/types'
import { realFigureOf } from '../../realfigures/figureList'
import { RealFigureControls } from './RealFigureControls'
import { canGaze } from '../../items/gaze'
import { RealToggle } from './RealToggle'
import { GazePopover } from './GazePopover'
import { currentScene, findElement, isLine, isZone, useDrillStore } from '../../store/drillStore'
import { hasBallHeight } from '../../lines/ballHeight'
import { BallHeightPicker } from '../BallHeightPicker'
import { ColorPopover, Popover, PopoverSection } from '../Popover'
import { buttonClass, dangerButtonClass } from '../ui'
import { AlphaSlider } from './AlphaSlider'
import { KitControls } from './KitControls'
import { BadgeControls } from './BadgeControls'
import { HalfColorControls } from './HalfColorControls'
import { canHalfColor } from '../../items/palette'
import { AllScenesButton } from './AllScenesButton'
import { LockButton } from './LockButton'
import { TiltPopover } from './TiltPopover'
import { GrassButton } from './GrassButton'
import { canLieOnGrass } from '../../perspective/upright'
import { canLabelTilt, canTilt } from '../../items/tilt'
import { MonoButton } from './MonoButton'
import { TypeInButton } from './TypeInButton'
import { Figure3dControls } from './Figure3dControls'
import { hasFigures3d } from '../../model/p3'
import { canTypeIn } from '../../animation/typeIn'
import { canBeMono } from '../../items/mono'
import { LineTypeSelect } from './LineTypeSelect'
import { StepLookPopover } from './StepLookPopover'
import { canChangeType } from '../../lines/lineType'
import { FacingButton, GlowColorPicker, GlowLookPicker, HighlightButton, PosePicker, RimPicker, ShapePicker, SpotButton, SymbolPicker } from './LookPickers'
import { SPOT_TYPES } from '../../items/spotlight'
import { OrderButtons } from './OrderButtons'
import { ArrangePopover } from './ArrangePopover'
import { RepeatPopover } from './RepeatPopover'

/** The value all of them share, or undefined when they differ. */
function common<T>(list: Item[], value: (item: Item) => T): T | undefined {
  const first = value(list[0])
  return list.every((item) => value(item) === first) ? first : undefined
}

/** Actions for several selected elements at once. */
export function MultiControls() {
  const selectedIds = useDrillStore((s) => s.selectedIds)
  const scene = useDrillStore((s) => currentScene(s))
  const insertCopies = useDrillStore((s) => s.insertCopies)
  const deleteElements = useDrillStore((s) => s.deleteElements)
  const resizeItems = useDrillStore((s) => s.resizeItems)
  const setElementsColor = useDrillStore((s) => s.setElementsColor)
  const select = useDrillStore((s) => s.select)
  const elements = selectedIds.map((id) => findElement(scene, id)).filter((el) => el !== undefined)
  const items = elements.filter((el): el is Item => !isLine(el) && !isZone(el))
  // Lines and zone borders take the color too (e.g. a whole fixed field picked with a frame).
  const colorable = elements.filter((el) => isLine(el) || isZone(el) || COLORABLE_TYPES.includes(el.type))
  const onlyItems = colorable.every((el) => !isLine(el) && !isZone(el))
  const typeLines = elements.filter((el): el is Line => isLine(el) && canChangeType(el))
  const flightLines = elements.filter((el): el is Line => isLine(el) && hasBallHeight(el.type))
  const numberedLines = elements.filter((el): el is Line => isLine(el) && el.step !== null)
  // Objects and lines have an own opacity; zones have their fill opacity instead.
  const alphaTargets = elements
  // Same look settings as "Mehr" for a single object, each for the objects that have it.
  const realItems = items.filter((i) => realFigureOf(i))
  const symbolItems = items.filter((i) => !realFigureOf(i))
  const players = symbolItems.filter((i) => i.type === 'player')
  const allPlayers = items.filter((i) => i.type === 'player')
  const symbols = symbolItems.filter((i) => SYMBOL_TYPES.includes(i.type))
  const figures = items.filter((i) => i.type === 'figure')
  const people = items.filter((i) => i.type === 'player' || i.type === 'figure')
  const arrows = players.filter((i) => i.shape !== 'shirt' && i.shape !== 'badge')
  // Border color only where a border is drawn ("with border").
  const rims = symbolItems.filter((i) => RIM_TYPES.includes(i.type) && i.symbol === undefined)
  const setLook = useDrillStore((s) => s.setItemsLook)
  const ids = (list: Item[]) => list.map((i) => i.id)
  const monoItems = items.filter((i) => canBeMono(i.type))
  const typeItems = items.filter((i) => canTypeIn(i.type))
  const tiltItems = items.filter((i) => canTilt(i) || canLabelTilt(i))
  const grassItems = symbolItems.filter((i) => canLieOnGrass(i.type))
  const spotItems = items.filter((i) => SPOT_TYPES.includes(i.type))
  const view3d = useDrillStore((s) => s.camera.on)

  return (
    <div role="group" aria-label="Mehrere bearbeiten" className="flex flex-wrap items-center gap-1.5">
      <span className="rounded-md bg-sky-500/20 px-2 py-1 text-sm font-semibold text-sky-200">
        {selectedIds.length} ausgewählt
      </span>
      {items.length > 0 && (
        <div role="group" aria-label="Größe" className="flex items-center gap-1">
          <span className="text-sm text-slate-400">Größe</span>
          <button
            type="button"
            className={buttonClass}
            aria-label="Alle kleiner"
            onClick={() => resizeItems(items.map((i) => i.id), -ITEM_SIZE_STEP)}
          >
            −
          </button>
          <button
            type="button"
            className={buttonClass}
            aria-label="Alle größer"
            onClick={() => resizeItems(items.map((i) => i.id), ITEM_SIZE_STEP)}
          >
            +
          </button>
        </div>
      )}
      {colorable.length > 0 && (
        <ColorPopover
          label="Farbe"
          colors={onlyItems ? PLAYER_COLORS : LINE_COLORS}
          value={colorable.every((el) => el.color === colorable[0].color) ? colorable[0].color : ''}
          onSelect={(color) => setElementsColor(colorable.map((el) => el.id), color)}
          custom
        />
      )}
      {typeLines.length > 0 && <LineTypeSelect lines={typeLines} />}
      {numberedLines.length > 0 && <StepLookPopover lines={numberedLines} />}
      {allPlayers.length > 0 && <RealToggle players={allPlayers} />}
      {realItems.length > 0 && <RealFigureControls items={realItems} />}
      {items.some(canGaze) && <GazePopover items={items.filter(canGaze)} />}
      {items.some(showsKit) && <KitControls items={items.filter(showsKit)} />}
      {players.some((i) => i.shape === 'badge') && <BadgeControls items={players.filter((i) => i.shape === 'badge')} />}
      {items.some(canHalfColor) && <HalfColorControls items={items.filter(canHalfColor)} />}
      {grassItems.length > 1 && <GrassButton items={grassItems} />}
      {tiltItems.length > 0 && view3d && <TiltPopover items={tiltItems} />}
      {typeItems.length > 0 && <TypeInButton ids={ids(typeItems)} on={typeItems.every((i) => i.typeIn === true)} />}
      {monoItems.length > 0 && <MonoButton ids={ids(monoItems)} on={monoItems.every((i) => i.mono === true)} />}
      <button type="button" className={buttonClass} title="Duplizieren (Strg+D)" onClick={() => insertCopies(elements)}>
        Duplizieren
      </button>
      <button
        type="button"
        className={dangerButtonClass}
        title="Löschen (Entf)"
        onClick={() => deleteElements(selectedIds)}
      >
        Löschen
      </button>
      <ArrangePopover />
      <RepeatPopover />
      <Popover label="Mehr" title="Weitere Einstellungen" align="right" width="w-96">
        {(symbols.length > 0 || people.length > 0 || rims.length > 0 || spotItems.length > 0) && (
          <PopoverSection title="Aussehen">
            <div className="flex flex-wrap items-center gap-1.5">
              {players.length > 0 && <ShapePicker value={common(players, (i) => i.shape)} onChange={(shape) => setLook(ids(players), { shape })} />}
              {symbols.length > 0 && (
                <SymbolPicker value={common(symbols, (i) => i.symbol ?? null)} onChange={(symbol) => setLook(ids(symbols), { symbol })} />
              )}
              {rims.length > 0 && <RimPicker value={common(rims, (i) => i.rim ?? '')} onChange={(rim) => useDrillStore.getState().setItemsRim(ids(rims), rim)} />}
              {figures.length > 0 && <PosePicker value={common(figures, (i) => i.pose ?? 'stand')} onChange={(pose) => setLook(ids(figures), { pose })} />}
              {spotItems.length > 0 && (
                <SpotButton on={spotItems.every((i) => i.spot)} onChange={(on) => useDrillStore.getState().setItemsSpot(ids(spotItems), on)} />
              )}
              {people.length > 0 && (
                <HighlightButton on={people.every((i) => i.highlight)} onChange={(highlight) => setLook(ids(people), { highlight })} />
              )}
              {people.length > 0 && (
                <GlowColorPicker
                  value={common(people, (i) => i.glowColor ?? '')}
                  onChange={(color) => useDrillStore.getState().setItemsGlowColor(ids(people), color)}
                />
              )}
              {people.length > 0 && (
                <GlowLookPicker
                  style={common(people, (i) => i.glowStyle ?? 'ring')}
                  size={common(people, (i) => i.glowSize ?? 1)}
                  shade={common(people, (i) => i.glowShade ?? 0)}
                  onChange={(look) => useDrillStore.getState().setItemsGlowLook(ids(people), look)}
                />
              )}
              {arrows.length > 0 && (
                <FacingButton on={arrows.every((i) => i.facing !== false)} onChange={(facing) => setLook(ids(arrows), { facing })} />
              )}
            </div>
          </PopoverSection>
        )}
        {hasFigures3d(items) && (
          <PopoverSection title="3D-Figuren">
            <Figure3dControls items={items} />
          </PopoverSection>
        )}
        {flightLines.length > 0 && (
          <PopoverSection title="Ballhöhe (Pässe und Schüsse)">
            <BallHeightPicker
              value={flightLines.every((l) => (l.height ?? 'flat') === (flightLines[0].height ?? 'flat')) ? (flightLines[0].height ?? 'flat') : ''}
              onChange={(height) => useDrillStore.getState().setLinesHeight(flightLines.map((l) => l.id), height)}
            />
          </PopoverSection>
        )}
        <PopoverSection title="Ebene und Sichtbarkeit">
          {alphaTargets.length > 0 && (
            <AlphaSlider
              ids={alphaTargets.map((e) => e.id)}
              value={alphaTargets.every((e) => (e.alpha ?? 1) === (alphaTargets[0].alpha ?? 1)) ? (alphaTargets[0].alpha ?? 1) : 1}
            />
          )}
          <OrderButtons ids={selectedIds} />
          <LockButton ids={selectedIds} locked={elements.length > 0 && elements.every((el) => el.locked === true)} />
          <AllScenesButton ids={selectedIds} />
        </PopoverSection>
      </Popover>
      <button type="button" className={buttonClass} title="Auswahl aufheben (Esc)" onClick={() => select(null)}>
        Aufheben
      </button>
    </div>
  )
}
