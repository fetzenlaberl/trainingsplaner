import { describe, expect, it } from 'vitest'
import { EXTRA_TEMPLATES, extraTemplateDrill } from '../model/extraTemplates'
import { FANGO_TEMPLATES, fangoTemplateDrill } from '../model/fangoTemplates'
import { FIGURE_3D_TYPES } from '../model/p3'
import type { Item, ItemType, Line, Scene } from '../model/types'
import { buildMotion } from '../stage3d/motion'
import { frameAt, totalDuration } from './interpolate'
import { MOVERS, movingSteps, scenesFromSteps } from './scenes'
import { idleText, joinedOrder, playNote, playScenes, stepPlay, stillText } from './playScenes'

const item = (id: string, type: ItemType, x: number, y: number): Item => ({ id, type, x, y, rotation: 0, size: 1, shape: 'circle', color: '#dc2626', label: '', name: '', highlight: false })
const line = (id: string, type: Line['type'], step: number | null, from: [number, number], to: [number, number]): Line => ({
  id, type, step, points: [{ x: from[0], y: from[1] }, { x: to[0], y: to[1] }], smooth: false, color: '#fff', pattern: 'solid', weight: 'medium',
})
const scene = (lines: Line[], extra: Partial<Scene> = {}): Scene => ({
  durationMs: 2000, items: [item('a', 'player', 10, 10), item('b', 'player', 30, 10), item('ball', 'ball', 11, 10)], lines, zones: [], ...extra,
})
const chain = () => [line('1', 'pass', 1, [11, 10], [29, 10]), line('2', 'pass', 2, [29, 10], [40, 30]), line('3', 'run', 3, [10, 10], [20, 40])]

