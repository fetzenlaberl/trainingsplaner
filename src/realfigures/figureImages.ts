// Loads, colors and keeps the pictures of realistic figures. A sheet is big, so sheets are
// worked on one after the other, at half resolution, and released right after coloring; only the
// finished, cropped figures stay (a limited number, the longest unused go first).

import { useEffect, useMemo, useState } from 'react'
import { frameAt, totalDuration } from '../animation/interpolate'
import type { MotionOptions } from '../animation/stepTiming'
import { viewRotation, type Orientation } from '../field/orientation'
import type { Item, Scene } from '../model/types'
import { projectedRotation, type FieldProjector } from '../perspective/upright'
import { directionIndex, pictureName, realFigureOf, UNITS_PER_PIXEL, type FigurePack } from './figureList'
import { paintFigure, type PixelBox } from './figurePaint'

export interface FigureSpec {
  key: string
  name: string
  pack: FigurePack
  colors: string[]
  shadow: boolean
}

export interface FigureBox {
  x: number
  y: number
  width: number
  height: number
}

/** A finished picture; all boxes in item units (meters at size 1) relative to the foot point. */
export interface PaintedFigure extends FigureBox {
  /** The picture in halving sizes, so that small figures on the pitch do not flicker */
  levels: HTMLCanvasElement[]
  /** The figure without its shadow (grip and selection frame) */
  body: FigureBox
}

/** Working resolution; a figure is still over 300 pixels high. */
const RESOLUTION = 0.5
const LEVELS = 4
/** Finished figures kept; fewer on phones and tablets, which have less memory for canvases. */
const MAX_KEPT = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches ? 90 : 180

/** Grip of a figure whose picture is not there yet: a standing person. */
export const DEFAULT_BODY: FigureBox = { x: -0.5, y: -2.2, width: 1, height: 2.3 }

type FigureItem = Pick<Item, 'type' | 'color' | 'kit' | 'real'>

/** Which picture an item needs when it looks to `screenDegrees` on the screen; null = not a realistic figure. */
export function figureSpec(item: FigureItem, screenDegrees: number): FigureSpec | null {
  const figure = realFigureOf(item)
  if (!figure) return null
  const name = pictureName(figure, directionIndex(screenDegrees), item.real?.ball === true)
  // Shirt or jacket, then shorts (white) and socks (like the shirt).
  const colors = [item.color, item.kit?.shorts || '#ffffff', item.kit?.socks || item.color].slice(0, figure.pack.masks)
  const shadow = item.real?.noShadow !== true
  return { key: [name, shadow ? 's' : '-', ...colors].join('|'), name, pack: figure.pack, colors, shadow }
}

/** The pictures of items on the flat field. */
export function flatFigureSpecs(items: (FigureItem & { rotation: number })[], orientation: Orientation): FigureSpec[] {
  return items.map((i) => figureSpec(i, i.rotation + viewRotation(orientation))).filter((s) => s !== null)
}

/** The pictures of items standing in the tilted view. */
export function uprightFigureSpecs(items: (FigureItem & { x: number; y: number; rotation: number })[], project: FieldProjector): FigureSpec[] {
  return items.map((i) => (realFigureOf(i) ? figureSpec(i, projectedRotation(project, i.x, i.y, i.rotation)) : null)).filter((s) => s !== null)
}

const kept = new Map<string, PaintedFigure>()
/** Pictures an export needs until it is done, with the number of exports holding them */
const held = new Map<string, { figure: PaintedFigure; count: number }>()

function finished(key: string): PaintedFigure | undefined {
  const figure = kept.get(key)
  if (!figure) return held.get(key)?.figure
  // Move to the end: used just now.
  kept.delete(key)
  kept.set(key, figure)
  return figure
}

interface Job {
  spec: FigureSpec
  /** Number of places waiting for it; without any it is skipped */
  wanted: number
  promise: Promise<PaintedFigure | null>
  resolve: (figure: PaintedFigure | null) => void
}

const jobs = new Map<string, Job>()
let working = false

function canvasOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Keine Zeichenfläche für die Figur')
  return [canvas, ctx]
}

async function make(spec: FigureSpec): Promise<PaintedFigure> {
  const { pack } = spec
  const { figureUrl } = await import('./figureUrls')
  const response = await fetch(figureUrl(pack.folder, spec.name))
  if (!response.ok) throw new Error('Figur konnte nicht geladen werden')
  const bitmap = await createImageBitmap(await response.blob())
  const width = pack.width * RESOLUTION
  const height = pack.height * RESOLUTION
  const sheetWidth = width * (pack.masks + 2)
  const sheet = document.createElement('canvas')
  sheet.width = sheetWidth
  sheet.height = height
  const sheetCtx = sheet.getContext('2d', { willReadFrequently: true })
  if (!sheetCtx) throw new Error('Keine Zeichenfläche für die Figur')
  sheetCtx.drawImage(bitmap, 0, 0, sheetWidth, height)
  bitmap.close()
  const { pixels, box, body } = paintFigure(sheetCtx.getImageData(0, 0, sheetWidth, height).data, width, height, spec.colors, spec.shadow)
  // Safari frees the memory of a canvas only when it is made empty.
  sheet.width = 0
  sheet.height = 0

  const area = box ?? { x: 0, y: 0, width: 1, height: 1 }
  const [full, ctx] = canvasOf(area.width, area.height)
  ctx.putImageData(new ImageData(pixels, width, height), -area.x, -area.y)
  const levels = [full]
  while (levels.length < LEVELS) {
    const last = levels[levels.length - 1]
    const [half, halfCtx] = canvasOf(Math.max(1, Math.round(last.width / 2)), Math.max(1, Math.round(last.height / 2)))
    halfCtx.drawImage(last, 0, 0, half.width, half.height)
    levels.push(half)
  }
  const unit = UNITS_PER_PIXEL / RESOLUTION
  const inUnits = (b: PixelBox): FigureBox => ({
    x: (b.x - pack.footX * RESOLUTION) * unit,
    y: (b.y - pack.footY * RESOLUTION) * unit,
    width: b.width * unit,
    height: b.height * unit,
  })
  return { ...inUnits(area), levels, body: body ? inUnits(body) : DEFAULT_BODY }
}

