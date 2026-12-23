import { beforeEach, describe, expect, it } from 'vitest'
import { frameAt } from '../animation/interpolate'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'
import type { Item } from '../model/types'
import thumbsPlayers from '../assets/realfigures/thumbs-players.json'
import thumbsTrainer from '../assets/realfigures/thumbs-trainer.json'
import { goalkeeperIds } from '../design/design'
import { ITEM_TEMPLATES, showsKit } from '../items/palette'
import { actFromLook, keeperFromLook } from '../model/p3'
import { paletteGroup } from '../items/paletteGroups'
import { isLyingDisc, isStanding } from '../perspective/upright'
import { shadowShape } from '../perspective/shadows'
import { useDrillStore } from '../store/drillStore'
import { figureSpec, flatFigureSpecs } from './figureImages'
import { directionIndex, inDepthOrder, pictureName, REAL_FIGURES, realFigureOf, samePose, turnedRotation } from './figureList'
import { ballsAtFoot } from './ballAtFoot'
import { channels, paintFigure } from './figurePaint'

// Only the file names; nothing is loaded.
const pictures = new Set(Object.keys(import.meta.glob('../assets/realfigures/*/*.webp')))
const thumbs: Record<string, string> = { ...thumbsTrainer, ...thumbsPlayers }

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

  it('offers coaches, players and goalkeepers in their own sidebar groups', () => {
    expect(ITEM_TEMPLATES.filter((t) => paletteGroup(t) === 'realTrainers')).toHaveLength(27)
    expect(ITEM_TEMPLATES.filter((t) => paletteGroup(t) === 'realPlayers')).toHaveLength(54)
    expect(ITEM_TEMPLATES.filter((t) => paletteGroup(t) === 'realKeepers')).toHaveLength(6)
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

describe('realistic players and goalkeepers', () => {
  const player = (id: string, extra: Partial<Item> = {}) => coach({ id: 'p1', type: 'player', color: '#dc2626', real: { id }, ...extra })

  it('takes shirt, shorts and socks from the usual fields; missing: white shorts, socks like the shirt', () => {
    expect(figureSpec(player('P_sprint'), 0)?.colors).toEqual(['#dc2626', '#ffffff', '#dc2626'])
    expect(figureSpec(player('P_sprint', { kit: { shorts: '#111827', socks: '#facc15' } }), 0)?.colors).toEqual(['#dc2626', '#111827', '#facc15'])
    expect(showsKit(player('P_sprint'))).toBe(true)
    expect(showsKit(coach())).toBe(false)
  })

  it('shows the ball only on request, and always where it belongs to the pose', () => {
    expect(REAL_FIGURES.filter((f) => f.ball === 'optional')).toHaveLength(15)
    expect(figureSpec(player('P_schuss'), 0)?.name).toBe('P_schuss_ohne_000')
    expect(figureSpec(player('P_schuss', { real: { id: 'P_schuss', ball: true } }), 0)?.name).toBe('P_schuss_000')
    expect(figureSpec(player('K_tw_halten'), 0)?.name).toBe('K_tw_halten_000')
    // This person has no picture with ball: the wish is kept, the picture stays without.
    expect(figureSpec(player('F_schuss', { real: { id: 'F_schuss', ball: true } }), 0)?.name).toBe('F_schuss_000')
  })

  it('changes the person and keeps the pose, never into a goalkeeper', () => {
    expect(samePose(figure('P_sprint'), 'Spielerin').id).toBe('F_sprint')
    expect(samePose(figure('F_kopfball'), 'Spieler 2').id).toBe('Q_kopfball')
    for (const f of REAL_FIGURES.filter((x) => x.id.startsWith('P_'))) for (const who of ['Q', 'F']) expect(figure(who + f.id.slice(1)), f.id).toBeDefined()
  })

  it('saves and loads ball and kit; an unknown figure is a normal player', () => {
    const items = [player('P_schuss', { real: { id: 'P_schuss', ball: true }, kit: { shorts: '#111827' } }), player('Z_neu', { id: 'p2' })]
    const back = parseDrill(serializeDrill({ ...emptyDrill(), scenes: [scene(...items)] })).scenes[0].items
    expect(back).toEqual(items)
    expect(realFigureOf(back[1])).toBeUndefined()
  })

  it('switches the ball in the current scene only', () => {
    useDrillStore.setState({ scenes: [scene(player('P_schuss')), scene(player('P_passen'))], sceneIndex: 0 })
    useDrillStore.getState().setRealBall(['p1'], true)
    expect(useDrillStore.getState().scenes.map((s) => s.items[0].real?.ball)).toEqual([true, undefined])
  })

  it('counts as goalkeeper and keeps its action in "3D-Figuren" and designs', () => {
    expect(keeperFromLook(player('K_tw_bereit'))).toBe(true)
    expect(keeperFromLook(player('P_stehen'))).toBe(false)
    expect(actFromLook(player('K_tw_hecht'))).toBe('dive')
    expect(actFromLook(player('F_kopfball'))).toBe('header')
    expect(actFromLook(player('P_stehen'))).toBeUndefined()
    expect(goalkeeperIds({ scenes: [scene(player('K_tw_bereit'))] })).toEqual(new Set(['p1']))
  })
})

describe('turning normal players into realistic figures', () => {
  const normal = (id: string, extra: Partial<Item> = {}): Item => {
    const { real: _none, ...rest } = coach({ id, type: 'player', size: 1.5, color: '#2563eb', label: '9', name: 'Mia', ...extra })
    return rest
  }
  const items = () => useDrillStore.getState().scenes.map((s) => s.items)

  it('changes all scenes in one undo step and back to the old look', () => {
    const before = [[normal('a', { shape: 'triangle', rim: '#111827', kit: { shorts: '#111827' } }), normal('b')], [normal('a', { shape: 'triangle', x: 30 }), normal('b')]]
    useDrillStore.setState({ scenes: before.map((i) => scene(...i)), sceneIndex: 1 })
    useDrillStore.getState().setPlayersReal(['a'], true)
    expect(items().map((s) => s.map((i) => i.real?.id))).toEqual([['P_stehen', undefined], ['P_stehen', undefined]])
    expect(items()[1][0]).toMatchObject({ x: 30, color: '#2563eb', label: '9', name: 'Mia', size: 1.6 })
    useDrillStore.getState().setPlayersReal(['a'], false)
    expect(items()).toEqual(before)
    useDrillStore.getState().undo()
    expect(items()[0][0].real).toEqual({ id: 'P_stehen' })
  })

  it('finds goalkeepers by label, position, setting or color; leaves other objects alone', () => {
    const list = [normal('tm', { label: 'TM' }), normal('pos', { shape: 'badge', label: '', position: 'TW' }), normal('set', { p3: { gk: true } }), normal('yellow', { color: '#facc15' }), normal('field'), coach()]
    useDrillStore.setState({ scenes: [scene(...list)], sceneIndex: 0 })
    useDrillStore.getState().setPlayersReal(list.map((i) => i.id), true)
    expect(items()[0].map((i) => i.real?.id)).toEqual(['K_tw_bereit', 'K_tw_bereit', 'K_tw_bereit', 'K_tw_bereit', 'P_stehen', 'A_zeigen'])
  })
})

describe('ball at the foot of a realistic figure', () => {
  const figureAt = (x: number, real = true): Item => coach({ id: `f${x}`, type: 'player', x, y: 0, size: 1.6, ...(real ? { real: { id: 'P_stehen' } } : { real: undefined }) })
  const ball = (x: number): Item => coach({ id: 'b', type: 'ball', x, y: 0, size: 1, real: undefined })
  const shown = (items: Item[]) => items.find((i) => i.id === 'b')!.x + (ballsAtFoot(items).get('b')?.x ?? 0)

  it('pulls the ball from the edge of the symbol to the foot, not the drawing', () => {
    expect(shown([figureAt(0), ball(2.1)])).toBeCloseTo(0.35 * 1.6 + 0.55)
    expect(shown([figureAt(0), ball(0.8)])).toBe(0.8)
    expect(shown([figureAt(0), ball(6)])).toBe(6)
    expect(shown([figureAt(0, false), ball(2.1)])).toBe(2.1)
  })

  it('lets a pass leave and arrive without a jump', () => {
    let last = shown([figureAt(0), figureAt(8), ball(1)])
    for (let x = 1.02; x < 7; x += 0.02) {
      const now = shown([figureAt(0), figureAt(8), ball(x)])
      expect(now).toBeGreaterThanOrEqual(last - 1e-9)
      expect(now - last).toBeLessThan(0.12)
      last = now
    }
  })
})
