import { beforeEach, describe, expect, it } from 'vitest'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'
import { templateDrill } from '../model/templates'
import { decodeDrillHash, encodeDrillHash } from '../share/shareLink'
import { currentDrill, useDrillStore } from '../store/drillStore'
import { exportTilt, exportTurn } from '../store/perspectiveStore'
import { cameraAt, cameraPreset, DEFAULT_CAMERA, easeInOut, isDefaultCamera, matchingPreset, normalizeCamera, sceneCamera } from './camera'
import { videoFrameSize } from '../video/plan'
import { warpedSize } from './perspective'
import type { Camera, Scene } from '../model/types'
import { MAX_TILT, MIN_TILT } from './perspective'

const store = () => useDrillStore.getState()

describe('camera', () => {
  beforeEach(() => store().loadDrill(emptyDrill()))

  it('keeps tilt and turn in their ranges', () => {
    expect(normalizeCamera({ on: true, tilt: 5, turn: 200 })).toEqual({ on: true, tilt: MIN_TILT, turn: -160 })
    expect(normalizeCamera({ on: true, tilt: 99, turn: -90.4 })).toEqual({ on: true, tilt: MAX_TILT, turn: -90 })
    expect(isDefaultCamera(DEFAULT_CAMERA)).toBe(true)
  })

  it('has presets that stand behind the left goal in landscape and in portrait', () => {
    expect(cameraPreset('top', 'landscape').on).toBe(false)
    expect(cameraPreset('behindGoal', 'landscape')).toEqual({ on: true, tilt: 45, turn: -90 })
    expect(cameraPreset('behindGoal', 'portrait')).toEqual({ on: true, tilt: 45, turn: 0 })
    expect(cameraPreset('lowTouchline', 'landscape').tilt).toBe(65)
    expect(matchingPreset({ on: true, tilt: 40, turn: 0 }, 'landscape')).toBe('stand')
    expect(matchingPreset({ on: false, tilt: 30, turn: 45 }, 'landscape')).toBe('top')
    expect(matchingPreset({ on: true, tilt: 41, turn: 0 }, 'landscape')).toBeNull()
  })

  it('is saved with the drill and restored when it is opened; the flat view is not written', () => {
    expect(currentDrill(store()).camera).toBeUndefined()
    store().setCamera({ on: true, tilt: 50, turn: 45 })
    const saved = currentDrill(store())
    expect(saved.camera).toEqual({ on: true, tilt: 50, turn: 45 })
    const reopened = parseDrill(serializeDrill(saved))
    expect(reopened.camera).toEqual({ on: true, tilt: 50, turn: 45 })
    store().loadDrill(emptyDrill())
    expect(store().camera).toEqual(DEFAULT_CAMERA)
    store().loadDrill(reopened)
    expect(store().camera).toEqual({ on: true, tilt: 50, turn: 45 })
    expect([exportTilt(), exportTurn()]).toEqual([50, 45])
  })

  it('marks the drill as changed but is no undo step', () => {
    useDrillStore.setState({ changedAt: '2020-01-01' })
    store().setCamera({ on: true })
    expect(store().changedAt).not.toBe('2020-01-01')
    expect(store().past).toHaveLength(0)
    store().setCamera({ on: false })
    expect(exportTilt()).toBeNull()
  })

  it('reads older files without a camera as flat and rejects a broken camera', () => {
    const data = JSON.parse(serializeDrill(emptyDrill()))
    expect(parseDrill(JSON.stringify(data)).camera).toBeUndefined()
    expect(parseDrill(JSON.stringify({ ...data, camera: { on: false, tilt: 45, turn: 0 } })).camera).toBeUndefined()
    expect(() => parseDrill(JSON.stringify({ ...data, camera: { on: 'ja', tilt: 45, turn: 0 } }))).toThrow()
  })

  it('comes with the perspective templates and travels in shared links', () => {
    expect(templateDrill('perspective').camera?.on).toBe(true)
    const drill = { ...emptyDrill(), camera: { on: true, tilt: 30, turn: -90 } }
    expect(decodeDrillHash(encodeDrillHash(drill)).camera).toEqual({ on: true, tilt: 30, turn: -90 })
  })
})

const scene = (camera?: Camera): Scene => ({ durationMs: 1000, items: [], lines: [], zones: [], ...(camera ? { camera } : {}) })
const base: Camera = { on: true, tilt: 40, turn: 0 }

