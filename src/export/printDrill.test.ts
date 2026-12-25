import { beforeEach, describe, expect, it } from 'vitest'
import { emptyDrill } from '../model/serialize'
import type { Item } from '../model/types'
import { usePrintCropStore } from '../store/printCropStore'
import { cropZoom } from './cropArea'
import { printCrop } from './printDrill'

const player = (x: number, y: number) => ({ id: `${x}-${y}`, type: 'player', x, y, size: 1, label: '', name: '', rotation: 0, color: '#dc2626' }) as Item

function drillWith(items: Item[]) {
  const drill = emptyDrill()
  return { ...drill, fieldType: 'full' as const, scenes: [{ ...drill.scenes[0], items }] }
}

describe('drill pictures in the PDFs of session, series and home programme', () => {
  beforeEach(() => usePrintCropStore.setState({ on: true }))

  it('crops a small drill only when switched on', () => {
    const drill = drillWith([player(80, 20), player(90, 28)])
    const crop = printCrop(drill)!
    expect(crop.x).toBeGreaterThan(65)
    expect(crop.width).toBeLessThan(35)
    usePrintCropStore.setState({ on: false })
    expect(printCrop(drill)).toBeNull()
  })

  it('prints the whole field for large, empty and 3D drills', () => {
    expect(printCrop(drillWith([player(2, 2), player(103, 66)]))).toBeNull()
    expect(printCrop(drillWith([]))).toBeNull()
    const drill = drillWith([player(80, 20)])
    expect(printCrop({ ...drill, camera: { on: true, tilt: 50, turn: 0 } })).toBeNull()
  })

  it('enlarges a part at most four times', () => {
    const whole = { x: 0, y: 0, width: 100, height: 60 }
    expect(cropZoom(whole, { x: 0, y: 0, width: 50, height: 20 })).toBe(2)
    expect(cropZoom(whole, { x: 0, y: 0, width: 10, height: 10 })).toBe(4)
  })
})
