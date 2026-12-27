// Slides for the presentation mode ("📺 Präsentieren"): a session becomes one slide per block,
// a single drill becomes one slide, a notebook of the drawing board one slide per page.

import { boardPageTitle, findBoardPage, type BoardPage, type Notebook } from '../board/board'
import type { LibraryEntry } from '../library/library'
import { coachingPoints } from '../model/drillSections'
import type { Drill } from '../model/types'
import { dateText, matchPlayerLabel, matchTitle, meetingText, type Match } from '../teams/match'
import { lineupDrill, placeMatchLineup } from '../teams/matchLineup'
import type { Team } from '../teams/team'
import { phaseInfo, type TrainingSession } from '../sessions/session'

export interface Slide {
  id: string
  title: string
  /** The drill to show; null = a board page or a free block (text only) */
  drill: Drill | null
  /** Page of the drawing board to show (missing = none) */
  page?: BoardPage
  /** Planned minutes (0 = none given) */
  minutes: number
  /** "Aufwärmen" … or empty */
  phase: string
  phaseColor: string
  points: string[]
  /** Short text under the title: the block's note, else a hint for free blocks */
  note: string
  /** The note is meant for everybody (kick-off, meeting point); others stay with the coach when there is a beamer window */
  publicNote?: true
  /** Names beside the picture, e.g. the bench (missing = none) */
  list?: { title: string; items: string[] }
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

/** One slide per block; blocks whose drill or board page was deleted show the stored title. */
export function slidesFromSession(session: TrainingSession, entries: LibraryEntry[], notebooks: Notebook[] = []): Slide[] {
  return session.blocks.map((block) => {
    const entry = block.drillId ? entries.find((e) => e.id === block.drillId) : undefined
    const sketch = block.board ? findBoardPage(notebooks, block.board) : null
    const info = block.phase ? phaseInfo(block.phase) : null
    return {
      id: block.id,
      title: entry?.drill.title || sketch?.title || block.title || 'Freier Block',
      drill: entry?.drill ?? null,
      ...(sketch ? { page: sketch.page } : {}),
      minutes: Math.max(0, block.durationMin),
      phase: info?.name ?? '',
      phaseColor: info?.color ?? '#94a3b8',
      points: entry ? coachingPoints(entry.drill.sections) : [],
      note: block.notes.trim(),
    }
  })
}

/** One slide per page of a notebook. */
export function slidesFromNotebook(notebook: Notebook): Slide[] {
  return notebook.pages.map((page, i) => ({
    id: page.id,
    title: boardPageTitle(notebook, i),
    drill: null,
    page,
    minutes: 0,
    phase: '',
    phaseColor: '#94a3b8',
    points: [],
    note: '',
  }))
}

/** The match (opponent, kick-off, meeting point), then the line-up with the bench. */
export function slidesFromMatch(match: Match, team: Team): Slide[] {
  const about = [
    [dateText(match.date), match.time && `Anstoß ${match.time} Uhr`].filter(Boolean).join(' · '),
    match.place?.trim() ?? '',
    meetingText(match),
  ]
  const text = { minutes: 0, phaseColor: '#94a3b8', points: [] }
  const slides: Slide[] = [{ ...text, id: 'match', title: matchTitle(match, team.name), drill: null, phase: match.competition.trim(), note: about.filter(Boolean).join('\n'), publicNote: true }]
  const placed = placeMatchLineup(match, team)
  if (placed.places.every((p) => !p)) return slides
  const bench = [...placed.left, ...match.players.filter((p) => p.role === 'bench')].map(matchPlayerLabel)
  slides.push({
    ...text,
    id: 'lineup',
    title: 'Aufstellung',
    drill: lineupDrill(placed, team, 'Aufstellung'),
    phase: placed.formation,
    note: '',
    ...(bench.length > 0 ? { list: { title: 'Ersatzbank', items: bench } } : {}),
  })
  return slides
}

/** Slide that comes by itself after this one, or null at the end (unless it starts again). */
export function autoNext(index: number, count: number, loop: boolean): number | null {
  if (index < count - 1) return index + 1
  return loop && count > 1 ? 0 : null
}

/** A finished animation stays on screen at least this long before the next slide comes. */
const REST_MS = 2000

/** Milliseconds to wait until the next slide, for a slide already shown for `shownMs`. */
export function autoWaitMs(seconds: number, shownMs: number): number {
  return Math.max(REST_MS, seconds * 1000 - shownMs)
}

/** Index of the next/previous slide, kept inside the list. */
export function stepSlide(index: number, count: number, direction: 1 | -1): number {
  if (count <= 0) return 0
  return Math.min(count - 1, Math.max(0, index + direction))
}
