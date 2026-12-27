import { describe, expect, it } from 'vitest'
import { parsePresentationSettings, DEFAULT_PRESENTATION, textFactor } from './devices'
import { presentationAction } from './keys'
import { newNotebook } from '../board/board'
import { boardBlock, createSession, freeBlock } from '../sessions/session'
import { autoNext, autoWaitMs, slidesFromNotebook, slidesFromSession, stepSlide } from './slides'

describe('presentation', () => {
  it('maps remote and keyboard keys', () => {
    expect(presentationAction('ArrowRight')).toBe('next')
    expect(presentationAction('MediaTrackPrevious')).toBe('previous')
    expect(presentationAction('Enter')).toBe('toggle')
    expect(presentationAction('GoBack')).toBe('exit')
    expect(presentationAction('x')).toBeNull()
  })

  it('keeps the slide index inside the list', () => {
    expect(stepSlide(0, 3, -1)).toBe(0)
    expect(stepSlide(2, 3, 1)).toBe(2)
    expect(stepSlide(1, 3, 1)).toBe(2)
    expect(stepSlide(5, 0, 1)).toBe(0)
  })

  it('reads settings safely', () => {
    expect(parsePresentationSettings(null)).toEqual(DEFAULT_PRESENTATION)
    const s = parsePresentationSettings({ device: 'firetv', animate: false, clock: true, points: true, textStep: 9, auto: 20, loop: true })
    expect(s).toEqual({ device: 'firetv', animate: false, clock: true, points: true, textStep: 3, auto: 20, loop: true })
    expect(parsePresentationSettings({ auto: 7 }).auto).toBe(0)
    expect(parsePresentationSettings({ device: 'toaster' }).device).toBe('laptop')
  })

  it('goes on by itself, stops at the end or starts again', () => {
    expect(autoNext(0, 3, false)).toBe(1)
    expect(autoNext(2, 3, false)).toBeNull()
    expect(autoNext(2, 3, true)).toBe(0)
    expect(autoNext(0, 1, true)).toBeNull()
    expect(autoWaitMs(10, 0)).toBe(10_000)
    expect(autoWaitMs(10, 9_500)).toBe(2000)
    expect(autoWaitMs(10, 14_000)).toBe(2000)
  })

  it('shows board pages of a notebook and of a session', () => {
    const notebook = newNotebook('Taktik', 1)
    const page = notebook.pages[0]
    expect(slidesFromNotebook(notebook).map((s) => s.page)).toEqual([page])
    const session = { ...createSession(1), blocks: [boardBlock(notebook.id, page.id, 'Alt'), freeBlock()] }
    const shown = slidesFromSession(session, [], [notebook])
    expect(shown[0].page).toBe(page)
    expect(shown[1].page).toBeUndefined()
    // Deleted page: the stored title stays
    const gone = slidesFromSession(session, [], [])
    expect(gone[0].page).toBeUndefined()
    expect(gone[0].title).toBe('Alt')
  })

  it('makes TV text bigger than tablet text', () => {
    expect(textFactor({ ...DEFAULT_PRESENTATION, device: 'appletv' })).toBeGreaterThan(textFactor({ ...DEFAULT_PRESENTATION, device: 'ipad' }))
  })
})