describe('camera per scene', () => {
  beforeEach(() => store().loadDrill(emptyDrill()))

  it('uses the own camera of a scene, otherwise the base camera', () => {
    expect(sceneCamera(scene(), base)).toBe(base)
    expect(sceneCamera(scene({ on: false, tilt: 45, turn: 0 }), base).on).toBe(false)
  })

  it('glides between scenes with ease-in/out, turning the shorter way', () => {
    const scenes = [scene({ on: true, tilt: 30, turn: 170 }), scene({ on: true, tilt: 50, turn: -170 })]
    expect(cameraAt(scenes, base, 0, 0)).toEqual({ tilt: 30, turn: 170, distance: null })
    const middle = cameraAt(scenes, base, 0, 500)
    expect(middle.tilt).toBeCloseTo(40)
    expect(Math.abs(middle.turn)).toBeCloseTo(180)
    // Eased: after a quarter of the time less than a quarter of the way.
    expect(cameraAt(scenes, base, 0, 250).tilt!).toBeLessThan(35)
    expect(cameraAt(scenes, base, 0, 1000)).toEqual({ tilt: 50, turn: -170, distance: null })
    expect(easeInOut(0.5)).toBeCloseTo(0.5)
  })

  it('tips smoothly from the flat view into 3D and back', () => {
    const scenes = [scene({ on: false, tilt: 45, turn: 0 }), scene(), scene({ on: false, tilt: 45, turn: 0 })]
    expect(cameraAt(scenes, base, 0, 0).tilt).toBeNull()
    const rising = cameraAt(scenes, base, 0, 500).tilt!
    expect(rising).toBeGreaterThan(0)
    expect(rising).toBeLessThan(40)
    expect(cameraAt(scenes, base, 0, 1000).tilt).toBe(40)
    expect(cameraAt(scenes, base, 0, 2000).tilt).toBeNull()
    expect(cameraAt(scenes, base, 2, null).tilt).toBeNull()
  })

  it('gives a scene its own camera as one undo step; fine-tuning changes only that scene', () => {
    store().setCamera({ on: true, tilt: 40 })
    store().addScene()
    store().setSceneOwnCamera(true)
    expect(store().scenes[1].camera).toEqual({ on: true, tilt: 40, turn: 0 })
    const steps = store().past.length
    store().setCamera({ turn: 90 })
    expect(store().past.length).toBe(steps)
    expect(store().scenes[1].camera?.turn).toBe(90)
    expect(store().camera.turn).toBe(0)
    expect([exportTilt(), exportTurn()]).toEqual([40, 90])
    store().selectScene(0)
    expect(exportTurn()).toBe(0)
    store().selectScene(1)
    store().setSceneOwnCamera(false)
    expect(store().scenes[1].camera).toBeUndefined()
    store().undo()
    expect(store().scenes[1].camera?.turn).toBe(90)
  })

  it('keeps a flat own camera of a scene in files and rejects a broken one', () => {
    const drill = { ...emptyDrill(), camera: base, scenes: [scene(), scene({ on: false, tilt: 45, turn: 0 })] }
    const back = parseDrill(serializeDrill(drill))
    expect(back.scenes[0].camera).toBeUndefined()
    expect(back.scenes[1].camera).toEqual({ on: false, tilt: 45, turn: 0 })
    const data = JSON.parse(serializeDrill(drill))
    data.scenes[1].camera = { on: true }
    expect(() => parseDrill(JSON.stringify(data))).toThrow()
  })

  it('keeps, clamps and glides an own camera distance', () => {
    expect(normalizeCamera({ on: true, tilt: 50, turn: 0, distance: 9 }).distance).toBe(4)
    expect(normalizeCamera({ on: true, tilt: 50, turn: 0, distance: 2.123 }).distance).toBe(2.1)
    expect(normalizeCamera({ on: true, tilt: 50, turn: 0 })).not.toHaveProperty('distance')
    expect(isDefaultCamera({ on: false, tilt: 45, turn: 0, distance: 2 })).toBe(false)
    const scenes = [
      { durationMs: 1000, camera: { on: true, tilt: 50, turn: 0, distance: 2 } },
      { durationMs: 1000, camera: { on: true, tilt: 50, turn: 0, distance: 3 } },
    ]
    expect(cameraAt(scenes, DEFAULT_CAMERA, 0, 500).distance).toBeCloseTo(2.5)
    const drill = { ...emptyDrill(), camera: { on: true, tilt: 60, turn: 5, distance: 1.75 } }
    expect(parseDrill(serializeDrill(drill)).camera).toEqual({ on: true, tilt: 60, turn: 5, distance: 1.75 })
    const data = JSON.parse(serializeDrill(drill))
    data.camera.distance = 'near'
    expect(() => parseDrill(JSON.stringify(data))).toThrow()
  })

  it('keeps one video frame size that fits the largest view', () => {
    expect(videoFrameSize(1280, 820, [{ tilt: null, turn: 0, distance: null }])).toEqual({ width: 1280, height: 820 })
    const tilted = warpedSize(1280, 820, 45, 90).height
    expect(videoFrameSize(1280, 820, [{ tilt: 45, turn: 0, distance: null }, { tilt: 45, turn: 90, distance: null }]).height).toBe(
      Math.max(tilted, warpedSize(1280, 820, 45, 0).height),
    )
  })
})
