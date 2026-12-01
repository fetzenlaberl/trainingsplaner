import { beforeEach, describe, expect, it } from 'vitest'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'
import { templateDrill } from '../model/templates'
import { decodeDrillHash, encodeDrillHash } from '../share/shareLink'
import { currentDrill, useDrillStore } from '../store/drillStore'
import { exportTilt, exportTurn } from '../store/perspectiveStore'
import { cameraPreset, DEFAULT_CAMERA, isDefaultCamera, matchingPreset, normalizeCamera } from './camera'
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
    expect(cameraPreset('lowTouchline', 'landscape').tilt).toBe(MAX_TILT)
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
