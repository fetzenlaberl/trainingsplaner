import { LINE_COLORS, lineHead, lineTail } from '../../lines/styles'
import { isFreehand } from '../../lines/freehand'
import type { Line } from '../../model/types'
import { currentScene, useDrillStore } from '../../store/drillStore'
import { nextStep } from '../../lines/steps'
import { LineStylePicker } from '../LineStylePicker'
import { LineEndPicker } from '../LineEndPicker'
import { BallHeightPicker } from '../BallHeightPicker'
import { hasBallHeight } from '../../lines/ballHeight'
import { ColorPopover, PopoverSection } from '../Popover'
import { buttonClass } from '../ui'
import type { Part } from './options'
import { canChangeType } from '../../lines/lineType'
import { LineTypeSelect } from './LineTypeSelect'

export function LineControls({ line, part }: { line: Line; part: Part }) {
  const setLineSmooth = useDrillStore((s) => s.setLineSmooth)
  const clearLineBends = useDrillStore((s) => s.clearLineBends)
  const setLineStyle = useDrillStore((s) => s.setLineStyle)
  const setLineStep = useDrillStore((s) => s.setLineStep)
  const setElementsColor = useDrillStore((s) => s.setElementsColor)
  const sceneLines = useDrillStore((s) => currentScene(s).lines)

  if (part === 'more') {
    const ends = (
      <>
        {hasBallHeight(line.type) && (
          <PopoverSection title="Ballhöhe">
            <BallHeightPicker value={line.height ?? 'flat'} onChange={(height) => useDrillStore.getState().setLinesHeight([line.id], height)} />
          </PopoverSection>
        )}
        <PopoverSection title="Pfeilspitzen und Enden">
          <LineEndPicker
            head={lineHead(line)}
            tail={lineTail(line)}
            onHead={(head) => head !== 'auto' && setLineStyle(line.id, { head })}
            onTail={(tail) => setLineStyle(line.id, { tail })}
          />
        </PopoverSection>
      </>
    )
    return line.points.length > 2 && !isFreehand(line.type) ? (
      <>
        {ends}
        <button
          type="button"
          className={buttonClass}
          title={line.smooth ? 'Biegungen als Ecken zeigen' : 'Biegungen als weiche Kurve zeigen'}
          onClick={() => setLineSmooth(line.id, !line.smooth)}
        >
          {line.smooth ? 'Biegungen eckig' : 'Biegungen rund'}
        </button>
        <button type="button" className={buttonClass} onClick={() => clearLineBends(line.id)}>
          Alle Biegungen entfernen
        </button>
      </>
    ) : (
      ends
    )
  }

  return (
    <>
      {canChangeType(line) && <LineTypeSelect lines={[line]} />}
      <div role="group" aria-label="Schritt-Nummer" className="flex items-center gap-1">
        <span className="text-sm text-slate-400">Schritt</span>
        {line.step === null ? (
          <button type="button" className={buttonClass} onClick={() => setLineStep(line.id, nextStep(sceneLines))}>
            + Nummer
          </button>
        ) : (
          <>
            <button
              type="button"
              className={buttonClass}
              aria-label="Kleinere Nummer"
              disabled={line.step <= 1}
              onClick={() => setLineStep(line.id, line.step! - 1)}
            >
              −
            </button>
            <span className="w-6 text-center text-sm font-semibold text-white tabular-nums">{line.step}</span>
            <button type="button" className={buttonClass} aria-label="Größere Nummer" onClick={() => setLineStep(line.id, line.step! + 1)}>
              +
            </button>
            <button type="button" className={buttonClass} title="Nummer entfernen" onClick={() => setLineStep(line.id, null)}>
              ohne
            </button>
          </>
        )}
      </div>
      <LineStylePicker
        pattern={line.pattern}
        weight={line.weight}
        onPattern={(pattern) => {
          if (pattern !== 'auto') setLineStyle(line.id, { pattern })
        }}
        onWeight={(weight) => setLineStyle(line.id, { weight })}
      />
      <ColorPopover
        label="Farbe"
        colors={LINE_COLORS}
        value={line.color}
        onSelect={(color) => setElementsColor([line.id], color)}
      />
    </>
  )
}
