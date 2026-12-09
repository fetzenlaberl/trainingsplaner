import { describe, expect, it } from 'vitest'
import { TEAM_COLORS } from '../items/palette'
import { FORMATIONS } from '../teams/formations'
import { defaultPhaseOptions, effectiveBuildUp, findFormation, phaseOfPlayDrill } from './phaseOfPlay'
import { applyBuildUp, BUILD_UPS, buildUpFits, buildUpsFor } from './phaseOfPlayShapes'
import type { Item } from './types'
import { fullText } from './phaseOfPlayTestText'

const SHAPES = BUILD_UPS.map((b) => b.value)

describe('Build-up structures', () => {
  it('give every field player its own place and leave the keeper alone', () => {
    for (const formation of FORMATIONS) {
      for (const shape of SHAPES) {
        const slots = applyBuildUp(formation.slots, shape)
        expect(slots).toHaveLength(formation.slots.length)
        expect(slots.map((s) => s.position)).toEqual(formation.slots.map((s) => s.position))
        const places = slots.map((s) => `${s.depth}/${s.width}`)
        expect(new Set(places).size).toBe(places.length)
        const keeper = formation.slots.findIndex((s) => s.position === 'TW')
        expect(slots[keeper]).toEqual(formation.slots[keeper])
      }
    }
  })

  it('suit all usual four-back formations', () => {
    for (const key of ['4-4-2', '4-3-3', '4-2-3-1', '4-1-4-1']) {
      expect(buildUpsFor(findFormation(key).slots).map((b) => b.value)).toEqual(SHAPES)
    }
  })

  it('are not offered where they make no sense, and the builder then keeps the formation', () => {
    const slots = findFormation('6-3-1').slots
    expect(buildUpFits(slots, 'sixDrops')).toBe(false)
    const options = { ...defaultPhaseOptions('twoThirds'), attack: { formation: '6-3-1', color: TEAM_COLORS.red }, buildUp: 'sixDrops' as const }
    expect(effectiveBuildUp(options)).toBe('none')
    expect(fullText(phaseOfPlayDrill(options))).not.toContain('Aufbau-Struktur')
  })

  it('"Sechser kippt ab": a holding midfielder stands between the centre-backs, the full-backs push up', () => {
    const drill = phaseOfPlayDrill({ ...defaultPhaseOptions('twoThirds'), buildUp: 'sixDrops' })
    const red = drill.scenes[0].items.filter((i) => i.type === 'player' && i.color === TEAM_COLORS.red)
    const by = (label: string) => red.filter((p) => p.label === label)
    const ivs = by('IV')
    const sixes = by('ZDM')
    const dropped = sixes.sort((a, b) => a.x - b.x)[0]
    expect(Math.abs(dropped.x - ivs[0].x)).toBeLessThan(4)
    expect(dropped.y).toBeGreaterThan(Math.min(...ivs.map((p) => p.y)))
    expect(dropped.y).toBeLessThan(Math.max(...ivs.map((p) => p.y)))
    for (const fullback of [...by('LV'), ...by('RV')]) expect(fullback.x).toBeGreaterThan(dropped.x + 8)
    expect(fullText(drill)).toContain('Sechser kippt')
  })

  it('"3-2-5": five players on the last line', () => {
    const drill = phaseOfPlayDrill({ ...defaultPhaseOptions('full'), buildUp: 'threeTwoFive', block: 'mid' })
    const red: Item[] = drill.scenes[0].items.filter((i) => i.type === 'player' && i.color === TEAM_COLORS.red)
    const front = Math.max(...red.map((p) => p.x))
    expect(red.filter((p) => p.x > front - 6)).toHaveLength(5)
  })

  it('"Außenverteidiger rückt ein": the right back stands in midfield', () => {
    const plain = phaseOfPlayDrill(defaultPhaseOptions('twoThirds'))
    const inverted = phaseOfPlayDrill({ ...defaultPhaseOptions('twoThirds'), buildUp: 'fullbackInverts' })
    const rv = (d: typeof plain) => d.scenes[0].items.find((i) => i.type === 'player' && i.label === 'RV' && i.color === TEAM_COLORS.red)!
    expect(Math.abs(rv(inverted).y - 34)).toBeLessThan(Math.abs(rv(plain).y - 34) - 10)
  })
})
