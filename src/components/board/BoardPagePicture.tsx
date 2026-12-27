import { useEffect, useRef, useState } from 'react'
import { Layer, Stage } from 'react-konva'
import { pageSize, type BoardPage } from '../../board/board'
import { BoardPageShapes } from './BoardPageShapes'

/** A page of the drawing board, read-only and as large as its box allows (presentation mode). */
export function BoardPagePicture({ page }: { page: BoardPage }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = box.current
    if (!el) return
    const view = el.ownerDocument.defaultView ?? window
    const observer = new view.ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const paper = pageSize(page.orientation)
  const scale = Math.min(size.width / paper.width, size.height / paper.height)
  return (
    <div ref={box} className="relative h-full w-full overflow-hidden">
      {scale > 0 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Stage width={paper.width * scale} height={paper.height * scale} scaleX={scale} scaleY={scale} listening={false}>
            <Layer>
              <BoardPageShapes page={page} />
            </Layer>
          </Stage>
        </div>
      )}
    </div>
  )
}