describe('playing the steps of a single scene', () => {
  it('runs the steps in order and leaves the drill as it is', () => {
    const drawn = [scene(chain())]
    const before = JSON.stringify(drawn)
    const played = playScenes(drawn, false)
    expect(played).toHaveLength(4)
    expect(totalDuration(played)).toBe(6000)
    const ball = (t: number) => frameAt(played, t).items.find((i) => i.id === 'ball')!
    expect(ball(2000)).toMatchObject({ x: 29, y: 10 })
    expect(ball(4000)).toMatchObject({ x: 40, y: 30 })
    expect(frameAt(played, 4000).items.find((i) => i.id === 'a')).toMatchObject({ x: 10, y: 10 })
    expect(frameAt(played, 6000).items.find((i) => i.id === 'a')).toMatchObject({ x: 20, y: 40 })
    expect(JSON.stringify(drawn)).toBe(before)
    // the same scene gives the same list (asked for with every frame)
    expect(playScenes(drawn, false)).toBe(played)
  })

  it('keeps caption and camera all the way and uses the pace', () => {
    const camera = { on: true, tilt: 50, turn: 20 }
    const played = playScenes([scene(chain(), { caption: 'Hallo', camera, pace: 'run' })], true)
    expect(played.every((s) => s.caption === 'Hallo' && s.camera === camera)).toBe(true)
    // 31.6 m at 5 m/s
    expect(played[2].durationMs).toBeGreaterThan(6000)
  })

  it('goes on with a pass that starts a little beside the ball', () => {
    const played = playScenes([scene([line('1', 'pass', 1, [11, 10], [29, 10]), line('2', 'pass', 2, [31.5, 11], [40, 30]), line('3', 'shot', 3, [46, 30], [60, 30])])], true)
    expect(played).toHaveLength(3)
    expect(played[1].lines[0].points[0]).toEqual({ x: 29, y: 10 })
    expect(played[2].items.find((i) => i.id === 'ball')).toMatchObject({ x: 40, y: 30 })
  })

  it('takes the ball along when a dribble starts a little beside it', () => {
    const played = playScenes([scene([line('1', 'pass', 1, [11, 10], [27, 11]), line('2', 'dribble', 2, [30, 10], [50, 10]), line('3', 'shot', 3, [51, 10], [70, 10])])], true)
    expect(played).toHaveLength(4)
    expect(played[2].items.find((i) => i.id === 'ball')).toMatchObject({ x: 50, y: 10 })
    expect(played[2].items.find((i) => i.id === 'b')).toMatchObject({ x: 50, y: 10 })
  })

  it('leaves out steps in which nothing moves and names them', () => {
    const lines = [...chain().slice(0, 1), line('x', 'pass', 2, [60, 60], [70, 60]), line('y', 'run', 3, [10, 10], [20, 40]), line('z', 'dribble', 4, [80, 5], [90, 5])]
    const play = stepPlay([scene(lines)], false)
    expect(play.scenes).toHaveLength(3)
    expect(play.still).toEqual([{ step: 2, missing: 'ball' }, { step: 4, missing: 'player' }])
    expect(play.idle).toEqual(['x', 'z'])
    expect(stillText(play.still)).toBe('Schritte 2 und 4: kein Ball oder Spieler am Anfang der Linie')
    expect(stillText(play.still.slice(0, 1))).toBe('Schritt 2: kein Ball am Anfang der Linie')
    expect(stillText([])).toBeNull()
  })

  it('names single arrows that stand still while others of the same step move', () => {
    // step 1: the pass goes, the run has nobody; step 2: the ball arrived, two passes want it
    const lines = [line('1', 'pass', 1, [11, 10], [29, 10]), line('n', 'run', 1, [70, 50], [80, 50]), line('2', 'pass', 2, [29, 10], [40, 30]), line('m', 'pass', 2, [29, 10], [50, 10]), line('o', 'run', null, [90, 60], [95, 60])]
    const single = [scene(lines)]
    const play = stepPlay(single, true)
    expect(play.still).toEqual([])
    expect([...play.idle].sort()).toEqual(['m', 'n', 'o'])
    expect(playNote(single, play)).toBe('3 Pfeile bewegen nichts')
    const both = [scene([...lines.slice(0, 2), line('x', 'pass', 2, [60, 60], [70, 60])])]
    expect(playNote(both, stepPlay(both, true))).toBe('Schritt 2: kein Ball am Anfang der Linie · 1 weiterer Pfeil bewegt nichts')
    const fine = [scene(chain())]
    expect(playNote(fine, stepPlay(fine, true))).toBeNull()
  })

  it('runs all arrows at the same time when none has a number', () => {
    const drawn = [scene([line('1', 'pass', null, [11, 10], [29, 10]), line('2', 'run', null, [10, 10], [20, 40])], { caption: 'Hallo' })]
    const before = JSON.stringify(drawn)
    const play = stepPlay(drawn, true)
    expect(play).toMatchObject({ order: 'together', still: [], idle: [] })
    expect(play.scenes).toHaveLength(2)
    expect(play.scenes![0].lines).toHaveLength(2)
    expect(play.scenes![1].caption).toBe('Hallo')
    expect(play.scenes![1].items).toMatchObject([{ x: 20, y: 40 }, { x: 30, y: 10 }, { x: 29, y: 10 }])
    expect(JSON.stringify(drawn)).toBe(before)
    // one number is enough for the order to count
    expect(stepPlay([scene([line('1', 'pass', 1, [11, 10], [29, 10])])], true).order).toBeUndefined()
  })

  it('runs to the turn and back in the running drills, flat and with 3D figures', () => {
    for (const [key, turns] of [['shuttle', [5.5, 11, 16.5, 34.5]], ['wSprints', [52.5, 52.5, 52.5]]] as const) {
      const played = playScenes(extraTemplateDrill(key).scenes, true)
      expect(played).toHaveLength(turns.length + 1)
      const id = played[0].items.find((i) => i.type === 'player')!.id
      const motion = buildMotion(played, [], 1.86, { steps: true })
      let start = 0
      turns.forEach((x, k) => {
        let flat = 0
        let figure = 0
        for (let t = start; t <= start + played[k].durationMs; t += 50) {
          flat = Math.max(flat, frameAt(played, t).items.find((i) => i.id === id)!.x)
          figure = Math.max(figure, motion.fig(id, t / 1000).x)
        }
        // the runner stands up to 2 m behind the start of the arrow; half of that is left at the turn
        expect(Math.abs(flat - x)).toBeLessThan(1)
        expect(Math.abs(figure - x)).toBeLessThan(1)
        start += played[k].durationMs
      })
    }
  })

  it('runs arrows without numbers one after the other where they join', () => {
    // drawn in the wrong order on purpose: shot, dribble, second pass, first pass, run
    const lines = [
      line('5', 'shot', null, [60, 30], [90, 34]),
      line('4', 'dribble', null, [40, 30], [60, 30]),
      line('2', 'pass', null, [30, 10], [40, 30]),
      line('1', 'pass', null, [11, 10], [29, 10]),
      line('r', 'run', null, [10, 10], [20, 40]),
      line('x', 'pass', null, [80, 60], [70, 60]),
    ]
    const drawn = [scene(lines, { items: [...scene([]).items, item('c', 'player', 40, 31)] })]
    const before = JSON.stringify(drawn)
    const play = stepPlay(drawn, true)
    expect(play).toMatchObject({ order: 'joined', idle: ['x'] })
    expect(play.scenes!.map((s) => s.lines.map((l) => l.id))).toEqual([['1', 'r', 'x'], ['2'], ['4'], ['5'], []])
    const at = (id: string) => play.scenes!.map((s) => s.items.find((i) => i.id === id)!).map((i) => [i.x, i.y])
    expect(at('ball')).toEqual([[11, 10], [29, 10], [40, 30], [60, 30], [90, 34]])
    expect(at('c')).toEqual([[40, 31], [40, 31], [40, 31], [60, 30], [60, 30]])
    expect(JSON.stringify(drawn)).toBe(before)
    expect([idleText(0), idleText(1), idleText(2)]).toEqual([null, '1 Pfeil bewegt nichts', '2 Pfeile bewegen nichts'])
  })

  it('gives joining arrows the numbers of their order, and they play the same way with them', () => {
    const drawn = scene([line('2', 'pass', null, [29, 10], [40, 30]), line('1', 'pass', null, [11, 10], [29, 10]), line('r', 'run', null, [10, 10], [20, 40]), line('x', 'pass', null, [80, 60], [70, 60])])
    expect([...joinedOrder(drawn)].sort()).toEqual([['1', 1], ['2', 2], ['r', 1]])
    expect(joinedOrder(scene(chain())).size).toBe(0)
    expect(joinedOrder(scene([line('1', 'pass', null, [11, 10], [29, 10])])).size).toBe(0)
    const all = [drawn, ...EXTRA_TEMPLATES.map((t) => extraTemplateDrill(t.key).scenes), ...FANGO_TEMPLATES.map((t) => fangoTemplateDrill(t.key).scenes)].flatMap((s) => (Array.isArray(s) ? (s.length === 1 ? s : []) : [s])).filter((s) => joinedOrder(s).size > 0)
    expect(all.length).toBeGreaterThan(2)
    for (const s of all) {
      const order = joinedOrder(s)
      const numbered = { ...s, lines: s.lines.map((l) => ({ ...l, step: order.get(l.id) ?? null })) }
      const places = (played: Scene[]) => played.map((p) => p.items.map((i) => [i.x, i.y]))
      expect(places(playScenes([numbered], true))).toEqual(places(playScenes([s], true)))
    }
  })

  it('comes to an end with a pass there and back, and with a dribble whose ball never comes', () => {
    const there = stepPlay([scene([line('1', 'pass', null, [11, 10], [29, 10]), line('2', 'pass', null, [29, 10], [11, 10])])], true)
    expect(there.scenes).toHaveLength(3)
    const never = stepPlay([scene([line('1', 'dribble', null, [30, 10], [50, 10]), line('2', 'pass', null, [80, 60], [30, 10])])], true)
    expect(never).toMatchObject({ order: 'together', idle: ['2'] })
    const late = stepPlay([scene([line('0', 'run', null, [10, 10], [10, 40]), line('1', 'dribble', null, [30, 10], [50, 10]), line('2', 'pass', null, [80, 60], [30, 10])])], true)
    expect(late.scenes!.at(-1)!.items.find((i) => i.id === 'b')).toMatchObject({ x: 50, y: 10 })
    expect(never.scenes!.at(-1)!.items.find((i) => i.id === 'b')).toMatchObject({ x: 50, y: 10 })
  })

  it('moves a coach in the 3D figures as well', () => {
    const drawn = { ...scene([line('1', 'run', null, [10, 10], [30, 10])]), items: [item('c', 'coach', 10, 10)] }
    const played = playScenes([drawn], true)
    const motion = buildMotion(played, [], 1.86, { steps: true })
    expect(motion.fig('c', 0).x).toBeCloseTo(10, 0)
    expect(motion.fig('c', played[0].durationMs / 1000).x).toBeCloseTo(30, 0)
  })

  it('moves every kind of person along a run, a round player first', () => {
    const after = (items: Item[], lines = [line('1', 'run', 1, [10, 10], [30, 10])]) => playScenes([{ ...scene(lines), items }], true).at(-1)!.items
    for (const type of ['figure', 'coach', 'referee', 'assistant', 'refereeFigure', 'assistantFigure'] as ItemType[]) {
      expect(after([item('p', type, 11, 10)])[0]).toMatchObject({ x: 30, y: 10 })
    }
    // the coach is nearer, but the player runs
    expect(after([item('c', 'coach', 10, 10), item('p', 'player', 11.5, 10)])).toMatchObject([{ x: 10 }, { x: 30 }])
    // two arrows at one player do not pull the coach along
    const two = [line('1', 'run', null, [10, 10], [30, 10]), line('2', 'run', null, [10, 10], [10, 40])]
    expect(after([item('c', 'coach', 9, 10), item('p', 'player', 10, 10)], two)).toMatchObject([{ x: 9, y: 10 }, { x: 30, y: 10 }])
    // material stays
    for (const type of ['dummy', 'figureDummy', 'cone', 'goal'] as ItemType[]) expect(after([item('m', type, 10, 10)])[0]).toMatchObject({ x: 10, y: 10 })
  })

  it('changes nothing for other drills', () => {
    const two = [scene(chain()), scene([])]
    expect(playScenes(two, true)).toBe(two)
    const still = [scene([line('1', 'pass', null, [60, 60], [29, 10]), line('2', 'line', null, [11, 10], [29, 10])])]
    expect(playScenes(still, true)).toBe(still)
    const nobody = [scene([line('1', 'pass', 1, [60, 60], [70, 60])])]
    expect(playScenes(nobody, true)).toBe(nobody)
    expect(stepPlay(nobody, true).still).toHaveLength(1)
  })

  it('plays every template with arrows at players or balls without changing it', () => {
    const drills = [...EXTRA_TEMPLATES.map((t) => extraTemplateDrill(t.key)), ...FANGO_TEMPLATES.map((t) => fangoTemplateDrill(t.key))]
    let played = 0
    for (const drill of drills) {
      const before = JSON.stringify(drill)
      const scenes = playScenes(drill.scenes, drill.stepTiming === true)
      if (scenes === drill.scenes) continue
      played++
      expect(totalDuration(scenes)).toBeGreaterThan(0)
      // every step moves something
      scenes.slice(1).forEach((s, i) => expect(s.items.some((q, k) => Math.hypot(q.x - scenes[i].items[k].x, q.y - scenes[i].items[k].y) > 0.05)).toBe(true))
      expect(JSON.stringify(drill)).toBe(before)
    }
    expect(played).toBeGreaterThan(60)
  })

  it('lets nobody run into another one in any template', () => {
    const hits: string[] = []
    for (const [name, drill] of [...EXTRA_TEMPLATES.map((t) => [t.name, extraTemplateDrill(t.key)] as const), ...FANGO_TEMPLATES.map((t) => [t.name, fangoTemplateDrill(t.key)] as const)]) {
      const scenes = playScenes(drill.scenes, true)
      if (scenes === drill.scenes) continue
      const gap = (items: Item[], a: string, b: string) => {
        const [p, q] = [a, b].map((id) => items.find((i) => i.id === id)!)
        return Math.hypot(p.x - q.x, p.y - q.y)
      }
      const ids = drill.scenes[0].items.filter((i) => FIGURE_3D_TYPES.has(i.type)).map((i) => i.id)
      for (const s of scenes) ids.forEach((a, k) => ids.slice(k + 1).forEach((b) => gap(s.items, a, b) < 0.8 && gap(drill.scenes[0].items, a, b) > 0.8 && hits.push(`${name}: ${a} ${b}`)))
    }
    expect(hits).toEqual([])
  })

  it('moves something with every single numbered arrow of every template', () => {
    const drills = [...EXTRA_TEMPLATES.map((t) => [t.name, extraTemplateDrill(t.key)] as const), ...FANGO_TEMPLATES.map((t) => [t.name, fangoTemplateDrill(t.key)] as const)]
    const gaps: string[] = []
    for (const [name, drill] of drills) {
      if (drill.scenes.length > 1) continue
      const made = scenesFromSteps(drill.scenes[0])
      movingSteps(drill.scenes[0]).forEach((step, i) => {
        for (const l of made[i].lines) {
          if (l.step !== step) continue
          const end = l.points[l.points.length - 1]
          for (const type of MOVERS[l.type]) {
            const arrives = made[i + 1].items.some((q, k) => (type === 'player' ? FIGURE_3D_TYPES.has(q.type) : q.type === type) && Math.hypot(q.x - end.x, q.y - end.y) < 0.01 && Math.hypot(q.x - made[i].items[k].x, q.y - made[i].items[k].y) > 0.05)
            if (!arrives) gaps.push(`${name}: step ${step} ${l.type} without ${type}`)
          }
        }
      })
    }
    expect(gaps).toEqual([])
  })
})
