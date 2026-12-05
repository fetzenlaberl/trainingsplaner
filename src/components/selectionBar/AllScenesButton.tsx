import { idsInOtherScenes } from '../../animation/allScenes'
import { useDrillStore } from '../../store/drillStore'
import { buttonClass } from '../ui'

/**
 * "Auf alle Szenen": copies the look of the selection (type, style, size, color …) to the same
 * elements in every other scene. Only shown when one of them appears in another scene.
 */
export function AllScenesButton({ ids }: { ids: string[] }) {
  const targets = useDrillStore((s) => idsInOtherScenes(s.scenes, s.sceneIndex, ids).join(' '))
  const applyToAllScenes = useDrillStore((s) => s.applyToAllScenes)
  if (!targets) return null
  return (
    <button
      type="button"
      className={buttonClass}
      title="Aussehen (Art, Stil, Größe, Farbe …) in allen Szenen gleich machen. Freie Elemente behalten ihren Platz je Szene, fixierte werden ganz übernommen."
      onClick={() => applyToAllScenes(targets.split(' '))}
    >
      ⇉ Auf alle Szenen
    </button>
  )
}
