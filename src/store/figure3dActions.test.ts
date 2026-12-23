import { beforeEach, describe, expect, it } from 'vitest'
import { currentDrill, currentScene, useDrillStore } from './drillStore'
import { parseDrill, serializeDrill } from '../model/serialize'

const store = () => useDrillStore.getState()
const item = (id: string, scene = store().sceneIndex) => store().scenes[scene].items.find((i) => i.id === id)!

beforeEach(() => store().newDrill())

describe('3D extras in the store', () => {
  it('sets the action only in the current scene, with undo', () => {
    const p = store().addItem({ type: 'player', color: '#dc2626' }, 10, 10)
    const cone = store().addItem({ type: 'cone', color: '#f97316' }, 5, 5)
    store().addScene()
    store().selectScene(0)
    store().setFiguresAct([p, cone], 'header')
    expect(item(p, 0).p3).toEqual({ act: 'header' })
    expect(item(p, 1).p3).toBeUndefined()
    expect(item(cone, 0).p3).toBeUndefined()
    store().setFiguresAct([p], 'auto')
    expect(item(p, 0).p3).toBeUndefined()
    store().undo()
    expect(item(p, 0).p3).toEqual({ act: 'header' })
  })

  it('sets goalkeeper and look in all scenes', () => {
    const p = store().addItem({ type: 'player', color: '#dc2626' }, 10, 10)
    store().addScene()
    store().setFiguresKeeper([p], true)
    store().setFiguresLook([p], 4)
    for (const k of [0, 1]) expect(item(p, k).p3).toEqual({ gk: true, look: 4 })
    store().setFiguresKeeper([p], undefined)
    store().setFiguresLook([p], (i) => ((i.p3?.look ?? 0) + 1) % 12)
    for (const k of [0, 1]) expect(item(p, k).p3).toEqual({ look: 5 })
  })

  it('remembers a camera per scene and keeps it in the file', () => {
    store().addScene()
    const cam = { p: [0, 20, 40] as [number, number, number], t: [1, 0, 0] as [number, number, number] }
    store().setSceneCamera3d(cam)
    expect(currentScene(store()).p3).toEqual({ cam })
    expect(store().scenes[0].p3).toBeUndefined()
    const back = parseDrill(serializeDrill(currentDrill(store())))
    expect(back.scenes[1].p3).toEqual({ cam })
    store().setSceneCamera3d(undefined)
    expect(currentScene(store()).p3).toBeUndefined()
  })

  it('keeps the start view of a loaded drill when saving', () => {
    const d = currentDrill(store())
    store().loadDrill({ ...d, p3: { view: { p: [0, 10, 30], t: [0, 0, 0] } } })
    expect(currentDrill(store()).p3).toEqual({ view: { p: [0, 10, 30], t: [0, 0, 0] } })
  })
})
