import { describe, expect, it } from 'vitest'
import { fieldVariantDrill } from '../model/fieldTemplates'
import { parseDrill, serializeDrill } from '../model/serialize'
import { parseBackup, serializeBackup } from '../library/library'
import { applyDesign, BUILT_IN_DESIGNS, copyDesign, defaultKits, designFromData, designFromDrill, goalkeeperIds, markingColor, playerColorOrder, playerNameList, setPlayerNames } from './design'
import { emptyDrill } from '../model/serialize'
import type { Drill, Item } from '../model/types'

const navy = BUILT_IN_DESIGNS.find((d) => d.id === 'design-builtin-navy')!
const whiteboard = BUILT_IN_DESIGNS.find((d) => d.id === 'design-builtin-whiteboard')!

describe('design templates', () => {
  it('come with five valid ready-made designs', () => {
    expect(BUILT_IN_DESIGNS).toHaveLength(5)
    for (const { builtIn, ...design } of BUILT_IN_DESIGNS) {
      expect(builtIn).toBe(true)
      expect(designFromData(design)).toEqual(design)
    }
  })

  it('orders player colors by how often they are used', () => {
    const drill = fieldVariantDrill('overload') // 5 blue, 3 red
    expect(playerColorOrder(drill)).toEqual(['#2563eb', '#dc2626'])
  })

  it('puts the look onto the whole drill and keeps positions', () => {
    const drill = fieldVariantDrill('possessionTransfer')
    const styled = applyDesign(drill, whiteboard)
    expect(styled.pitch.color).toBe('white')
    expect(styled.pitch.lineColor).toBeUndefined()
    expect(styled.pitch.orientation).toBe('portrait')
    const players = styled.scenes[0].items.filter((i) => i.type === 'player')
    // Five each: the first three colors map onto team A, team B and the neutrals.
    expect(new Set(players.map((p) => p.color))).toEqual(new Set(whiteboard.teams))
    expect(players.every((p) => p.symbol === 'flat')).toBe(true)
    const before = drill.scenes[0].items.map((i) => [i.x, i.y])
    expect(styled.scenes[0].items.map((i) => [i.x, i.y])).toEqual(before)
    // The unfilled field outline takes the marking color of the design.
    expect(styled.scenes[0].zones[0].color).toBe(markingColor(whiteboard.pitch))
    expect(parseDrill(serializeDrill(styled))).toEqual(styled)
  })

  it('styles drawn lines by type and markings in the pitch line color', () => {
    const drill = fieldVariantDrill('zones')
    const styled = applyDesign(drill, navy)
    const dividers = styled.scenes[0].lines.filter((l) => l.type === 'line')
    expect(dividers.length).toBeGreaterThan(0)
    expect(dividers.every((l) => l.color === navy.pitch.lineColor)).toBe(true)
  })

  it('takes a design from a drill and keeps it through a backup', () => {
    const styled = applyDesign(fieldVariantDrill('possessionTransfer'), navy)
    const design = designFromDrill(styled, BUILT_IN_DESIGNS[0], 'Mein Design', 'design-own', 5)
    expect(design.pitch).toEqual(navy.pitch)
    expect(design.builtIn).toBeUndefined()
    expect(designFromData(design)).toEqual(design)
    const copy = copyDesign(navy, 'design-copy', 7)
    expect(copy.builtIn).toBeUndefined()
    const backup = parseBackup(serializeBackup({ entries: [], sessions: [], teams: [], days: [], designs: [design, copy] }))
    expect(backup.designs).toEqual([design, copy])
  })

  it('shortens or removes name tags and colors the goals', () => {
    const drill = fieldVariantDrill('standard')
    const item = drill.scenes[0].items.find((i) => i.type === 'player')!
    item.name = 'Max Müller'
    const short = { ...navy, player: { ...navy.player, names: 'initials' as const }, goalColor: '#ff0000' }
    const styled = applyDesign(drill, short)
    expect(styled.scenes[0].items.find((i) => i.id === item.id)!.name).toBe('MM')
    expect(styled.scenes[0].items.filter((i) => i.type === 'goal').every((g) => g.color === '#ff0000')).toBe(true)
    // Initials stay initials when applied again; "none" removes the tag.
    expect(applyDesign(styled, short).scenes[0].items.find((i) => i.id === item.id)!.name).toBe('MM')
    const none = applyDesign(drill, { ...navy, player: { ...navy.player, names: 'none' } })
    expect(none.scenes[0].items.find((i) => i.id === item.id)!.name).toBe('')
    // Designs saved before name tags and goal color keep both as they are.
    const { goalColor: _g, ...old } = navy
    const parsed = designFromData({ ...old, player: { shape: 'circle', symbol: 'flat', size: null, facing: false } })
    expect(parsed?.goalColor).toBeNull()
    expect(parsed?.player.names).toBe('keep')
  })

  it('can set a plain pitch without stripes', () => {
    const plain = { ...BUILT_IN_DESIGNS[2], pitch: { ...BUILT_IN_DESIGNS[2].pitch, mowing: 'none' as const } }
    expect(designFromData(plain)?.pitch.mowing).toBe('none')
    expect(applyDesign(fieldVariantDrill('standard'), plain).pitch).toMatchObject({ color: 'black', mowing: 'none' })
    // An own turf goes along with a design as well.
    const turf = { pattern: 'none' as const, light: '#4f8f3a', dark: '#2f6a2b', band: 6, angle: 45, soft: 0.4, contrast: 1, blades: 0.5, patches: 0.5, wear: 0 }
    const meadow = { ...plain, pitch: { ...plain.pitch, turf } }
    expect(designFromData(meadow)?.pitch.turf).toEqual(turf)
    expect(applyDesign(fieldVariantDrill('standard'), meadow).pitch.turf).toEqual(turf)
    expect('turf' in applyDesign(applyDesign(fieldVariantDrill('standard'), meadow), plain).pitch).toBe(false)
    // Its picture belongs to the drill and does not go into a design.
    const logo = { image: 'img-1', mode: 'mow' as const, x: 50, y: 30, size: 25, strength: 0.8 }
    const drillWithLogo = { ...fieldVariantDrill('standard'), pitch: { ...meadow.pitch, grid: 'none' as const, orientation: 'landscape' as const, turf: { ...turf, picture: logo } } }
    expect(designFromDrill(drillWithLogo, navy, 'x', 'own', 0).pitch.turf).toEqual(turf)
    // Special patterns belong to the design too; a design without one takes it away.
    const circles = { ...plain, pitch: { ...plain.pitch, mowing: 'across' as const, mowPattern: 'circles' as const } }
    expect(designFromData(circles)?.pitch.mowPattern).toBe('circles')
    const drill = applyDesign(fieldVariantDrill('standard'), circles)
    expect(drill.pitch.mowPattern).toBe('circles')
    expect('mowPattern' in applyDesign(drill, plain).pitch).toBe(false)
  })

  it('keeps an own pitch color and a player size in percent', () => {
    const { builtIn: _b, ...base } = navy
    const own = {
      ...base,
      pitch: { ...navy.pitch, gradient: { from: '#123456', to: '#123456', direction: 'leftRight' as const } },
      player: { ...navy.player, size: 1.2 },
    }
    expect(designFromData(own)).toEqual(own)
    const styled = applyDesign(fieldVariantDrill('standard'), own)
    expect(styled.pitch.gradient?.from).toBe('#123456')
    expect(styled.scenes[0].items.filter((i) => i.type === 'player').every((p) => p.size === 1.2)).toBe(true)
  })

  it('can show players without numbers and edit their name tags', () => {
    const drill = fieldVariantDrill('standard')
    const plain = applyDesign(drill, { ...navy, player: { ...navy.player, numbers: 'none' } })
    expect(plain.scenes[0].items.filter((i) => i.type === 'player').every((p) => p.label === '')).toBe(true)
    // Older designs without the setting keep the numbers.
    const { numbers: _n, ...oldPlayer } = navy.player
    expect(designFromData({ ...navy, player: oldPlayer })?.player.numbers).toBe('keep')

    const list = playerNameList(drill)
    expect(list.length).toBe(drill.scenes[0].items.filter((i) => i.type === 'player').length)
    const [a, b] = list
    const named = setPlayerNames(drill, { [a.id]: '  Max Müller ', [b.id]: '' })
    const after = playerNameList(named)
    expect(after.find((p) => p.id === a.id)?.name).toBe('Max Müller')
    expect(after.find((p) => p.id === b.id)?.name).toBe('')
    expect(setPlayerNames(drill, {})).toBe(drill)
    expect(parseDrill(serializeDrill(named))).toEqual(named)
  })

  it('rejects broken designs', () => {
    expect(designFromData({ ...navy, teams: ['#fff'] })).toBeNull()
    expect(designFromData({ ...navy, pitch: { color: 'rainbow' } })).toBeNull()
    expect(designFromData(null)).toBeNull()
  })
})

