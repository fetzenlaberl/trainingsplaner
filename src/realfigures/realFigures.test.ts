import { beforeEach, describe, expect, it } from 'vitest'
import { frameAt } from '../animation/interpolate'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'
import type { Item } from '../model/types'
import thumbsTrainer from '../assets/realfigures/thumbs-trainer.json'
import { ITEM_TEMPLATES } from '../items/palette'
import { paletteGroup } from '../items/paletteGroups'
import { isLyingDisc, isStanding } from '../perspective/upright'
import { shadowShape } from '../perspective/shadows'
import { useDrillStore } from '../store/drillStore'
import { figureSpec, flatFigureSpecs } from './figureImages'
import { directionIndex, inDepthOrder, pictureName, REAL_FIGURES, realFigureOf, samePose, turnedRotation } from './figureList'
import { channels, paintFigure } from './figurePaint'

// Only the file names; nothing is loaded.
const pictures = new Set(Object.keys(import.meta.glob('../assets/realfigures/*/*.webp')))
const thumbs: Record<string, string> = { ...thumbsTrainer }

const coach = (extra: Partial<Item> = {}): Item => ({
  id: 'c1', type: 'coach', x: 10, y: 20, rotation: 90, size: 1.5, shape: 'circle', color: '#1f4fa8', label: '', name: '', highlight: false, real: { id: 'A_zeigen' }, ...extra,
})
const scene = (...items: Item[]) => ({ durationMs: 1000, items, lines: [], zones: [] })
const figure = (id: string) => REAL_FIGURES.find((f) => f.id === id)!

describe('realistic figures: list and pictures', () => {
  it('has a picture for every side of every figure and a preview', () => {
    for (const f of REAL_FIGURES) {
      expect(thumbs[f.id], f.id).toMatch(/^data:image\/webp/)
      for (let d = 0; d < 8; d++)
        for (const ball of [false, true]) expect(pictures.has(`../assets/realfigures/${f.pack.folder}/${pictureName(f, d, ball)}.webp`), `${f.id} ${d}`).toBe(true)
    }
    expect(new Set(REAL_FIGURES.map((f) => f.id)).size).toBe(REAL_FIGURES.length)
  })

  it('offers all 27 coaches in their own sidebar group', () => {
    expect(ITEM_TEMPLATES.filter((t) => paletteGroup(t) === 'realTrainers')).toHaveLength(27)
  })

  it('picks the closest of the eight sides', () => {
    expect([0, 22, 23, 90, 350, -45, 337, 720].map(directionIndex)).toEqual([0, 0, 1, 2, 0, 7, 7, 0])
    expect(turnedRotation(0, -1)).toBe(315)
    expect(turnedRotation(315, 1)).toBe(0)
    expect(turnedRotation(50, 1)).toBe(90)
    expect(turnedRotation(50, -1)).toBe(45)
  })

  it('counts the turn of an upright pitch', () => {
    const [flat] = flatFigureSpecs([coach()], 'landscape')
    const [upright] = flatFigureSpecs([coach()], 'portrait')
    expect(flat.name).toBe('A_zeigen_090')
    expect(upright.name).not.toBe(flat.name)
  })

  it('keeps the pose when the person changes, otherwise takes the first one', () => {
    expect(samePose(figure('A_klemmbrett'), 'Trainerin').id).toBe('C_klemmbrett')
    expect(samePose(figure('A_zeigen'), 'Masseur').person).toBe('Masseur')
  })
})

describe('realistic figures: coloring', () => {
  // Two pixels wide, one high: base, one mask, figure mask
  const sheet = (base: number[][], mask: number[], cover: number[]) =>
    new Uint8ClampedArray([...base.flat(), ...mask.flatMap((m) => [m, m, m, 255]), ...cover.flatMap((m) => [m, m, m, 255])])

  it('colors only the masked clothes', () => {
    const { pixels } = paintFigure(sheet([[185, 185, 185, 255], [185, 185, 185, 255]], [255, 0], [255, 255]), 2, 1, ['#ff0000'], true)
    expect([...pixels.slice(0, 4)]).toEqual([255, 0, 0, 255])
    expect([...pixels.slice(4, 8)]).toEqual([185, 185, 185, 255])
  })

  it('keeps folds in black clothes', () => {
    const { pixels } = paintFigure(sheet([[185, 185, 185, 255], [90, 90, 90, 255]], [255, 255], [255, 255]), 2, 1, ['#000000'], true)
    expect(pixels[0]).toBe(34)
    expect(pixels[4]).toBeLessThan(34)
    expect(pixels[4]).toBeGreaterThan(0)
  })

  it('leaves the shadow out on request; the body never includes it', () => {
    const s = sheet([[100, 100, 100, 255], [0, 0, 0, 80]], [0, 0], [255, 0])
    const shaded = paintFigure(s, 2, 1, ['#ffffff'], true)
    expect(shaded.box?.width).toBe(2)
    expect(shaded.body?.width).toBe(1)
    const plain = paintFigure(s, 2, 1, ['#ffffff'], false)
    expect(plain.box?.width).toBe(1)
    expect(plain.pixels[7]).toBe(0)
  })

  it('reads short and wrong colors', () => {
    expect(channels('#f00')).toEqual([255, 0, 0])
    expect(channels('training')).toEqual([139, 144, 152])
  })
})

