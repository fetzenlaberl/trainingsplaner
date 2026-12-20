import { useContext } from 'react'
import { Shape } from 'react-konva'
import type { PitchSurround } from '../field/surround'
import { useLoadedImage } from '../import/imageCache'
import { drawStadium } from '../perspective/stadiumDraw'
import type { FieldProjector } from '../perspective/upright'
import { ImagesContext } from './imagesContext'

/** High boards and stand of a stadium surround, standing up in the 3D view (under the standing items). */
export function StadiumUpright({
  surround,
  field,
  project,
  images,
}: {
  surround: PitchSurround
  field: { length: number; width: number }
  project: FieldProjector
  images?: Record<string, string>
}) {
  const contextImages = useContext(ImagesContext)
  const source = surround.crest ? (images ?? contextImages)[surround.crest] : undefined
  const crest = useLoadedImage(source)
  if (surround.kind !== 'stadium') return null
  return (
    <Shape
      listening={false}
      sceneFunc={(context) => {
        const ctx = (context as unknown as { _context: CanvasRenderingContext2D })._context
        drawStadium(ctx, project, { size: field, surround, crest })
      }}
    />
  )
}
