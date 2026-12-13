import type { ReactNode } from 'react'
import { Group } from 'react-konva'
import { revealRows, type RevealRow } from '../animation/typeIn'

/**
 * Shows only the typed part of a text (phase AB4): the rows are uncovered one after the other
 * in small steps. `rotation` is the rotation the rows are measured in; the children keep theirs.
 */
export function TypeReveal({ rows, progress, step, rotation = 0, children }: { rows: RevealRow[]; progress: number | undefined; step: number; rotation?: number; children: ReactNode }) {
  if (progress === undefined || progress >= 1) return <>{children}</>
  const visible = revealRows(rows, progress, step)
  return (
    <Group
      rotation={rotation}
      listening={false}
      clipFunc={(ctx) => {
        visible.forEach((r, i) => {
          // A little room for outlines, glow and the first letter's edge; between rows none,
          // so that accents of the next row do not show early.
          const pad = r.h * 0.15
          const top = i === 0 ? pad : 0
          const bottom = i === visible.length - 1 && visible.length === rows.length ? pad : 0
          ctx.rect(r.x - pad, r.y - top, r.w + pad, r.h + top + bottom)
        })
      }}
    >
      <Group rotation={-rotation}>{children}</Group>
    </Group>
  )
}