describe('realistic figures in the drill', () => {
  it('saves and loads three coaches unchanged', () => {
    const items = [coach(), coach({ id: 'c2', real: { id: 'M_m_koffer', noShadow: true }, rotation: 225 }), coach({ id: 'c3', real: { id: 'C_klemmbrett' }, color: '#111827' })]
    const back = parseDrill(serializeDrill({ ...emptyDrill(), scenes: [scene(...items)] }))
    expect(back.scenes[0].items).toEqual(items)
  })

  it('loads old files, keeps unknown ids as a normal coach and drops wrong values', () => {
    const load = (real: unknown, type = 'coach') => {
      const raw = JSON.parse(serializeDrill({ ...emptyDrill(), scenes: [scene(coach())] }))
      raw.version = 81
      raw.scenes[0].items[0] = { ...raw.scenes[0].items[0], type, real }
      return parseDrill(JSON.stringify(raw)).scenes[0].items[0]
    }
    expect(load(undefined).real).toBeUndefined()
    const future = load({ id: 'Z_neu', extra: 1 })
    expect(future.real).toEqual({ id: 'Z_neu' })
    expect(realFigureOf(future)).toBeUndefined()
    for (const wrong of ['A_zeigen', { id: 5 }, { id: '../x' }, null]) expect(load(wrong).real).toBeUndefined()
    expect(load({ id: 'A_zeigen' }, 'cone').real).toBeUndefined()
  })

  it('slides between scenes; pose and direction change when the next scene is reached', () => {
    const scenes = [scene(coach({ rotation: 0 })), scene(coach({ x: 20, rotation: 180, real: { id: 'A_jubel' } }))]
    const at = (t: number) => frameAt(scenes, t).items[0]
    expect(at(900)).toMatchObject({ rotation: 0, real: { id: 'A_zeigen' } })
    expect(at(900).x).toBeGreaterThan(15)
    expect(at(1000)).toMatchObject({ x: 20, rotation: 180, real: { id: 'A_jubel' } })
  })

  it('stands in 3D with only its own shadow, even with "on the grass" set', () => {
    expect(isStanding(coach({ flat: true }))).toBe(true)
    expect(isLyingDisc(coach({ flat: true }))).toBe(false)
    expect(shadowShape(coach())).toBeNull()
    expect(shadowShape(coach({ real: { id: 'Z_neu' } }))).not.toBeNull()
  })

  it('draws lower figures over higher ones and leaves other objects in their layer', () => {
    const cone = { ...coach({ id: 'k', y: 0 }), type: 'cone' as const, real: undefined }
    const list = [coach({ id: 'low', y: 40 }), cone, coach({ id: 'high', y: 5 })]
    expect(inDepthOrder(list, 0).map((i) => i.id)).toEqual(['high', 'k', 'low'])
  })

  it('uses jacket color and shadow for the picture', () => {
    expect(figureSpec(coach(), 90)?.colors).toEqual(['#1f4fa8'])
    expect(figureSpec(coach(), 90)?.key).not.toBe(figureSpec(coach({ real: { id: 'A_zeigen', noShadow: true } }), 90)?.key)
    expect(figureSpec(coach({ real: undefined }), 90)).toBeNull()
  })
})

describe('realistic figures: actions', () => {
  beforeEach(() => {
    useDrillStore.setState({ scenes: [scene(coach()), scene(coach({ real: { id: 'A_klemmbrett' } }))], sceneIndex: 0 })
  })
  const items = () => useDrillStore.getState().scenes.map((s) => s.items[0])

  it('changes the pose only in this scene, person and shadow in all', () => {
    const store = useDrillStore.getState()
    store.setRealPose(['c1'], 'A_erklaeren')
    expect(items().map((i) => i.real?.id)).toEqual(['A_erklaeren', 'A_klemmbrett'])
    store.setRealPerson(['c1'], 'Trainerin')
    expect(items().map((i) => i.real?.id)).toEqual(['C_klemmbrett', 'C_klemmbrett'])
    store.setRealShadow(['c1'], false)
    expect(items().every((i) => i.real?.noShadow)).toBe(true)
    store.setRealShadow(['c1'], true)
    expect(items().every((i) => i.real?.noShadow === undefined)).toBe(true)
    store.turnRealFigures(['c1'], 1)
    expect(items().map((i) => i.rotation)).toEqual([135, 90])
  })

  it('keeps the figure when it is dropped from the sidebar', () => {
    const t = ITEM_TEMPLATES.find((x) => x.key === 'real-A_ruhe')!
    const id = useDrillStore.getState().addItem(t.item, 3, 4)
    expect(useDrillStore.getState().scenes[0].items.find((i) => i.id === id)).toMatchObject({ type: 'coach', real: { id: 'A_ruhe' }, rotation: 45 })
  })
})
