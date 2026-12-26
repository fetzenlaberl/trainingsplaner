// Slides for the presentation mode ("📺 Präsentieren"): a session becomes one slide per block,
// a single drill becomes one slide. Only pictures/animation in phase 1 (no board pages yet).

import type { LibraryEntry } from '../library/library'
import { coachingPoints } from '../model/drillSections'
import type { Drill } from '../model/types'
import { phaseInfo, type TrainingSession } from '../sessions/session'

export interface Slide {
  id: string
  title: string
  /** The drill to show; null = a free block or a board page (text only) */
  drill: Drill | null
  /** Planned minutes (0 = none given) */
  minutes: number
  /** "Aufwärmen" … or empty */
  phase: string
  phaseColor: string
  points: string[]
  /** Short text under the title: the block's note, else a hint for free blocks */
  note: string
}

export function slideFromDrill(drill: Drill, id = 'drill'): Slide {
  return {
    id,
    title: drill.title,
    drill,
    minutes: 0,
    phase: '',
    phaseColor: '#94a3b8',
    points: coachingPoints(drill.sections),
    note: '',
  }
}

/** One slide per block; blocks whose drill was deleted show the stored title. */
export function slidesFromSession(session: TrainingSession, entries: LibraryEntry[]): Slide[] {
  return session.blocks.map((block) => {
    const entry = block.drillId ? entries.find((e) => e.id === block.drillId) : undefined
    const info = block.phase ? phaseInfo(block.phase) : null
    return {
      id: block.id,
      title: entry?.drill.title || block.title || 'Freier Block',
      drill: entry?.drill ?? null,
      minutes: Math.max(0, block.durationMin),
      phase: info?.name ?? '',
      phaseColor: info?.color ?? '#94a3b8',
      points: entry ? coachingPoints(entry.drill.sections) : [],
      note: block.notes.trim(),
    }
  })
}

/** Index of the next/previous slide, kept inside the list. */
export function stepSlide(index: number, count: number, direction: 1 | -1): number {
  if (count <= 0) return 0
  return Math.min(count - 1, Math.max(0, index + direction))
}