function person(id: string, color: string, label: string, extra: Partial<Item> = {}): Item {
  return { id, type: 'player', x: 10, y: 10, rotation: 0, size: 1.5, shape: 'shirt', color, label, name: '', highlight: false, ...extra }
}

function kitDrill(items: Item[]): Drill {
  const drill = emptyDrill()
  drill.scenes[0].items = items
  return drill
}

describe('kits and goalkeepers', () => {
  it('finds goalkeepers by label, pose or yellow, but not five yellow neutrals', () => {
    const drill = kitDrill([
      person('a', '#dc2626', '7'),
      person('tm', '#16a34a', 'TM'),
      person('y', '#facc15', '1'),
      person('n', '#facc15', 'N'),
      { ...person('f', '#2563eb', ''), type: 'figure', pose: 'keeper' },
      { ...person('d', '#2563eb', ''), type: 'figure', pose: 'keeperDive' },
      { ...person('h', '#2563eb', ''), type: 'figure', pose: 'header' },
    ])
    expect([...goalkeeperIds(drill)].sort()).toEqual(['d', 'f', 'tm', 'y'])
    const bibs = kitDrill(['1', '2', '3'].map((n) => person(`y${n}`, '#facc15', n)))
    expect(goalkeeperIds(bibs).size).toBe(0)
  })

  it('dresses teams, figures and goalkeepers in the design kits', () => {
    const design = {
      ...navy,
      kits: { a: { shorts: '#ffffff', socks: null }, b: { shorts: null, socks: '#111827' }, keeper: { shirt: '#16a34a', shorts: '#111827', socks: '#16a34a' } },
    }
    const drill = kitDrill([
      person('a1', '#dc2626', '7', { kit: { socks: '#dc2626' } }),
      person('a2', '#dc2626', '8'),
      { ...person('fig', '#dc2626', ''), type: 'figure', pose: 'run' },
      person('b1', '#2563eb', '9'),
      person('tm', '#facc15', 'TM'),
    ])
    const items = applyDesign(drill, design).scenes[0].items
    const byId = (id: string) => items.find((i) => i.id === id)!
    expect(byId('a1')).toMatchObject({ color: navy.teams[0], kit: { shorts: '#ffffff', socks: '#dc2626' } })
    expect(byId('fig')).toMatchObject({ color: navy.teams[0], kit: { shorts: '#ffffff' } })
    expect(byId('b1')).toMatchObject({ color: navy.teams[1], kit: { socks: '#111827' } })
    expect(byId('tm')).toMatchObject({ color: '#16a34a', kit: { shorts: '#111827', socks: '#16a34a' } })
    // The goalkeeper does not count for the team colors.
    expect(playerColorOrder(drill)).toEqual(['#dc2626', '#2563eb'])
  })

  it('reads older designs without kits and takes kits from a drill', () => {
    const { kits: _kits, ...old } = navy
    expect(designFromData(old)?.kits).toEqual(defaultKits())
    expect(designFromData({ ...navy, kits: { ...navy.kits, keeper: { shirt: 'gelb' } } })).toBeNull()
    const drill = kitDrill([person('a1', '#dc2626', '7', { kit: { shorts: '#ffffff' } }), person('tm', '#16a34a', 'TM', { kit: { socks: '#111827' } })])
    const design = designFromDrill(drill, navy, 'Trikots', 'design-kits', 1)
    expect(design.kits.a).toEqual({ shorts: '#ffffff', socks: null })
    expect(design.kits.keeper).toEqual({ shirt: '#16a34a', shorts: null, socks: '#111827' })
    expect(designFromData(design)).toEqual(design)
  })
})
