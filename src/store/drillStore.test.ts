import { arcRadius } from '../lines/arc'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_PLAYER_SIZE,
  ITEM_TEMPLATES,
  KEEPER_LABEL,
  MAX_ITEM_SIZE,
  MIN_ITEM_SIZE,
  TEAM_COLORS,
} from '../items/palette'
import { MAX_ZONE_SIZE, MIN_ZONE_SIZE, ZONE_TEMPLATES } from '../items/zones'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'
import type { Drill } from '../model/types'
import {
  COPY_OFFSET,
  currentDrill,
  currentScene,
  HISTORY_LIMIT,
  MIN_SCENE_DURATION_MS,
  FIRST_PLAYER_NUMBER,
  nextPlayerLetter,
  nextPlayerNumber,
  normalizeAngle,
  todayIso,
  useDrillStore,
} from './drillStore'

const store = () => useDrillStore.getState()
const items = () => currentScene(store()).items
const lines = () => currentScene(store()).lines
const ORANGE = '#f97316'
const zoneTemplate = (key: string) => ZONE_TEMPLATES.find((t) => t.key === key)!
const RECT = zoneTemplate('zone-rect')
const ELLIPSE = zoneTemplate('zone-ellipse')
const TRIANGLE = zoneTemplate('zone-triangle')

beforeEach(() => store().newDrill())

describe('items', () => {
  it('adds an item at the given position in meters', () => {
    const id = store().addItem({ type: 'cone', color: ORANGE }, 20.5, 30)
    expect(items()).toEqual([
      { id, type: 'cone', x: 20.5, y: 30, rotation: 0, size: 1, shape: 'circle', color: ORANGE, label: '', name: '', highlight: false },
    ])
  })

  it('gives every item a unique id', () => {
    const a = store().addItem({ type: 'ball', color: '#fff' }, 0, 0)
    const b = store().addItem({ type: 'ball', color: '#fff' }, 0, 0)
    expect(a).not.toBe(b)
  })

  it('numbers players per team color', () => {
    store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    store().addItem({ type: 'player', color: TEAM_COLORS.blue }, 0, 0)
    expect(items().map((i) => i.label)).toEqual(['2', '3', '2'])
  })

  it('keeps an explicit label', () => {
    store().addItem({ type: 'text', color: '#fff', label: 'Text' }, 0, 0)
    expect(items()[0].label).toBe('Text')
  })

  it('moves only the given item', () => {
    const a = store().addItem({ type: 'cone', color: ORANGE }, 1, 1)
    store().addItem({ type: 'cone', color: ORANGE }, 2, 2)
    store().moveItem(a, 10, 20)
    const [first, second] = items()
    expect([first.x, first.y]).toEqual([10, 20])
    expect([second.x, second.y]).toEqual([2, 2])
  })

  it('rotates and normalizes the angle', () => {
    const id = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    store().rotateItem(id, -15)
    expect(items()[0].rotation).toBe(345)
    store().rotateItem(id, 375)
    expect(items()[0].rotation).toBe(15)
  })
})

