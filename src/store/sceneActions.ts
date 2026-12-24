import { nextSceneFrom, scenesFromSteps } from '../animation/scenes'
import { joinedOrder, joinedScenes } from '../animation/playScenes'
import { suggestedDuration } from '../animation/stepTiming'
import { findPathLine } from '../animation/interpolate'
import { MAX_CAPTION_LENGTH } from '../animation/caption'
import { equalCameras, normalizeCamera } from '../perspective/camera'
import type { Item, Line, Scene, Zone } from '../model/types'
import { MIN_SCENE_DURATION_MS, MAX_SCENE_DURATION_MS, currentScene, recorded, editScene, selection, type SetDrill, type GetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'
import { SHOWCASE_CAMERA, showcaseLook } from '../model/showcase'

/** Scenes: choosing, adding, deleting, duration, caption, content and the camera (also per scene). */
export function sceneActions(set: SetDrill, _get: GetDrill): Pick<DrillState, 'replaceSceneContent' | 'replaceSceneContentShared' | 'selectScene' | 'addScene' | 'addScenesFromSteps' | 'numberJoinedLines' | 'fitSceneDurations' | 'deleteScene' | 'setSceneCaptionLive' | 'setSceneDuration' | 'setPace' | 'setCamera' | 'setSceneOwnCamera' | 'applyShowcase'> {
  return {
  replaceSceneContent: ({ items, lines, zones }) =>
    set((s) => ({ ...recorded(s), scenes: editScene(s, () => ({ items, lines, zones })), ...selection([]) })),
  replaceSceneContentShared: (content, shared) =>
    set((s) => {
      const merge = <T extends Item | Line | Zone>(own: T[], from: T[]): T[] => [
        ...from.filter(shared),
        ...own.filter((element) => !shared(element)),
      ]
      return {
        ...recorded(s),
        scenes: s.scenes.map((scene, i) => {
          if (i === s.sceneIndex) return { ...scene, ...content }
          const hasShared = [...scene.items, ...scene.lines, ...scene.zones].some(shared)
          if (!hasShared) return scene
          return {
            ...scene,
            items: merge(scene.items, content.items),
            lines: merge(scene.lines, content.lines),
            zones: merge(scene.zones, content.zones),
          }
        }),
        ...selection([]),
      }
    }),
  selectScene: (index) =>
    set((s) =>
      index < 0 || index >= s.scenes.length ? {} : { sceneIndex: index, ...selection([]) },
    ),
  addScene: () =>
    set((s) => {
      const scenes = [...s.scenes]
      scenes.splice(s.sceneIndex + 1, 0, nextSceneFrom(currentScene(s)))
      return { ...recorded(s), scenes, sceneIndex: s.sceneIndex + 1, ...selection([]) }
    }),
  addScenesFromSteps: () =>
    set((s) => {
      const scene = currentScene(s)
      // Without numbers: the order in which the arrows join. Caption and camera stay with the first scene.
      const made =
        joinedOrder(scene).size > 0
          ? joinedScenes(scene).scenes.map((m, i) => (i === 0 ? m : { durationMs: scene.durationMs, ...(scene.pace ? { pace: scene.pace } : {}), items: m.items, lines: m.lines, zones: m.zones }))
          : scenesFromSteps(scene)
      if (made.length === 0) return {}
      // The current scene becomes the first of the series; later scenes are replaced.
      const scenes = [...s.scenes.slice(0, s.sceneIndex), ...made]
      return { ...recorded(s), scenes, ...selection([]) }
    }),
  numberJoinedLines: () =>
    set((s) => {
      const order = joinedOrder(currentScene(s))
      if (order.size === 0) return {}
      return { ...recorded(s), scenes: editScene(s, (scene) => ({ lines: scene.lines.map((l) => (order.has(l.id) ? { ...l, step: order.get(l.id)! } : l)) })) }
    }),
  fitSceneDurations: () =>
    set((s) => {
      const scenes = s.scenes.map((scene, i) => {
        // Scenes with a pace already have their length.
        if (scene.pace) return scene
        const durationMs = suggestedDuration(scene, s.scenes[i + 1], s.stepTiming, findPathLine)
        return durationMs === scene.durationMs ? scene : { ...scene, durationMs }
      })
      if (scenes.every((scene, i) => scene === s.scenes[i])) return {}
      return { ...recorded(s), scenes }
    }),
  deleteScene: () =>
    set((s) => {
      if (s.scenes.length <= 1) return {}
      const scenes = s.scenes.filter((_, i) => i !== s.sceneIndex)
      return {
        ...recorded(s),
        scenes,
        sceneIndex: Math.min(s.sceneIndex, scenes.length - 1),
        ...selection([]),
      }
    }),
  setSceneCaptionLive: (caption) =>
    set((s) => {
      // Spaces are kept while typing; files store the cleaned caption.
      const text = caption.replace(/\s+/g, ' ').slice(0, MAX_CAPTION_LENGTH)
      return {
        scenes: s.scenes.map((scene, i) => {
          if (i !== s.sceneIndex) return scene
          const next: Scene = { ...scene, caption: text }
          if (!text.trim()) delete next.caption
          return next
        }),
      }
    }),
  setPace: (pace, all = false) =>
    set((s) => ({
      ...recorded(s),
      scenes: s.scenes.map((scene, i) => {
        if ((!all && i !== s.sceneIndex) || scene.pace === pace) return scene
        const { pace: _old, ...rest } = scene
        return pace ? { ...rest, pace } : rest
      }),
    })),
  setSceneDuration: (durationMs) =>
    set((s) => {
      const clamped = Math.min(Math.max(durationMs, MIN_SCENE_DURATION_MS), MAX_SCENE_DURATION_MS)
      if (currentScene(s).durationMs === clamped) return {}
      return { ...recorded(s), scenes: editScene(s, () => ({ durationMs: clamped })) }
    }),
  setCamera: (change) =>
    set((s) => {
      const own = currentScene(s).camera
      const before = own ?? s.camera
      const camera = normalizeCamera({ ...before, ...change })
      if (equalCameras(camera, before)) return {}
      // Fine-tuning is no undo step, also for the own camera of a scene.
      return own ? { scenes: editScene(s, () => ({ camera })) } : { camera }
    }),
  applyShowcase: () =>
    set((s) => {
      const look = showcaseLook(s.pitch, s.scenes)
      return { ...recorded(s), ...look, camera: normalizeCamera({ ...s.camera, ...SHOWCASE_CAMERA }) }
    }),
  setSceneOwnCamera: (own) =>
    set((s) => {
      const scene = currentScene(s)
      if (own === (scene.camera !== undefined)) return {}
      return {
        ...recorded(s),
        scenes: s.scenes.map((sc, i) => {
          if (i !== s.sceneIndex) return sc
          if (own) return { ...sc, camera: { ...s.camera } }
          const next = { ...sc }
          delete next.camera
          return next
        }),
      }
    }),
  }
}
