import type { Item } from '../../model/types'
import { personsOf, REAL_FIGURES, realFigureOf } from '../../realfigures/figureList'
import { useDrillStore } from '../../store/drillStore'
import { FigureThumb } from '../FigureThumb'
import { Popover, PopoverSection } from '../Popover'
import { buttonClass, toggleButtonClass } from '../ui'

/** Realistic figures (one or several): pose with preview pictures, person, direction, ball and shadow. */
export function RealFigureControls({ items }: { items: Item[] }) {
  const setPose = useDrillStore((s) => s.setRealPose)
  const setPerson = useDrillStore((s) => s.setRealPerson)
  const setShadow = useDrillStore((s) => s.setRealShadow)
  const turn = useDrillStore((s) => s.turnRealFigures)
  const figures = items.map((i) => realFigureOf(i)).filter((f) => f !== undefined)
  const first = figures[0]
  if (!first) return null
  const ids = items.filter((i) => realFigureOf(i)).map((i) => i.id)
  const sameGroup = figures.every((f) => f.group === first.group)
  const person = figures.every((f) => f.person === first.person) ? first.person : undefined
  const pose = figures.every((f) => f.id === first.id) ? first.id : undefined
  const persons = personsOf(first.group)
  // Only poses that exist with and without ball have the choice.
  const balls = items.filter((i) => realFigureOf(i)?.ball === 'optional')
  const ball = balls.length > 0 && balls.every((i) => i.real?.ball === true)
  const setBall = useDrillStore.getState().setRealBall
  const shadow = items.every((i) => i.real?.noShadow !== true)

  return (
    <>
      {sameGroup && (
        <Popover label={pose ? first.name : 'Haltung'} title="Haltung der Figur wählen" width="w-96">
          {persons.length > 1 && (
            <PopoverSection title="Person (in allen Szenen)">
              <div className="flex flex-wrap gap-1.5">
                {persons.map((p) => (
                  <button key={p} type="button" aria-pressed={person === p} className={toggleButtonClass(person === p)} onClick={() => setPerson(ids, p)}>
                    {p}
                  </button>
                ))}
              </div>
            </PopoverSection>
          )}
          {person && (
            <PopoverSection title="Haltung in dieser Szene">
              <div className="grid grid-cols-4 gap-1.5">
                {REAL_FIGURES.filter((f) => f.group === first.group && f.person === person).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={pose === f.id}
                    onClick={() => setPose(ids, f.id)}
                    className={`flex flex-col items-center gap-1 rounded-md border-2 p-1 text-center text-[11px] leading-tight wrap-anywhere text-slate-200 ${
                      pose === f.id ? 'border-emerald-500 bg-slate-800' : 'border-transparent hover:bg-slate-800'
                    }`}
                  >
                    <FigureThumb id={f.id} className="h-20 w-full" />
                    {f.name}
                  </button>
                ))}
              </div>
            </PopoverSection>
          )}
          <p className="text-xs text-slate-400">Körper: MakeHuman (CC0) · Gehen, Laufen, Pass und Schuss: CMU Motion Capture Database</p>
        </Popover>
      )}
      <button type="button" className={buttonClass} title="Um 45° gegen den Uhrzeigersinn drehen" aria-label="Um 45° gegen den Uhrzeigersinn drehen" onClick={() => turn(ids, -1)}>
        ⟲
      </button>
      <button type="button" className={buttonClass} title="Um 45° im Uhrzeigersinn drehen" aria-label="Um 45° im Uhrzeigersinn drehen" onClick={() => turn(ids, 1)}>
        ⟳
      </button>
      {balls.length > 0 && (
        <button type="button" aria-pressed={ball} className={toggleButtonClass(ball)} title="Ball der Haltung mitzeichnen (gilt für diese Szene); aus, wenn die Übung einen eigenen Ball hat" onClick={() => setBall(balls.map((i) => i.id), !ball)}>
          Ball im Bild
        </button>
      )}
      <button type="button" aria-pressed={shadow} className={toggleButtonClass(shadow)} title="Schatten der Figur ein- oder ausschalten" onClick={() => setShadow(ids, !shadow)}>
        Schatten
      </button>
    </>
  )
}
