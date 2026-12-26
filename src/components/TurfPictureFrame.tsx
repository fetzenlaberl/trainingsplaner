import { useContext } from 'react'
import { Rect } from 'react-konva'
import type { TurfPicture } from '../field/pitchStyle'
import { pictureHeight } from '../field/turfInk'
import { useLoadedImage } from '../import/imageCache'
import { ImagesContext } from './imagesContext'

/** Dashed frame around the picture on the turf while it is moved. */
export function TurfPictureFrame({ picture, scale }: { picture: TurfPicture; scale: number }) {
  const images = useContext(ImagesContext)
  const img = useLoadedImage(images[picture.image])
  if (!img) return null
  const height = pictureHeight(picture, img)
  return (
    <Rect
      listening={false}
      x={picture.x}
      y={picture.y}
      width={picture.size}
      height={height}
      offsetX={picture.size / 2}
      offsetY={height / 2}
      rotation={picture.turn ?? 0}
      stroke="#ffffff"
      strokeWidth={2 / scale}
      dash={[8 / scale, 6 / scale]}
    />
  )
}