async function work() {
  if (working) return
  working = true
  for (;;) {
    const entry = jobs.entries().next().value
    if (!entry) break
    const [key, job] = entry
    let figure: PaintedFigure | null = null
    if (job.wanted > 0) {
      try {
        figure = await make(job.spec)
        kept.set(key, figure)
        while (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value!)
      } catch {
        // Offline and never loaded before: the item keeps its usual symbol.
      }
    }
    jobs.delete(key)
    job.resolve(figure)
  }
  working = false
}

function request(spec: FigureSpec): { promise: Promise<PaintedFigure | null>; release: () => void } {
  const done = finished(spec.key)
  if (done) return { promise: Promise.resolve(done), release: () => undefined }
  let job = jobs.get(spec.key)
  if (!job) {
    let resolve: Job['resolve'] = () => undefined
    const promise = new Promise<PaintedFigure | null>((r) => {
      resolve = r
    })
    job = { spec, wanted: 0, promise, resolve }
    jobs.set(spec.key, job)
  }
  const mine = job
  mine.wanted++
  void work()
  let released = false
  return {
    promise: mine.promise,
    release: () => {
      if (!released) mine.wanted--
      released = true
    },
  }
}

/**
 * Loads all pictures and keeps them until the returned function is called, so an export
 * can draw them at once and misses none.
 */
export async function holdFigures(specs: FigureSpec[]): Promise<() => void> {
  const keys: string[] = []
  const unique = [...new Map(specs.map((s) => [s.key, s])).values()]
  await Promise.all(
    unique.map(async (spec) => {
      const figure = await request(spec).promise
      if (!figure) return
      const entry = held.get(spec.key) ?? { figure, count: 0 }
      entry.count++
      held.set(spec.key, entry)
      keys.push(spec.key)
    }),
  )
  return () => {
    for (const key of keys.splice(0)) {
      const entry = held.get(key)
      if (entry && --entry.count <= 0) held.delete(key)
    }
  }
}

/** The finished picture; while a new one loads, the previous one stays (undefined = none yet). */
export function usePaintedFigure(spec: FigureSpec | null): PaintedFigure | undefined {
  const [last, setLast] = useState<PaintedFigure>()
  const [online, setOnline] = useState(0)
  const key = spec?.key
  useEffect(() => {
    if (!spec) return
    let current = true
    const { promise, release } = request(spec)
    void promise.then((figure) => {
      if (current && figure) setLast(figure)
    })
    return () => {
      current = false
      release()
    }
    // The key says everything about the picture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, online])
  useEffect(() => {
    const retry = () => setOnline((n) => n + 1)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [])
  return key ? (finished(key) ?? last) : undefined
}

/** Step for looking ahead at the directions figures pass through while playing (ms) */
const LOOK_AHEAD_MS = 120

/** Pictures of all scenes, then those only seen on the way ("Blickrichtung" and "Haltung automatisch" change figures while they run). */
export function animationFigureSpecs(scenes: Scene[], orientation: Orientation, motion: MotionOptions): FigureSpec[] {
  if (!scenes.some((s) => s.items.some((i) => realFigureOf(i)))) return []
  const specs = new Map<string, FigureSpec>()
  const add = (items: Item[]) => flatFigureSpecs(items, orientation).forEach((s) => specs.set(s.key, s))
  scenes.forEach((s) => add(s.items))
  if (motion.face || motion.pose) for (let t = 0; t < totalDuration(scenes) + LOOK_AHEAD_MS; t += LOOK_AHEAD_MS) add(frameAt(scenes, t, motion).items)
  return [...specs.values()]
}

/** Gets these pictures ready ahead, so that poses and directions change without delay while playing. */
export function usePreloadFigures(scenes: Scene[], orientation: Orientation, motion: MotionOptions, on = true) {
  const { steps, face, pose } = motion
  const specs = useMemo(
    () => (on ? animationFigureSpecs(scenes, orientation, { steps, face, pose }).slice(0, MAX_KEPT / 2) : []),
    [scenes, orientation, steps, face, pose, on],
  )
  useEffect(() => {
    const running = specs.map(request)
    return () => running.forEach((r) => r.release())
  }, [specs])
}