describe('lines', () => {
  it('adds a straight line', () => {
    const id = store().addLine('pass', { x: 1, y: 2 }, { x: 5, y: 6 }, '#ffffff')
    expect(lines()).toEqual([
      {
        id,
        type: 'pass',
        points: [
          { x: 1, y: 2 },
          { x: 5, y: 6 },
        ],
        smooth: true,
        color: '#ffffff',
        pattern: 'solid',
        weight: 'medium',
        step: null,
      },
    ])
  })

  it('uses the usual pattern per line type unless a style is given', () => {
    store().addLine('run', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff')
    store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff', { pattern: 'dotted', weight: 'thin' })
    store().addLine('line', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff')
    expect(lines().map((l) => [l.type, l.pattern, l.weight])).toEqual([
      ['run', 'dashed', 'medium'],
      ['pass', 'dotted', 'thin'],
      ['line', 'solid', 'medium'],
    ])
  })

  it('gives new lines the same step number as the last one when chosen', () => {
    store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff', { numbered: true, sameStep: true })
    store().addLine('run', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff', { numbered: true })
    store().addLine('run', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff', { numbered: true, sameStep: true })
    store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff', { numbered: true })
    expect(lines().map((l) => l.step)).toEqual([1, 2, 2, 3])
  })

  it('numbers new lines on request and changes or removes step numbers', () => {
    store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff', { numbered: true })
    const second = store().addLine('run', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff', { numbered: true })
    store().addLine('line', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff')
    expect(lines().map((l) => l.step)).toEqual([1, 2, null])
    store().setLineStep(second, 5)
    expect(lines()[1].step).toBe(5)
    store().renumberLineSteps()
    expect(lines().map((l) => l.step)).toEqual([1, 2, null])
    store().setLineStep(second, null)
    expect(lines()[1].step).toBeNull()
    store().undo()
    expect(lines()[1].step).toBe(2)
  })

  it('colors items, lines and zone borders together, also fixed ones and goals', () => {
    const goal = store().addItem({ type: 'goal', color: '#ffffff' }, 0, 0)
    const ball = store().addItem({ type: 'ball', color: 'training' }, 2, 2)
    const line = store().addLine('line', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff')
    const zone = store().addZone(RECT, 30, 20)
    store().setLocked([goal, line, zone], true)
    store().setElementsColor([goal, ball, line, zone], '#dc2626')
    const scene = store().scenes[store().sceneIndex]
    expect(scene.items.map((i) => i.color)).toEqual(['#dc2626', 'training'])
    expect(scene.lines[0].color).toBe('#dc2626')
    expect(scene.zones[0].color).toBe('#dc2626')
    store().undo()
    expect(store().scenes[store().sceneIndex].lines[0].color).toBe('#fff')
  })

  it('gives new lines the chosen ends and changes them later', () => {
    const id = store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff', { head: 'bar', tail: 'arrow' })
    const plain = store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff', { tail: 'none' })
    expect([lines()[0].head, lines()[0].tail]).toEqual(['bar', 'arrow'])
    expect('head' in lines()[1] || 'tail' in lines()[1]).toBe(false)
    store().setLineStyle(plain, { head: 'open', tail: 'dot' })
    expect([lines()[1].head, lines()[1].tail]).toEqual(['open', 'dot'])
    store().undo()
    expect(lines()[1].head).toBeUndefined()
    expect(id).toBeTruthy()
  })

  it('changes pattern and weight of a line with undo', () => {
    const id = store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff')
    store().setLineStyle(id, { pattern: 'dashdot' })
    store().setLineStyle(id, { weight: 'thick' })
    expect([lines()[0].pattern, lines()[0].weight]).toEqual(['dashdot', 'thick'])
    store().undo()
    expect(lines()[0].weight).toBe('medium')
  })

  it('inserts bends between the waypoints, never before the start or after the end', () => {
    const id = store().addLine('run', { x: 0, y: 0 }, { x: 10, y: 0 }, '#ffffff')
    store().insertLinePoint(id, 1, { x: 5, y: 4 })
    store().insertLinePoint(id, 2, { x: 8, y: -2 })
    expect(lines()[0].points).toEqual([
      { x: 0, y: 0 },
      { x: 5, y: 4 },
      { x: 8, y: -2 },
      { x: 10, y: 0 },
    ])
    store().insertLinePoint(id, 0, { x: 99, y: 99 })
    store().insertLinePoint(id, 4, { x: 99, y: 99 })
    expect(lines()[0].points).toHaveLength(4)
  })

  it('removes single bends but keeps start and end, with undo', () => {
    const id = store().addLine('run', { x: 0, y: 0 }, { x: 10, y: 0 }, '#ffffff')
    store().insertLinePoint(id, 1, { x: 5, y: 4 })
    store().removeLinePoint(id, 0)
    store().removeLinePoint(id, 2)
    expect(lines()[0].points).toHaveLength(3)
    store().removeLinePoint(id, 1)
    expect(lines()[0].points).toHaveLength(2)
    store().undo()
    expect(lines()[0].points).toHaveLength(3)
  })

  it('clears all bends and switches between smooth and corners', () => {
    const id = store().addLine('run', { x: 0, y: 0 }, { x: 10, y: 0 }, '#ffffff')
    store().insertLinePoint(id, 1, { x: 3, y: 4 })
    store().insertLinePoint(id, 2, { x: 6, y: -4 })
    store().setLineSmooth(id, false)
    expect(lines()[0].smooth).toBe(false)
    store().clearLineBends(id)
    expect(lines()[0].points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ])
  })

  it('moves a line including all bends', () => {
    const id = store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#ffffff')
    store().insertLinePoint(id, 1, { x: 5, y: 4 })
    store().moveLine(id, 2, 3)
    expect(lines()[0].points).toEqual([
      { x: 2, y: 3 },
      { x: 7, y: 7 },
      { x: 12, y: 3 },
    ])
  })

  it('moves a single end point', () => {
    const id = store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#ffffff')
    store().setLinePoint(id, 1, { x: 8, y: 8 })
    expect(lines()[0].points[1]).toEqual({ x: 8, y: 8 })
    expect(lines()[0].points[0]).toEqual({ x: 0, y: 0 })
  })
})

describe('copy and delete', () => {
  it('copies an item with offset, new id and next player number, and selects it', () => {
    const id = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 10, 10)
    const original = items()[0]
    const copyId = store().insertCopy(original)
    const copy = items()[1]
    expect(copyId).not.toBe(id)
    expect([copy.x, copy.y]).toEqual([10 + COPY_OFFSET, 10 + COPY_OFFSET])
    expect(copy.label).toBe('3')
    expect(store().selectedId).toBe(copyId)
  })

  it('labels the goalkeeper from the sidebar as TM and keeps it when copying', () => {
    const keeper = ITEM_TEMPLATES.find((t) => t.key === 'keeper')!
    store().addItem(keeper.item, 0, 0)
    store().insertCopy(items()[0])
    expect(items().map((i) => i.label)).toEqual([KEEPER_LABEL, KEEPER_LABEL])
  })

  it('keeps non-numeric labels when copying', () => {
    store().addItem({ type: 'player', color: TEAM_COLORS.keeper, label: 'TW' }, 0, 0)
    store().insertCopy(items()[0])
    expect(items()[1].label).toBe('TW')
  })

  it('copies a line with offset', () => {
    store().addLine('shot', { x: 0, y: 0 }, { x: 10, y: 0 }, '#ffffff')
    store().insertCopy(lines()[0])
    expect(lines()[1].points[0]).toEqual({ x: COPY_OFFSET, y: COPY_OFFSET })
    expect(lines()[1].id).not.toBe(lines()[0].id)
  })

  it('deletes items and lines and clears the selection', () => {
    const item = store().addItem({ type: 'ball', color: '#fff' }, 0, 0)
    const line = store().addLine('pass', { x: 0, y: 0 }, { x: 5, y: 0 }, '#fff')
    store().select(item)
    store().deleteElement(item)
    store().deleteElement(line)
    expect(items()).toEqual([])
    expect(lines()).toEqual([])
    expect(store().selectedId).toBeNull()
  })
})

describe('undo / redo', () => {
  it('undoes and redoes adding an item', () => {
    store().addItem({ type: 'ball', color: '#fff' }, 0, 0)
    store().undo()
    expect(items()).toEqual([])
    store().redo()
    expect(items()).toHaveLength(1)
  })

  it('undoes moves, rotations, deletions and field type changes step by step', () => {
    const id = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    store().moveItem(id, 5, 5)
    store().rotateItem(id, 90)
    store().setFieldType('half')
    store().deleteElement(id)

    store().undo()
    expect(items()).toHaveLength(1)
    store().undo()
    expect(store().fieldType).toBe('full')
    store().undo()
    expect(items()[0].rotation).toBe(0)
    store().undo()
    expect([items()[0].x, items()[0].y]).toEqual([0, 0])
  })

  it('clears the redo stack after a new change', () => {
    store().addItem({ type: 'ball', color: '#fff' }, 0, 0)
    store().undo()
    store().addItem({ type: 'cone', color: ORANGE }, 0, 0)
    expect(store().future).toEqual([])
    store().redo()
    expect(items().map((i) => i.type)).toEqual(['cone'])
  })

  it('records a live edit as one step via snapshot and pushHistory', () => {
    const id = store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff')
    const pastBefore = store().past.length
    const before = store().snapshot()
    store().insertLinePoint(id, 1, { x: 5, y: 1 })
    store().setLinePoint(id, 1, { x: 5, y: 2 })
    store().setLinePoint(id, 1, { x: 5, y: 3 })
    store().pushHistory(before)
    expect(store().past.length).toBe(pastBefore + 1)
    store().undo()
    expect(lines()[0].points).toHaveLength(2)
  })

  it('does not record a live edit that changed nothing', () => {
    const pastBefore = store().past.length
    store().pushHistory(store().snapshot())
    expect(store().past.length).toBe(pastBefore)
  })

  it('ignores setting the same field type', () => {
    store().setFieldType('full')
    expect(store().past).toEqual([])
  })

  it('drops the selection if the selected element disappears on undo', () => {
    const id = store().addItem({ type: 'ball', color: '#fff' }, 0, 0)
    store().select(id)
    store().undo()
    expect(store().selectedId).toBeNull()
  })

  it('limits the history length', () => {
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) store().addItem({ type: 'ball', color: '#fff' }, i, 0)
    expect(store().past.length).toBe(HISTORY_LIMIT)
  })

  it('does nothing when there is nothing to undo or redo', () => {
    store().undo()
    store().redo()
    expect(items()).toEqual([])
  })
})

describe('load / new', () => {
  const drill: Drill = {
    title: 'Rondo 4 gegen 2',
    description: 'Aufwärmen',
    category: 'warmup',
    area: 'drill',
    info: { players: 6, durationMin: 10, fieldSize: '', ageGroup: null },
    fieldType: 'penalty',
    pitch: { color: 'darkGreen', grid: 'thirds', orientation: 'portrait' },
    scenes: [
      {
        durationMs: 2000,
        items: [{ id: 'p1', type: 'player', x: 1, y: 2, rotation: 0, size: 1, shape: 'circle', color: '#dc2626', label: '1', name: '', highlight: false }],
        lines: [],
        zones: [],
      },
    ],
  }

  it('loads a drill, clears history and selection, and round-trips via currentDrill', () => {
    store().addItem({ type: 'ball', color: '#fff' }, 0, 0)
    store().loadDrill(drill)
    expect(store().past).toEqual([])
    expect(store().selectedId).toBeNull()
    expect(currentDrill(store())).toEqual(drill)
  })

  it('resets to an empty drill, dated today', () => {
    store().loadDrill(drill)
    store().newDrill()
    expect(currentDrill(store())).toEqual({ ...emptyDrill(), changedAt: todayIso() })
  })
})

describe('day of the last change and footnote', () => {
  it('keeps the day of a loaded drill until something changes', () => {
    store().loadDrill({ ...emptyDrill(), changedAt: '2025-03-01' })
    expect(store().changedAt).toBe('2025-03-01')
    store().select(null)
    expect(store().changedAt).toBe('2025-03-01')
    store().setTitle('Neu')
    expect(store().changedAt).toBe(todayIso())
    expect(currentDrill(store()).changedAt).toBe(todayIso())
  })

  it('leaves older drills without a day when only loaded', () => {
    store().loadDrill(emptyDrill())
    expect(currentDrill(store()).changedAt).toBeUndefined()
  })

  it('hides the footnote per drill and saves it', () => {
    store().loadDrill(emptyDrill())
    store().setHideFootnote(true)
    expect(currentDrill(store()).hideFootnote).toBe(true)
    expect(store().changedAt).toBe(todayIso())
  })
})

describe('title, description and category', () => {
  it('saves the library area without recording it in the history', () => {
    expect(store().area).toBe('drill')
    store().setArea('tactic')
    expect(store().past).toEqual([])
    expect(currentDrill(store()).area).toBe('tactic')
  })

  it('saves drill info without recording it in the history', () => {
    store().setInfo({ players: 12, ageGroup: 'U13' })
    store().setInfo({ durationMin: 20 })
    expect(store().past).toEqual([])
    expect(currentDrill(store()).info).toEqual({ players: 12, durationMin: 20, fieldSize: '', ageGroup: 'U13' })
  })

  it('are saved with the drill but not recorded in the history', () => {
    store().setTitle('Rondo')
    store().setDescription('Zwei Kontakte')
    store().setCategory('passing')
    expect(store().past).toEqual([])
    const drill = currentDrill(store())
    expect([drill.title, drill.description, drill.category]).toEqual(['Rondo', 'Zwei Kontakte', 'passing'])
  })
})

describe('item size', () => {
  it('sets the size of one item, clamped to the allowed range, with undo', () => {
    const id = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    expect(items()[0].size).toBe(DEFAULT_PLAYER_SIZE)
    store().setItemSize(id, 2)
    expect(items()[0].size).toBe(2)
    store().setItemSize(id, 10)
    expect(items()[0].size).toBe(MAX_ITEM_SIZE)
    store().setItemSize(id, 0)
    expect(items()[0].size).toBe(MIN_ITEM_SIZE)
    store().undo()
    expect(items()[0].size).toBe(MAX_ITEM_SIZE)
  })

  it('applies one size to all items in every scene', () => {
    store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    store().addItem({ type: 'cone', color: ORANGE }, 5, 5)
    store().addScene()
    store().setAllItemSizes(2)
    expect(items().map((i) => i.size)).toEqual([2, 2])
    expect(store().scenes[0].items.map((i) => i.size)).toEqual([2, 2])
  })

  it('puts shared set-up elements (the drawn-in field) into every scene that has them', () => {
    const cone = store().addItem({ type: 'cone', color: ORANGE }, 5, 5)
    const player = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    store().addScene()
    const scene = store().scenes[store().sceneIndex]
    store().replaceSceneContentShared(
      { items: scene.items.map((i) => (i.id === cone ? { ...i, size: 2, locked: true } : i)), lines: [], zones: [] },
      (el) => el.id === cone,
    )
    expect(store().scenes.map((sc) => sc.items.find((i) => i.id === cone)?.size)).toEqual([2, 2])
    expect(store().scenes.map((sc) => sc.items.find((i) => i.id === cone)?.locked)).toEqual([true, true])
    expect(store().scenes.every((sc) => sc.items.some((i) => i.id === player))).toBe(true)
    store().undo()
    expect(store().scenes.map((sc) => sc.items.find((i) => i.id === cone)?.size)).toEqual([1, 1])
  })

  it('colors shorts and socks of players and figures in every scene, and resets them', () => {
    const id = store().addItem({ type: 'figure', color: TEAM_COLORS.red, pose: 'run' }, 0, 0)
    const cone = store().addItem({ type: 'cone', color: ORANGE }, 5, 5)
    store().addScene()
    store().setItemsKit([id, cone], 'shorts', '#ffffff')
    store().setItemsKit([id], 'socks', '#111827')
    expect(store().scenes.map((sc) => sc.items[0].kit)).toEqual([
      { shorts: '#ffffff', socks: '#111827' },
      { shorts: '#ffffff', socks: '#111827' },
    ])
    expect(store().scenes[0].items[1].kit).toBeUndefined()
    store().setItemsKit([id], 'shorts', null)
    store().setItemsKit([id], 'socks', null)
    expect(store().scenes[1].items[0].kit).toBeUndefined()
    store().undo()
    expect(store().scenes[1].items[0].kit).toEqual({ socks: '#111827' })
  })

  it('keeps the size of an item the same in every scene', () => {
    const id = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    store().addScene()
    store().addScene()
    store().selectScene(1)
    store().setItemSize(id, 1)
    expect(store().scenes.map((sc) => sc.items[0].size)).toEqual([1, 1, 1])
    store().resizeItems([id], 0.25)
    expect(store().scenes.map((sc) => sc.items[0].size)).toEqual([1.25, 1.25, 1.25])
    store().undo()
    expect(store().scenes.map((sc) => sc.items[0].size)).toEqual([1, 1, 1])
  })

  it('starts players at 150 % and other items at 100 %', () => {
    store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    store().addItem({ type: 'ball', color: '#fff' }, 0, 0)
    expect(items().map((i) => i.size)).toEqual([1.5, 1])
  })
})

describe('zones', () => {
  const zones = () => currentScene(store()).zones

  it('adds a zone with default size, centered at the drop position', () => {
    const id = store().addZone(RECT, 30, 20)
    expect(zones()).toEqual([
      {
        id,
        shape: 'rect',
        x: 30,
        y: 20,
        width: 20,
        height: 15,
        rotation: 0,
        color: '#facc15',
        fillColor: '#facc15',
        fillOpacity: 0.22,
        dashed: false,
        label: '',
        goals: 0,
        corners: null,
      },
    ])
  })

  it('changes position, size, rotation and style as single undo steps', () => {
    const id = store().addZone(ELLIPSE, 30, 20)
    store().updateZone(id, { x: 40, width: 30, height: 12, rotation: -90 })
    store().updateZone(id, { color: '#2563eb', dashed: true })
    expect(zones()[0]).toMatchObject({ x: 40, width: 30, height: 12, rotation: 270, color: '#2563eb', dashed: true })
    store().undo()
    expect(zones()[0].dashed).toBe(false)
    store().undo()
    expect(zones()[0].width).toBe(18)
  })

  it('sets fill and outline separately and keeps the opacity in range', () => {
    const id = store().addZone(RECT, 30, 20)
    store().updateZone(id, { fillColor: '#2563eb', color: '#dc2626', fillOpacity: 0.5 })
    expect(zones()[0]).toMatchObject({ fillColor: '#2563eb', color: '#dc2626', fillOpacity: 0.5 })
    store().updateZone(id, { fillOpacity: 3 })
    expect(zones()[0].fillOpacity).toBe(0.8)
    store().setZoneLive(id, { fillOpacity: -1 })
    expect(zones()[0].fillOpacity).toBe(0)
  })

  it('creates rhombus and trapezoid from templates and resets the corners', () => {
    const id = store().addZone(zoneTemplate('zone-rhombus'), 50, 34)
    expect(zones()[0].corners).toHaveLength(4)
    store().addZone(zoneTemplate('zone-trapezoid'), 50, 34)
    expect(zones()[1].corners![0]).toEqual({ x: -7, y: -7 })
    store().updateZone(id, { corners: null })
    expect(zones()[0].corners).toBeNull()
  })

  it('moves a corner live, recorded as one step via pushHistory', () => {
    const id = store().addZone(RECT, 30, 20)
    const before = store().snapshot()
    store().setZoneLive(id, {
      corners: [
        { x: -5, y: -7.5 },
        { x: 10, y: -7.5 },
        { x: 10, y: 7.5 },
        { x: -10, y: 7.5 },
      ],
    })
    store().pushHistory(before)
    expect(zones()[0].corners![0]).toEqual({ x: -5, y: -7.5 })
    store().undo()
    expect(zones()[0].corners).toBeNull()
  })

  it('creates small-sided fields with built-in goals that can be changed', () => {
    const id = store().addZone(zoneTemplate('field-6'), 50, 34)
    expect(zones()[0]).toMatchObject({ shape: 'rect', goals: 6, width: 40, height: 25 })
    store().updateZone(id, { goals: 4 })
    expect(zones()[0].goals).toBe(4)
  })

  it('keeps zones within the allowed size', () => {
    const id = store().addZone(RECT, 30, 20)
    store().updateZone(id, { width: 0.1, height: 999 })
    expect([zones()[0].width, zones()[0].height]).toEqual([MIN_ZONE_SIZE, MAX_ZONE_SIZE])
  })

  it('copies, finds and deletes zones like other elements', () => {
    const id = store().addZone(TRIANGLE, 30, 20)
    const copyId = store().insertCopy(zones()[0])
    expect(zones()[1]).toMatchObject({ x: 30 + COPY_OFFSET, y: 20 + COPY_OFFSET, shape: 'triangle' })
    expect(store().selectedId).toBe(copyId)
    store().deleteElement(id)
    expect(zones().map((z) => z.id)).toEqual([copyId])
  })

  it('carries zones into a new scene', () => {
    store().addZone(RECT, 30, 20)
    store().addScene()
    expect(zones()).toHaveLength(1)
  })

  it('edits the label live, recorded as one step via pushHistory', () => {
    const id = store().addZone(RECT, 30, 20)
    const before = store().snapshot()
    store().setZoneLive(id, { label: 'Z' })
    store().setZoneLive(id, { label: 'Zone A' })
    store().pushHistory(before)
    expect(zones()[0].label).toBe('Zone A')
    store().undo()
    expect(zones()[0].label).toBe('')
  })
})

describe('multi-selection', () => {
  const zones = () => currentScene(store()).zones

  function setup() {
    const a = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 10, 10)
    const b = store().addItem({ type: 'cone', color: ORANGE }, 20, 20)
    const line = store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff')
    const zone = store().addZone(RECT, 30, 30)
    return { a, b, line, zone }
  }

  it('keeps a single selected id only when exactly one element is selected', () => {
    const { a, b } = setup()
    store().selectMany([a, b])
    expect(store().selectedIds).toEqual([a, b])
    expect(store().selectedId).toBeNull()
    store().toggleSelect(b)
    expect(store().selectedId).toBe(a)
    store().select(null)
    expect(store().selectedIds).toEqual([])
  })

  it('moves items, lines and zones together as one undo step', () => {
    const { a, line, zone } = setup()
    store().moveElements([a, line, zone], 5, -2)
    expect([items()[0].x, items()[0].y]).toEqual([15, 8])
    expect(lines()[0].points[0]).toEqual({ x: 5, y: -2 })
    expect([zones()[0].x, zones()[0].y]).toEqual([35, 28])
    expect(items()[1].x).toBe(20)
    store().undo()
    expect(items()[0].x).toBe(10)
    expect(zones()[0].x).toBe(30)
  })

  it('deletes several elements and drops them from the selection', () => {
    const { a, b, line } = setup()
    store().selectMany([a, line, b])
    store().deleteElements([a, line])
    expect(items().map((i) => i.id)).toEqual([b])
    expect(lines()).toEqual([])
    expect(store().selectedIds).toEqual([b])
  })

  it('duplicates several elements, numbers players and selects the copies', () => {
    const { a, line, zone } = setup()
    const elements = [items()[0], lines()[0], zones()[0]]
    const copies = store().insertCopies(elements)
    expect(copies).toHaveLength(3)
    expect(store().selectedIds).toEqual(copies)
    expect(items().find((i) => i.id === copies[0])?.label).toBe('3')
    expect(lines()).toHaveLength(2)
    expect(zones()[1].x).toBe(30 + COPY_OFFSET)
    expect([a, line, zone].every((id) => !copies.includes(id))).toBe(true)
  })

  it('resizes and colors several items, leaving balls and goals alone', () => {
    const { a, b } = setup()
    const ball = store().addItem({ type: 'ball', color: '#ffffff' }, 0, 0)
    store().resizeItems([a, b], 0.25)
    expect(items().slice(0, 2).map((i) => i.size)).toEqual([1.75, 1.25])
    store().setItemsColor([a, b, ball], '#16a34a')
    expect(items().map((i) => i.color)).toEqual(['#16a34a', '#16a34a', '#ffffff'])
  })
})

describe('addItems', () => {
  it('adds several items as one undo step and numbers them one after another', () => {
    const red = TEAM_COLORS.red
    const ids = store().addItems([
      { item: { type: 'player', color: red }, x: 1, y: 1 },
      { item: { type: 'player', color: red }, x: 2, y: 2 },
      { item: { type: 'player', color: red, label: '10', name: 'Müller' }, x: 3, y: 3 },
    ])
    expect(ids).toHaveLength(3)
    expect(items().map((i) => i.label)).toEqual(['2', '3', '10'])
    expect(items()[2].name).toBe('Müller')
    store().undo()
    expect(items()).toEqual([])
  })
})

describe('name tags, highlight and text boxes', () => {
  it('starts players without name and highlight', () => {
    store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    expect([items()[0].name, items()[0].highlight]).toEqual(['', false])
  })

  it('sets the name live (one undo step via pushHistory) and toggles the highlight with undo', () => {
    const id = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    const before = store().snapshot()
    store().setItemName(id, 'M')
    store().setItemName(id, 'Müller')
    store().pushHistory(before)
    store().setItemHighlight(id, true)
    expect([items()[0].name, items()[0].highlight]).toEqual(['Müller', true])
    store().undo()
    expect(items()[0].highlight).toBe(false)
    store().undo()
    expect(items()[0].name).toBe('')
  })

  it('changes the color of a player with undo and keeps its number', () => {
    const id = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    store().setItemColor(id, '#16a34a')
    expect([items()[0].color, items()[0].label]).toEqual(['#16a34a', '2'])
    store().undo()
    expect(items()[0].color).toBe(TEAM_COLORS.red)
  })

  it('creates text boxes with background color that can be changed', () => {
    const id = store().addItem({ type: 'textbox', color: '#fde047', label: 'Anweisung' }, 10, 10)
    store().setItemColor(id, '#2563eb')
    expect(items()[0]).toMatchObject({ type: 'textbox', color: '#2563eb', label: 'Anweisung', size: 1 })
  })
})

describe('pitch style', () => {
  it('changes pitch color and grid with undo', () => {
    store().setPitchColor('white')
    store().setGrid('positional')
    expect(store().pitch).toMatchObject({ color: 'white', grid: 'positional', orientation: 'landscape' })
    store().undo()
    expect(store().pitch.grid).toBe('none')
    store().undo()
    expect(store().pitch.color).toBe('darkGreenPlain')
  })

  it('switches between landscape and portrait with undo', () => {
    store().setOrientation('portrait')
    expect(store().pitch.orientation).toBe('portrait')
    store().undo()
    expect(store().pitch.orientation).toBe('landscape')
  })

  it('ignores setting the same value again', () => {
    store().setPitchColor('darkGreenPlain')
    store().setGrid('none')
    expect(store().past).toEqual([])
  })
})

describe('player shapes', () => {
  it('starts as a circle unless a shape is given', () => {
    store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    store().addItem({ type: 'player', color: TEAM_COLORS.red, shape: 'triangle' }, 0, 0)
    expect(items().map((i) => i.shape)).toEqual(['circle', 'triangle'])
  })

  it('numbers each shape of a color separately', () => {
    const red = TEAM_COLORS.red
    store().addItem({ type: 'player', color: red }, 0, 0)
    store().addItem({ type: 'player', color: red }, 0, 0)
    store().addItem({ type: 'player', color: red, shape: 'triangle' }, 0, 0)
    store().addItem({ type: 'player', color: red, shape: 'cross' }, 0, 0)
    expect(items().map((i) => i.label)).toEqual(['2', '3', '2', '2'])
  })

  it('changes the shape with undo', () => {
    const id = store().addItem({ type: 'player', color: TEAM_COLORS.blue }, 0, 0)
    store().setItemShape(id, 'cross')
    expect(items()[0].shape).toBe('cross')
    store().undo()
    expect(items()[0].shape).toBe('circle')
  })
})

describe('helpers', () => {
  it('nextPlayerNumber continues after the highest number of that color', () => {
    const base = {
      type: 'player' as const,
      x: 0,
      y: 0,
      rotation: 0,
      size: 1,
      shape: 'circle' as const,
      name: '',
      highlight: false,
    }
    const items = [
      { ...base, id: 'a', color: 'red', label: '7' },
      { ...base, id: 'b', color: 'red', label: 'TW' },
      { ...base, id: 'c', color: 'blue', label: '9' },
    ]
    expect(nextPlayerNumber(items, 'red')).toBe(8)
    expect(nextPlayerNumber(items, 'green')).toBe(FIRST_PLAYER_NUMBER)
  })

  it('gives letter players the next free letter and plain players no number', () => {
    const letter = ITEM_TEMPLATES.find((t) => t.key === 'letter-red')!.item
    const plain = ITEM_TEMPLATES.find((t) => t.key === 'plain-red')!.item
    const coach = ITEM_TEMPLATES.find((t) => t.key === 'coach-TT')!.item
    const [a, b, c, d] = store().addItems([
      { item: letter, x: 10, y: 10 },
      { item: letter, x: 12, y: 10 },
      { item: plain, x: 14, y: 10 },
      { item: coach, x: 16, y: 10 },
    ])
    const label = (id: string) => currentScene(store()).items.find((i) => i.id === id)?.label
    expect([label(a), label(b), label(c), label(d)]).toEqual(['A', 'B', '', 'TT'])
    expect(nextPlayerLetter(currentScene(store()).items, TEAM_COLORS.red)).toBe('C')
  })

  it('changes pitch lines as one undo step and drops default values', () => {
    store().setPitchLines({ lineWidth: 'thick', roundedCorners: true, lineColor: '#111827' })
    expect(store().pitch).toMatchObject({ lineWidth: 'thick', roundedCorners: true, lineColor: '#111827' })
    store().setPitchLines({ lineWidth: 'normal', roundedCorners: false, lineColor: undefined })
    expect('lineWidth' in store().pitch).toBe(false)
    expect('roundedCorners' in store().pitch).toBe(false)
    expect('lineColor' in store().pitch).toBe(false)
    store().undo()
    expect(store().pitch.lineWidth).toBe('thick')
  })

  it('adds plain symbols without number and arrow and toggles the arrow', () => {
    const bare = ITEM_TEMPLATES.find((t) => t.key === 'bare-cross-blue')!.item
    const id = store().addItem(bare, 20, 20)
    const item = () => currentScene(store()).items.find((i) => i.id === id)!
    expect(item()).toMatchObject({ label: '', facing: false, shape: 'cross' })
    store().setItemFacing(id, true)
    expect('facing' in item() && item().facing !== undefined).toBe(false)
    store().setItemFacing(id, false)
    expect(item().facing).toBe(false)
  })

  it('changes the look of several items at once, each only where it fits', () => {
    const a = store().addItem({ type: 'player', color: ORANGE }, 10, 10)
    const b = store().addItem({ type: 'player', color: ORANGE, shape: 'shirt' }, 20, 10)
    const cone = store().addItem({ type: 'cone', color: ORANGE }, 30, 10)
    const fig = store().addItem({ type: 'figure', color: ORANGE, pose: 'stand' }, 40, 10)
    store().addScene()
    const steps = store().past.length
    store().setItemsLook([a, b, cone, fig], { symbol: 'flat', highlight: true, pose: 'run', facing: false })
    expect(store().past.length).toBe(steps + 1)
    const byId = (id: string, scene = store().sceneIndex) => store().scenes[scene].items.find((i) => i.id === id)!
    expect([a, b, cone].map((id) => byId(id).symbol)).toEqual(['flat', 'flat', 'flat'])
    expect(byId(fig).symbol).toBeUndefined()
    expect(byId(fig).pose).toBe('run')
    expect(byId(a).facing).toBe(false)
    expect(byId(cone).facing).toBeUndefined()
    // Highlight in every scene, the rest only in the current one (like for a single item).
    expect([byId(a, 0).highlight, byId(fig, 0).highlight, byId(cone, 0).highlight]).toEqual([true, true, false])
    expect(byId(a, 0).symbol).toBeUndefined()
    store().setItemsLook([a, cone], { symbol: null, shape: 'triangle' })
    expect('symbol' in byId(a)).toBe(false)
    expect(byId(a).shape).toBe('triangle')
    expect(byId(cone).shape).toBe('circle')
  })

  it('turns a pass into a run and back, one undo step each', () => {
    const id = store().addLine('pass', { x: 0, y: 0 }, { x: 10, y: 0 }, '#fff')
    const steps = store().past.length
    store().setLinesType([id], 'run')
    expect(lines()[0]).toMatchObject({ type: 'run', pattern: 'dashed' })
    expect(store().past.length).toBe(steps + 1)
    store().setLinesType([id], 'run')
    expect(store().past.length).toBe(steps + 1)
    store().undo()
    expect(lines()[0]).toMatchObject({ type: 'pass', pattern: 'solid' })
  })

  it('gives players and markers an own border color in every scene', () => {
    const a = store().addItem({ type: 'player', color: ORANGE }, 10, 10)
    const m = store().addItem({ type: 'marker', color: '#ffffff', label: '1' }, 20, 10)
    const cone = store().addItem({ type: 'cone', color: ORANGE }, 30, 10)
    store().addScene()
    store().setItemsRim([a, m, cone], '#dc2626')
    for (const scene of store().scenes) {
      expect(scene.items.filter((i) => i.rim === '#dc2626').map((i) => i.id)).toEqual([a, m])
    }
    store().setItemsRim([a], null)
    expect('rim' in items().find((i) => i.id === a)!).toBe(false)
  })

  it('sets form, size and shadow of the highlight in every scene and drops usual values', () => {
    const a = store().addItem({ type: 'player', color: ORANGE }, 10, 10)
    store().addScene()
    store().setItemsGlowLook([a], { style: 'halo', size: 9, shade: 0.5 })
    for (const scene of store().scenes) expect(scene.items[0]).toMatchObject({ highlight: true, glowStyle: 'halo', glowSize: 3, glowShade: 0.5 })
    store().setItemsGlowLook([a], { style: 'ring', size: 1, shade: 0 })
    expect(['glowStyle' in items()[0], 'glowSize' in items()[0], 'glowShade' in items()[0]]).toEqual([false, false, false])
  })

  it('colors the highlight glow in every scene and switches it on', () => {
    const a = store().addItem({ type: 'player', color: ORANGE }, 10, 10)
    store().addScene()
    store().setItemsGlowColor([a], '#22c55e')
    for (const scene of store().scenes) expect(scene.items[0]).toMatchObject({ highlight: true, glowColor: '#22c55e' })
    store().setItemsGlowColor([a], null)
    expect('glowColor' in items()[0]).toBe(false)
    expect(items()[0].highlight).toBe(true)
  })

  it('keeps guide lines with the drill, outside the undo history', () => {
    const steps = store().past.length
    const id = store().addGuide('x', 20.004)
    store().addGuide('y', 34)
    expect(store().guides).toEqual([{ id, axis: 'x', at: 20 }, { id: expect.any(String), axis: 'y', at: 34 }])
    store().moveGuide(id, 25.5)
    expect(store().guides[0].at).toBe(25.5)
    expect(store().past.length).toBe(steps)
    expect(currentDrill(store()).guides).toHaveLength(2)
    store().removeGuide(id)
    expect(store().guides).toHaveLength(1)
    store().removeGuide(null)
    expect(store().guides).toEqual([])
    expect('guides' in currentDrill(store())).toBe(false)
  })

  it('keeps only pictures that are still used when saving', () => {
    const a = store().addImage('data:image/png;base64,AAA')
    const b = store().addImage('data:image/png;base64,BBB')
    // The same picture twice is stored once.
    expect(store().addImage('data:image/png;base64,AAA')).toBe(a)
    const item = store().addItem({ type: 'image', color: '#ffffff', label: a }, 10, 10)
    store().setPitchBackground({ background: b, backgroundOpacity: 0.4 })
    expect(Object.keys(currentDrill(store()).images ?? {}).sort()).toEqual([a, b].sort())
    expect(store().pitch.backgroundOpacity).toBe(0.4)
    store().deleteElement(item)
    store().setPitchBackground({ background: undefined })
    expect(currentDrill(store()).images).toBeUndefined()
    expect(store().pitch.background).toBeUndefined()
    expect(store().pitch.backgroundOpacity).toBeUndefined()
  })

  it('sets track or boards around the pitch and keeps their crest when saving', () => {
    const c = store().addImage('data:image/png;base64,CCC')
    store().setPitchSurround({ kind: 'boards', text: 'SC Mautern', crest: c })
    expect(store().pitch.surround).toEqual({ kind: 'boards', text: 'SC Mautern', crest: c })
    expect(Object.keys(currentDrill(store()).images ?? {})).toEqual([c])
    store().setPitchSurround({ kind: 'track', text: 'x' })
    expect(store().pitch.surround).toEqual({ kind: 'track' })
    store().undo()
    expect(store().pitch.surround?.kind).toBe('boards')
    store().setPitchSurround(null)
    expect(store().pitch.surround).toBeUndefined()
  })

  it('normalizeAngle keeps angles in [0, 360)', () => {
    expect(normalizeAngle(360)).toBe(0)
    expect(normalizeAngle(-90)).toBe(270)
    expect(normalizeAngle(725)).toBe(5)
  })
})

describe('scenes', () => {
  it('starts with one scene', () => {
    expect(store().scenes).toHaveLength(1)
    expect(store().sceneIndex).toBe(0)
  })

  it('adds a follow-up scene with the same items and no lines, and shows it', () => {
    const player = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 10, 10)
    store().addLine('run', { x: 10, y: 10 }, { x: 30, y: 10 }, '#fff')
    store().addScene()
    expect(store().scenes).toHaveLength(2)
    expect(store().sceneIndex).toBe(1)
    expect(lines()).toEqual([])
    expect(items()[0].id).toBe(player)
    expect([items()[0].x, items()[0].y]).toEqual([30, 10])
  })

  it('changes colors and highlight in every scene, positions only in the current one', () => {
    const player = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 0, 0)
    const cone = store().addItem({ type: 'cone', color: ORANGE }, 5, 5)
    const zone = store().addZone(RECT, 20, 20)
    store().addScene()
    store().addScene()
    store().selectScene(1)
    store().setItemColor(player, '#16a34a')
    store().setItemHighlight(player, true)
    store().setElementsColor([cone], '#2563eb')
    store().updateZone(zone, { color: '#dc2626', fillColor: '#facc15', x: 30 })
    expect(store().scenes.map((sc) => sc.items[0].color)).toEqual(['#16a34a', '#16a34a', '#16a34a'])
    expect(store().scenes.map((sc) => sc.items[0].highlight)).toEqual([true, true, true])
    expect(store().scenes.map((sc) => sc.items[1].color)).toEqual(['#2563eb', '#2563eb', '#2563eb'])
    expect(store().scenes.map((sc) => [sc.zones[0].color, sc.zones[0].fillColor])).toEqual([
      ['#dc2626', '#facc15'],
      ['#dc2626', '#facc15'],
      ['#dc2626', '#facc15'],
    ])
    expect(store().scenes.map((sc) => sc.zones[0].x)).toEqual([20, 30, 20])
  })

  it('sets the caption of the current scene; a new scene starts without one', () => {
    const before = store().snapshot()
    store().setSceneCaptionLive('Aufbau  über außen')
    store().pushHistory(before)
    expect(store().scenes[0].caption).toBe('Aufbau über außen')
    store().addScene()
    expect(store().scenes[1].caption).toBeUndefined()
    store().selectScene(0)
    store().setSceneCaptionLive('   ')
    expect(store().scenes[0].caption).toBeUndefined()
    store().undo()
    expect(store().scenes[0].caption).toBe('Aufbau über außen')
  })

  it('edits only the current scene', () => {
    const id = store().addItem({ type: 'cone', color: ORANGE }, 5, 5)
    store().addScene()
    store().moveItem(id, 20, 20)
    store().selectScene(0)
    expect([items()[0].x, items()[0].y]).toEqual([5, 5])
  })

  it('inserts a new scene directly after the current one', () => {
    store().addScene()
    store().addScene()
    store().selectScene(0)
    store().addItem({ type: 'ball', color: '#fff' }, 0, 0)
    store().addScene()
    expect(store().sceneIndex).toBe(1)
    expect(store().scenes).toHaveLength(4)
    expect(items()).toHaveLength(1)
    expect(store().scenes[2].items).toHaveLength(0)
  })

  it('deletes the current scene but never the last remaining one', () => {
    store().addScene()
    store().deleteScene()
    expect(store().scenes).toHaveLength(1)
    expect(store().sceneIndex).toBe(0)
    store().deleteScene()
    expect(store().scenes).toHaveLength(1)
  })

  it('clamps the scene duration', () => {
    store().setSceneDuration(3000)
    expect(currentScene(store()).durationMs).toBe(3000)
    store().setSceneDuration(5)
    expect(currentScene(store()).durationMs).toBe(MIN_SCENE_DURATION_MS)
  })

  it('ignores invalid scene indexes', () => {
    store().selectScene(5)
    expect(store().sceneIndex).toBe(0)
  })

  it('undoes adding and deleting scenes', () => {
    store().addScene()
    store().undo()
    expect(store().scenes).toHaveLength(1)
    expect(store().sceneIndex).toBe(0)
    store().redo()
    expect(store().scenes).toHaveLength(2)
    store().deleteScene()
    store().undo()
    expect(store().scenes).toHaveLength(2)
  })

  it('jumps back to the edited scene on undo', () => {
    const id = store().addItem({ type: 'cone', color: ORANGE }, 5, 5)
    store().addScene()
    store().moveItem(id, 20, 20)
    store().selectScene(0)
    store().undo()
    expect(store().sceneIndex).toBe(1)
    expect([items()[0].x, items()[0].y]).toEqual([5, 5])
  })

  it('loads and saves all scenes', () => {
    store().addItem({ type: 'ball', color: '#fff' }, 1, 1)
    store().addScene()
    store().addScene()
    const drill = currentDrill(store())
    store().newDrill()
    store().loadDrill(drill)
    expect(store().scenes).toHaveLength(3)
    expect(store().sceneIndex).toBe(0)
  })
})

describe('palette', () => {
  it('offers a neutral player with N and no direction arrow', () => {
    const neutral = ITEM_TEMPLATES.find((t) => t.key === 'neutral')
    expect(neutral?.item).toMatchObject({ type: 'player', shape: 'circle', label: 'N', facing: false })
    expect(ITEM_TEMPLATES.some((t) => t.key === 'shirt-plain-yellow' || t.key === 'shirt-plain-green')).toBe(false)
  })
})

describe('placeItems', () => {
  it('moves items in the current scene as one undo step', () => {
    const [a, b] = store().addItems([
      { item: { type: 'player', color: '#dc2626' }, x: 1, y: 1 },
      { item: { type: 'player', color: '#dc2626' }, x: 2, y: 2 },
    ])
    store().placeItems([{ id: a, x: 10, y: 20, rotation: 180 }, { id: b, x: 30, y: 40, rotation: 0 }], false)
    const items = currentScene(store()).items
    expect(items.find((i) => i.id === a)).toMatchObject({ x: 10, y: 20, rotation: 180 })
    expect(store().scenes).toHaveLength(1)
    store().undo()
    expect(currentScene(store()).items.find((i) => i.id === a)).toMatchObject({ x: 1, y: 1 })
  })

  it('can put the moves into a new scene after the current one', () => {
    const [a] = store().addItems([{ item: { type: 'player', color: '#dc2626' }, x: 1, y: 1 }])
    store().placeItems([{ id: a, x: 10, y: 20, rotation: 0 }], true)
    expect(store().scenes).toHaveLength(2)
    expect(store().sceneIndex).toBe(1)
    expect(store().scenes[0].items[0]).toMatchObject({ x: 1, y: 1 })
    expect(store().scenes[1].items[0]).toMatchObject({ x: 10, y: 20 })
  })
})

describe('fixing elements', () => {
  it('fixes and frees items in every scene, as one undo step each', () => {
    const id = store().addItem({ type: 'cone', color: ORANGE }, 10, 10)
    store().addScene()
    store().setLocked([id], true)
    expect(store().scenes.every((s) => s.items.find((i) => i.id === id)?.locked === true)).toBe(true)
    store().setLocked([id], false)
    expect(store().scenes.some((s) => 'locked' in s.items.find((i) => i.id === id)!)).toBe(false)
    store().undo()
    expect(store().scenes[0].items[0].locked).toBe(true)
  })
  it('makes copies of fixed elements movable', () => {
    const id = store().addItem({ type: 'cone', color: ORANGE }, 10, 10)
    store().setLocked([id], true)
    const cone = store().scenes[0].items.find((i) => i.id === id)!
    store().insertCopies([cone])
    const copy = store().scenes[0].items.find((i) => i.id !== id)!
    expect('locked' in copy).toBe(false)
  })
})

describe('text look', () => {
  it('sets glow, outline and weight of texts in every scene and lets them grow big', () => {
    const id = store().addItem({ type: 'text', color: '#ffffff', label: 'Pressing' }, 30, 30)
    store().addScene()
    store().setTextLook([id], { textGlow: 0.7, textOutline: '#000000', textThin: true, glowColor: '#22d3ee' })
    expect(store().scenes.every((s) => s.items.find((i) => i.id === id)?.textGlow === 0.7)).toBe(true)
    store().setTextLook([id], { textGlow: 0, textOutline: null })
    const text = store().scenes[1].items.find((i) => i.id === id)!
    expect(['textGlow' in text, 'textOutline' in text, text.textThin, text.glowColor]).toEqual([false, false, true, '#22d3ee'])
    store().setItemSize(id, 30)
    expect(store().scenes[0].items.find((i) => i.id === id)!.size).toBe(25)
  })

  it('sets font, capitals, spacing, the grass layer and quick styles with color, opacity and size', () => {
    const id = store().addItem({ type: 'text', color: '#ffffff', label: 'Abschluss' }, 30, 30)
    store().setTextLook([id], { textFamily: 'heavy', textCaps: true, textSpacing: 0.4, textFlat: true, color: '#22d3ee', alpha: 0.25, size: 12 })
    const text = store().scenes[0].items.find((i) => i.id === id)!
    expect(text).toMatchObject({ textFamily: 'heavy', textCaps: true, textSpacing: 0.4, textFlat: true, color: '#22d3ee', alpha: 0.25, size: 12 })
    store().setTextLook([id], { textFamily: null, textCaps: false, textSpacing: null, textFlat: false, alpha: null })
    const plain = store().scenes[0].items.find((i) => i.id === id)!
    expect(['textFamily' in plain, 'textCaps' in plain, 'textSpacing' in plain, 'textFlat' in plain, 'alpha' in plain]).toEqual([false, false, false, false, false])
  })

  it('lays players as discs on the grass and stands them up again', () => {
    const p = store().addItem({ type: 'player', color: '#dc2626', label: '9' }, 30, 30)
    const c = store().addItem({ type: 'cone', color: '#f97316' }, 40, 30)
    store().setPictureFlat([p, c], true)
    const items = currentScene(store()).items
    expect(items.find((i) => i.id === p)?.flat).toBe(true)
    expect(items.find((i) => i.id === c)?.flat).toBeUndefined()
    const saved = parseDrill(serializeDrill(currentDrill(store())))
    expect(saved.scenes[0].items.find((i) => i.id === p)?.flat).toBe(true)
    store().setPictureFlat([p], false)
    expect(currentScene(store()).items.find((i) => i.id === p)?.flat).toBeUndefined()
  })

  it('puts new texts, crests and pictures on the grass', () => {
    const text = store().addItem({ type: 'text', color: '#ffffff', label: 'Hier' }, 30, 30)
    const crest = store().addItem({ type: 'crest', color: '#ffffff', label: '' }, 40, 30)
    const other = store().addItem({ type: 'cone', color: '#f97316' }, 50, 30)
    const items = store().scenes[0].items
    expect(items.find((i) => i.id === text)!.textFlat).toBe(true)
    expect(items.find((i) => i.id === crest)!.flat).toBe(true)
    expect(items.find((i) => i.id === other)).not.toHaveProperty('flat')
  })

  it('sets alignment, line height and a band behind the lines', () => {
    const id = store().addItem({ type: 'text', color: '#ffffff', label: 'Erst passen\ndann laufen' }, 30, 30)
    store().setTextLook([id], { textAlign: 'left', textLineHeight: 1.43, textBand: '#111827', textBandAlpha: 0.05 })
    const text = store().scenes[0].items.find((i) => i.id === id)!
    expect(text).toMatchObject({ textAlign: 'left', textLineHeight: 1.45, textBand: '#111827', textBandAlpha: 0.1 })
    store().setTextLook([id], { textAlign: null, textLineHeight: 1, textBand: null, textBandAlpha: null })
    const plain = store().scenes[0].items.find((i) => i.id === id)!
    expect(['textAlign' in plain, 'textLineHeight' in plain, 'textBand' in plain, 'textBandAlpha' in plain]).toEqual([false, false, false, false])
    // New texts lie on the grass; leaning is for upright ones.
    expect(plain.textFlat).toBe(true)
    store().setTextLook([id], { textFlat: false })
    store().setItemsTilt([id], 47)
    expect(store().scenes[0].items.find((i) => i.id === id)!.tilt).toBe(45)
    store().setItemsTilt([id], 0)
    expect('tilt' in store().scenes[0].items.find((i) => i.id === id)!).toBe(false)
  })

  it('leans signs and names in 3D only where it fits', () => {
    const player = store().addItem({ type: 'player', label: '7', color: '#dc2626', size: 1, name: 'Ben' }, 20, 20)
    const cone = store().addItem({ type: 'cone', label: '', color: '#f97316', size: 1 }, 30, 20)
    store().setItemsTilt([player, cone], 30, true, 'labelTilt')
    store().setItemsTilt([cone], 30)
    const [p, c] = [player, cone].map((id) => store().scenes[0].items.find((i) => i.id === id)!)
    expect([p.labelTilt, c.labelTilt, c.tilt]).toEqual([30, undefined, 30])
    const ball = store().addItem({ type: 'ball', label: '', color: '#ffffff', size: 1 }, 40, 20)
    store().setItemsTilt([ball, player], 90)
    expect([ball, player].map((id) => store().scenes[0].items.find((i) => i.id === id)!.tilt)).toEqual([undefined, 90])
  })

  it('switches texts, text boxes, crests and pictures to black and white in every scene', () => {
    const text = store().addItem({ type: 'text', color: '#dc2626', label: 'Rot' }, 30, 30)
    const cone = store().addItem({ type: 'cone', color: '#f97316', label: '' }, 40, 30)
    store().addScene()
    store().setItemsMono([text, cone], true)
    expect(store().scenes.every((s) => s.items.find((i) => i.id === text)?.mono === true)).toBe(true)
    expect('mono' in store().scenes[0].items.find((i) => i.id === cone)!).toBe(false)
    expect(store().scenes[0].items.find((i) => i.id === text)!.color).toBe('#dc2626')
    store().setItemsMono([text], false)
    expect('mono' in store().scenes[1].items.find((i) => i.id === text)!).toBe(false)
  })
})

describe('title card', () => {
  it('is saved with the drill and is gone after a new drill', () => {
    store().setTitleCard({ kicker: 'Funktion', accent: '#f472b6' })
    expect(currentDrill(store()).titleCard).toEqual({ kicker: 'Funktion', accent: '#f472b6' })
    store().setTitleCard(null)
    expect('titleCard' in currentDrill(store())).toBe(false)
  })
  it('can be undone and redone; live changes between snapshot and pushHistory are one step', () => {
    store().newDrill()
    store().setTitleCard({ kicker: 'A', accent: '#f472b6' })
    store().setTitleCard({ kicker: 'B', accent: '#f472b6' })
    store().undo()
    expect(store().titleCard?.kicker).toBe('A')
    store().redo()
    expect(store().titleCard?.kicker).toBe('B')
    const before = store().snapshot()
    for (const x of [0.1, 0.2, 0.3]) store().setTitleCard({ ...store().titleCard!, x }, true)
    store().pushHistory(before)
    expect(store().titleCard?.x).toBe(0.3)
    store().undo()
    expect(store().titleCard).toEqual({ kicker: 'B', accent: '#f472b6' })
    store().undo()
    store().undo()
    expect(store().titleCard).toBeNull()
  })
})

describe('front and back', () => {
  it('moves elements to the front or back in every scene, as one undo step', () => {
    const a = store().addItem({ type: 'cone', color: ORANGE }, 1, 1)
    const b = store().addItem({ type: 'cone', color: ORANGE }, 2, 2)
    const c = store().addItem({ type: 'cone', color: ORANGE }, 3, 3)
    store().addScene()
    store().reorder([a], 'front')
    expect(store().scenes.map((s) => s.items.map((i) => i.id))).toEqual([[b, c, a], [b, c, a]])
    store().reorder([c], 'back')
    expect(store().scenes[1].items.map((i) => i.id)).toEqual([c, b, a])
    store().undo()
    expect(store().scenes[1].items.map((i) => i.id)).toEqual([b, c, a])
  })
})

describe('own opacity', () => {
  it('sets the opacity of items in every scene, 100 % removes it, never below the minimum', () => {
    const id = store().addItem({ type: 'cone', color: ORANGE }, 1, 1)
    store().addScene()
    store().setAlphaLive([id], 0.5)
    expect(store().scenes.map((s) => s.items[0].alpha)).toEqual([0.5, 0.5])
    store().setAlphaLive([id], 0)
    expect(store().scenes[0].items[0].alpha).toBe(0.1)
    store().setAlphaLive([id], 1)
    expect('alpha' in store().scenes[1].items[0]).toBe(false)
  })

  it('changes the look of a text box in every scene and drops default values', () => {
    const id = store().addItem({ type: 'textbox', color: '#ffffff', label: 'Los', box: { shape: 'oval', tail: 'sw' } }, 5, 5)
    store().addScene()
    store().setTextBoxStyle(id, { font: 'large', tail: undefined })
    expect(store().scenes.map((s) => s.items[0].box)).toEqual([
      { shape: 'oval', font: 'large' },
      { shape: 'oval', font: 'large' },
    ])
    store().setTextBoxStyle(id, { shape: 'rounded', font: 'medium' })
    expect('box' in store().scenes[0].items[0]).toBe(false)
    store().undo()
    expect(store().scenes[0].items[0].box).toEqual({ shape: 'oval', font: 'large' })
  })

  it('sets the opacity of whole zones too', () => {
    const id = store().addZone(RECT, 30, 20)
    store().setAlphaLive([id], 0.3)
    expect(store().scenes[0].zones[0].alpha).toBe(0.3)
  })
})

describe('speech bubbles and the field orientation', () => {
  it('keeps dragged tails on the same spot of the field, in all scenes, as one undo step', () => {
    const id = store().addItem({ type: 'textbox', color: '#ffffff', label: 'Los!', box: { tail: 'e', tailTip: { x: 30, y: 8 } } }, 30, 44)
    const plain = store().addItem({ type: 'textbox', color: '#ffffff', label: 'Text', box: { tail: 's' } }, 60, 20)
    store().addScene()
    const tips = () => store().scenes.map((s) => s.items.find((i) => i.id === id)?.box?.tailTip)
    store().setOrientation('portrait')
    expect(tips()).toEqual([{ x: 8, y: -30 }, { x: 8, y: -30 }])
    expect(items().find((i) => i.id === plain)?.box).toEqual({ tail: 's' })
    store().setOrientation('landscape')
    expect(tips()).toEqual([{ x: 30, y: 8 }, { x: 30, y: 8 }])
    store().setOrientation('portrait')
    store().undo()
    expect(store().pitch.orientation).toBe('landscape')
    expect(tips()[0]).toEqual({ x: 30, y: 8 })
  })
})

describe('safety net: what applies to every scene and what only to the current one', () => {
  const RED = TEAM_COLORS.red
  const GREEN = '#16a34a'
  const itemIn = (scene: number, id: string) => store().scenes[scene].items.find((i) => i.id === id)!

  /** Two players and a cone in three scenes; the second scene is shown. */
  function threeScenes() {
    const a = store().addItem({ type: 'player', color: RED }, 10, 10)
    const b = store().addItem({ type: 'player', color: RED }, 20, 10)
    const cone = store().addItem({ type: 'cone', color: ORANGE }, 30, 10)
    store().addScene()
    store().addScene()
    store().selectScene(1)
    return { a, b, cone }
  }

  it('changes size, color and highlight of one player in every scene', () => {
    const { a, b } = threeScenes()
    store().setItemSize(a, 2)
    store().setItemColor(a, GREEN)
    store().setItemHighlight(a, true)
    for (const scene of [0, 1, 2]) {
      expect(itemIn(scene, a)).toMatchObject({ size: 2, color: GREEN, highlight: true })
      expect(itemIn(scene, b)).toMatchObject({ size: DEFAULT_PLAYER_SIZE, color: RED, highlight: false })
    }
  })

  it('changes size and color of several players in every scene', () => {
    const { a, b, cone } = threeScenes()
    store().resizeItems([a, b], 0.5)
    store().setItemsColor([a, b], GREEN)
    for (const scene of [0, 1, 2]) {
      expect([itemIn(scene, a).size, itemIn(scene, b).size]).toEqual([DEFAULT_PLAYER_SIZE + 0.5, DEFAULT_PLAYER_SIZE + 0.5])
      expect([itemIn(scene, a).color, itemIn(scene, b).color]).toEqual([GREEN, GREEN])
      expect(itemIn(scene, cone)).toMatchObject({ size: 1, color: ORANGE })
    }
  })

  it('changes size, color and highlight of fixed players in every scene too', () => {
    const { a, b } = threeScenes()
    store().setLocked([a, b], true)
    store().setItemSize(a, 2.5)
    store().setItemHighlight(a, true)
    store().resizeItems([b], -0.5)
    store().setItemsColor([a], GREEN)
    store().setElementsColor([b], '#2563eb')
    for (const scene of [0, 1, 2]) {
      expect(itemIn(scene, a)).toMatchObject({ size: 2.5, color: GREEN, highlight: true, locked: true })
      expect(itemIn(scene, b)).toMatchObject({ size: DEFAULT_PLAYER_SIZE - 0.5, color: '#2563eb', locked: true })
    }
  })

  it('moves and turns only in the current scene (with "Mitziehen" off)', () => {
    const { a, b, cone } = threeScenes()
    store().moveItem(a, 40, 50, false)
    store().rotateItem(b, 90)
    store().moveElements([cone], 5, 5, false)
    store().setItemRotation(cone, 45)
    expect([itemIn(1, a).x, itemIn(1, a).y, itemIn(1, b).rotation]).toEqual([40, 50, 90])
    expect([itemIn(1, cone).x, itemIn(1, cone).rotation]).toEqual([35, 45])
    for (const scene of [0, 2]) {
      expect([itemIn(scene, a).x, itemIn(scene, a).y, itemIn(scene, b).rotation]).toEqual([10, 10, 0])
      expect([itemIn(scene, cone).x, itemIn(scene, cone).rotation]).toEqual([30, 0])
    }
  })

  it('undoes and redoes size, color, highlight, moves and turns step by step', () => {
    const { a, b } = threeScenes()
    store().setItemSize(a, 2)
    store().setItemsColor([a, b], GREEN)
    store().setItemHighlight(b, true)
    store().moveItem(a, 40, 40)
    store().rotateItem(a, 180)

    store().undo()
    expect(itemIn(1, a).rotation).toBe(0)
    store().undo()
    expect(itemIn(1, a).x).toBe(10)
    store().undo()
    expect(store().scenes.every((s) => !s.items.find((i) => i.id === b)!.highlight)).toBe(true)
    store().undo()
    expect([0, 1, 2].map((s) => itemIn(s, a).color)).toEqual([RED, RED, RED])
    store().undo()
    expect([0, 1, 2].map((s) => itemIn(s, a).size)).toEqual([DEFAULT_PLAYER_SIZE, DEFAULT_PLAYER_SIZE, DEFAULT_PLAYER_SIZE])

    store().redo()
    store().redo()
    expect([0, 1, 2].map((s) => itemIn(s, b).color)).toEqual([GREEN, GREEN, GREEN])
    store().redo()
    store().redo()
    store().redo()
    expect(itemIn(1, a)).toMatchObject({ x: 40, y: 40, rotation: 180 })
    expect(itemIn(0, a)).toMatchObject({ x: 10, y: 10, rotation: 0, size: 2 })
    store().redo()
    expect(itemIn(1, a).rotation).toBe(180)
  })

  it('adds and deletes scenes, with undo and redo', () => {
    const { a } = threeScenes()
    expect(store().scenes).toHaveLength(3)
    store().moveItem(a, 40, 40)
    store().addScene()
    expect(store().scenes).toHaveLength(4)
    expect(store().sceneIndex).toBe(2)
    expect(itemIn(2, a).x).toBe(40)
    store().deleteScene()
    expect(store().scenes).toHaveLength(3)
    store().undo()
    expect(store().scenes).toHaveLength(4)
    store().redo()
    expect(store().scenes).toHaveLength(3)
  })

  it('duplicates players with the next free numbers, in order', () => {
    const { a, b, cone } = threeScenes()
    expect([itemIn(1, a).label, itemIn(1, b).label]).toEqual(['2', '3'])
    const [copyA, copyB, copyCone] = store().insertCopies([itemIn(1, a), itemIn(1, b), itemIn(1, cone)])
    expect([itemIn(1, copyA).label, itemIn(1, copyB).label]).toEqual(['4', '5'])
    expect(itemIn(1, copyCone)).toMatchObject({ x: 30 + COPY_OFFSET, label: '' })
    expect(store().scenes[0].items.some((i) => i.id === copyA)).toBe(false)
    const next = store().addItem({ type: 'player', color: RED }, 0, 0)
    expect(itemIn(1, next).label).toBe('6')
    store().undo()
    store().undo()
    expect(store().scenes[1].items).toHaveLength(3)
  })
})

describe('Mitziehen – moves carry into the following scenes', () => {
  const setup = () => {
    const id = store().addItem({ type: 'player', color: TEAM_COLORS.red }, 10, 10)
    store().addScene()
    store().addScene()
    store().addScene()
    store().selectScene(0)
    return id
  }
  const at = (scene: number, id: string) => {
    const item = store().scenes[scene].items.find((i) => i.id === id)!
    return [item.x, item.y]
  }

  it('moves the item in later scenes where it still stood at its old place', () => {
    const id = setup()
    store().moveItem(id, 20, 15, true)
    for (const scene of [0, 1, 2, 3]) expect(at(scene, id)).toEqual([20, 15])
  })

  it('stops at the first later scene where the item was moved on its own', () => {
    const id = setup()
    store().selectScene(2)
    store().moveItem(id, 30, 30, false)
    store().selectScene(0)
    store().moveItem(id, 20, 15, true)
    expect([at(0, id), at(1, id), at(2, id), at(3, id)]).toEqual([[20, 15], [20, 15], [30, 30], [10, 10]])
  })

  it('never changes earlier scenes', () => {
    const id = setup()
    store().selectScene(2)
    store().moveItem(id, 25, 25, true)
    expect([at(0, id), at(1, id), at(2, id), at(3, id)]).toEqual([[10, 10], [10, 10], [25, 25], [25, 25]])
  })

  it('works for group moves, but only for items (lines stay per scene)', () => {
    const id = setup()
    const lineId = store().addLine('pass', { x: 0, y: 0 }, { x: 5, y: 0 }, '#ffffff')
    store().moveElements([id, lineId], 2, 3, true)
    expect(at(1, id)).toEqual([12, 13])
    expect(store().scenes[1].lines.find((l) => l.id === lineId)).toBeUndefined()
    expect(store().scenes[0].lines.find((l) => l.id === lineId)!.points[0]).toEqual({ x: 2, y: 3 })
  })

  it('is one undo step for all scenes', () => {
    const id = setup()
    store().moveItem(id, 20, 15, true)
    store().undo()
    for (const scene of [0, 1, 2, 3]) expect(at(scene, id)).toEqual([10, 10])
  })
})

describe('arc lines', () => {
  it('turns a line into an arc, sets an exact radius and back, each as one undo step', () => {
    const id = store().addLine('run', { x: 0, y: 0 }, { x: 20, y: 0 }, '#fff')
    store().setLineArc(id, true)
    let line = lines().find((l) => l.id === id)!
    expect(line.arc).toBe(true)
    expect(line.points).toHaveLength(3)
    expect(arcRadius(line.points)).toBeCloseTo(20, 5)
    store().setLineArcRadius(id, 12.5)
    line = lines().find((l) => l.id === id)!
    expect(arcRadius(line.points)).toBeCloseTo(12.5, 2)
    expect(line.points[0]).toEqual({ x: 0, y: 0 })
    expect(line.points[2]).toEqual({ x: 20, y: 0 })
    store().undo()
    expect(arcRadius(lines().find((l) => l.id === id)!.points)).toBeCloseTo(20, 5)
    store().setLineArc(id, false)
    expect('arc' in lines().find((l) => l.id === id)!).toBe(false)
  })

  it('stops being an arc when a bend is added or removed', () => {
    const id = store().addLine('pass', { x: 0, y: 0 }, { x: 20, y: 0 }, '#fff')
    store().setLineArc(id, true)
    store().insertLinePoint(id, 1, { x: 3, y: 2 })
    expect('arc' in lines().find((l) => l.id === id)!).toBe(false)
  })
})

describe('pictures on the grass', () => {
  it('puts pictures and crests on the grass in every scene and lets them grow to the pitch width', () => {
    const img = store().addItem({ type: 'image', color: '#ffffff', label: 'img1' }, 50, 34)
    const cone = store().addItem({ type: 'cone', color: ORANGE }, 10, 10)
    store().addScene()
    store().setPictureFlat([img, cone], true)
    expect(store().scenes.every((s) => s.items.find((i) => i.id === img)?.flat === true)).toBe(true)
    expect('flat' in items().find((i) => i.id === cone)!).toBe(false)
    store().setItemSize(img, 9)
    expect(items().find((i) => i.id === img)!.size).toBe(5)
    store().setPictureFlat([img], false)
    expect('flat' in items().find((i) => i.id === img)!).toBe(false)
  })
})
