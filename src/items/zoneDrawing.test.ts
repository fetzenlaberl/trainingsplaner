import { describe, expect, it } from 'vitest'
import { areaTap, canCloseArea, cleanCorners, polygonZoneGeometry, roundedCorners, traceRounded } from './zoneDrawing'
import { MAX_CORNERS } from './zones'

const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]

describe('area drawing', () => {
  it('turns tapped field points into a zone with corners around its center', () => {
    const g = polygonZoneGeometry([{ x: 10, y: 20 }, { x: 30, y: 20 }, { x: 20, y: 40 }])
    expect(g).toMatchObject({ x: 20, y: 30, width: 20, height: 20 })
    expect(g.corners).toEqual([{ x: -10, y: -10 }, { x: 10, y: -10 }, { x: 0, y: 10 }])
  })

  it('closes on the first corner, refuses flat areas and stops at 64 corners', () => {
    expect(areaTap(square.slice(0, 2), { x: 0, y: 0.2 }, 1)).toBe('add')
    expect(areaTap(square, { x: 0.3, y: 0.2 }, 1)).toBe('close')
    expect(areaTap(square, { x: 5, y: 5 }, 1)).toBe('add')
    expect(areaTap(Array.from({ length: MAX_CORNERS }, (_, i) => ({ x: i, y: i % 2 })), { x: 50, y: 50 }, 1)).toBe('full')
    expect(canCloseArea(square)).toBe(true)
    expect(canCloseArea([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }])).toBe(false)
    expect(cleanCorners([...square, { x: 0, y: 10.01 }, { x: 0, y: 0 }])).toEqual(square)
  })

  it('rounds corners by at most half an edge', () => {
    const corners = roundedCorners(square, 2)
    expect(corners[0]).toEqual({ from: { x: 0, y: 2 }, corner: { x: 0, y: 0 }, to: { x: 2, y: 0 } })
    expect(roundedCorners(square, 20)[1].from).toEqual({ x: 5, y: 0 })
    const calls: string[] = []
    traceRounded({ moveTo: () => calls.push('m'), lineTo: () => calls.push('l'), quadraticCurveTo: () => calls.push('q'), closePath: () => calls.push('z') }, square, 1)
    expect(calls.join('')).toBe('mlqlqlqlqz')
  })
})
