import { actFromPose, FIGURE_3D_TYPES, FIGURE_ACTS, FIGURE_LOOKS, figureLookOf, keeperFromPose, type FigureAct } from '../../model/p3'
import type { Item } from '../../model/types'
import { useDrillStore } from '../../store/drillStore'

// Settings for the view "3D-Figuren" (`p3`): action in this scene, goalkeeper and figure look.
// For one or several selected figures; with several, a value is only shown when all agree.

const choiceClass = (on: boolean) =>
  `min-h-8 rounded-md px-2 text-sm ${on ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`

type Keeper = 'auto' | 'yes' | 'no'
const keeperOf = (i: Item): Keeper => (i.p3?.gk === undefined ? 'auto' : i.p3.gk ? 'yes' : 'no')

function same<T>(items: Item[], of: (i: Item) => T): T | undefined {
  const first = of(items[0])
  return items.every((i) => of(i) === first) ? first : undefined
}

/** `heading`: own small title (single selection; the multi selection has a section title). */
export function Figure3dControls({ items, heading = false }: { items: Item[]; heading?: boolean }) {
  const sceneIndex = useDrillStore((s) => s.sceneIndex)
  const figures = items.filter((i) => FIGURE_3D_TYPES.has(i.type))
  if (figures.length === 0) return null
  const ids = figures.map((i) => i.id)
  const store = useDrillStore.getState()
  const act = same(figures, (i) => i.p3?.act ?? 'auto')
  // a 2D pose that stands for an action (e.g. "Kopfball") is used while no own action is set
  const fromPose = act === 'auto' ? same(figures, (i) => actFromPose(i.pose)) : undefined
  const keeper = same(figures, keeperOf)
  const keeperByPose = keeper === 'auto' && figures.every((i) => keeperFromPose(i.pose) || /^(tw|tm|gk)$/i.test(i.label || ''))
  const look = same(figures, (i) => i.p3?.look)
  const chosenLook = figures.every((i) => i.p3?.look !== undefined)

  return (
    <div className="flex flex-col gap-1.5 rounded-lg bg-slate-800 p-1.5" role="group" aria-label="3D-Figuren">
      {heading && <span className="px-1 text-xs font-semibold tracking-wide text-slate-400 uppercase">3D-Figuren</span>}
      <label className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
        <span>Aktion in Szene {sceneIndex + 1}</span>
        <select
          aria-label={`Aktion in Szene ${sceneIndex + 1}`}
          className="min-h-8 rounded-md border border-slate-600 bg-slate-900 px-2 text-sm text-white"
          value={act ?? ''}
          onChange={(e) => store.setFiguresAct(ids, e.target.value as FigureAct)}
        >
          {act === undefined && <option value="">– verschieden –</option>}
          {FIGURE_ACTS.map((a) => (
            <option key={a.value} value={a.value}>
              {a.value === 'auto' && fromPose ? `Automatisch (${FIGURE_ACTS.find((x) => x.value === fromPose)?.label} aus der Haltung)` : a.label}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-1">
        <span className="px-1 text-sm text-slate-400">Torwart</span>
        {(
          [
            ['auto', keeperByPose ? 'Automatisch (ja)' : 'Automatisch', 'Nach der Beschriftung TW/TM/GK oder einer Torwart-Haltung'],
            ['yes', 'Ja', 'In 3D als Torwart (hechtet bei Schüssen)'],
            ['no', 'Nein', 'In 3D kein Torwart, auch mit TW-Beschriftung'],
          ] as [Keeper, string, string][]
        ).map(([value, label, title]) => (
          <button
            key={value}
            type="button"
            title={title}
            aria-pressed={keeper === value}
            className={choiceClass(keeper === value)}
            onClick={() => store.setFiguresKeeper(ids, value === 'auto' ? undefined : value === 'yes')}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <span className="px-1 text-sm text-slate-400">Aussehen</span>
        <button
          type="button"
          title="Haut, Haare und Bart der Figur wechseln"
          className={choiceClass(false)}
          onClick={() => store.setFiguresLook(ids, (i) => (figureLookOf(i) + 1) % FIGURE_LOOKS)}
        >
          Nächstes ↻
        </button>
        <button
          type="button"
          title="Aussehen nach dem Zufall (Standard)"
          aria-pressed={!chosenLook}
          className={choiceClass(!chosenLook)}
          onClick={() => store.setFiguresLook(ids, undefined)}
        >
          Zufall
        </button>
        {chosenLook && look !== undefined && <span className="px-1 text-sm text-slate-400 tabular-nums">{look + 1} von {FIGURE_LOOKS}</span>}
      </div>
    </div>
  )
}
