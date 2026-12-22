import { describe, expect, it } from 'vitest'
import { PITCH } from '../../field/dimensions'
import { useDrillStore } from '../../store/drillStore'
import { parseDrill, serializeDrill } from '../serialize'
import { TRAINER_ZONE_COLORS, TRAINER_ZONE_SETS, trainerZoneDrill, trainerZones } from './trainerZones'

describe('trainer zones as circles', () => {
  it('has the six coaches with 4 to 7 circles each', () => {
    expect(TRAINER_ZONE_SETS.map((s) => s.name)).toEqual(['Klopp', 'Flick', 'Nagelsmann', 'Bielsa', 'Glasner', 'De Zerbi'])
    for (const set of TRAINER_ZONE_SETS) {
      expect(set.circles.length).toBeGreaterThanOrEqual(4)
      expect(set.circles.length).toBeLessThanOrEqual(7)
    }
  })

  it('makes ordinary ellipse zones in the legend colors that stay on the pitch', () => {
    const colors = new Set<string>(Object.values(TRAINER_ZONE_COLORS))
    for (const set of TRAINER_ZONE_SETS) {
      const zones = trainerZones(set)
      expect(new Set(zones.map((z) => z.id)).size).toBe(zones.length)
      for (const z of zones) {
        expect(z.shape).toBe('ellipse')
        expect(z.width).toBe(z.height)
        expect(colors.has(z.color)).toBe(true)
        expect(z.label).not.toBe('')
        expect(z.x - z.width / 2).toBeGreaterThanOrEqual(0)
        expect(z.x + z.width / 2).toBeLessThanOrEqual(PITCH.length)
        expect(z.y - z.height / 2).toBeGreaterThanOrEqual(0)
        expect(z.y + z.height / 2).toBeLessThanOrEqual(PITCH.width)
      }
    }
  })

  it('mirrors the circles for a team attacking to the left', () => {
    const set = TRAINER_ZONE_SETS[0]
    const right = trainerZones(set)
    const left = trainerZones(set, true)
    expect(left.map((z) => z.x)).toEqual(right.map((z) => PITCH.length - z.x))
    expect(left.map((z) => z.y)).toEqual(right.map((z) => z.y))
  })

  it('makes a template per coach that survives saving and loading', () => {
    for (const set of TRAINER_ZONE_SETS) {
      const drill = trainerZoneDrill(set.key, `${set.name} Test`)
      expect(drill.scenes[0].zones).toHaveLength(set.circles.length)
      expect(drill.description).toContain('Rekonstruktion')
      expect(parseDrill(serializeDrill(drill))).toEqual(drill)
    }
  })

  it('inserts into the current scene as one undo step and selects the circles', () => {
    const store = useDrillStore.getState()
    const before = store.scenes[store.sceneIndex].zones.length
    store.insertPlacedCopies({ items: [], lines: [], zones: trainerZones(TRAINER_ZONE_SETS[0]) })
    const after = useDrillStore.getState()
    expect(after.scenes[after.sceneIndex].zones).toHaveLength(before + 5)
    expect(after.selectedIds).toHaveLength(5)
    after.undo()
    const undone = useDrillStore.getState()
    expect(undone.scenes[undone.sceneIndex].zones).toHaveLength(before)
  })

  it('can lay the areas out as rectangles or triangles', () => {
    const set = TRAINER_ZONE_SETS[0]
    const round = trainerZones(set)
    const rects = trainerZones(set, false, 'rect')
    expect(rects.every((z) => z.shape === 'rect')).toBe(true)
    expect(rects[0].x).toBeCloseTo(round[0].x)
    expect(rects[0].width).toBeGreaterThan(rects[0].height)
    expect(trainerZones(set, false, 'triangle').every((z) => z.shape === 'triangle')).toBe(true)
  })
})
