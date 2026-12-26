import { describe, expect, it } from 'vitest'
import {
  DrillFileError,
  emptyDrill,
  FILE_FORMAT,
  FILE_VERSION,
  fileNameFromTitle,
  parseDrill,
  serializeDrill,
} from './serialize'
import type { Drill } from './types'

const drill: Drill = {
  title: 'Torabschluss',
  description: 'Flanke und Abschluss',
  category: 'shooting',
  area: 'tactic',
  info: { players: 12, durationMin: 15, fieldSize: '30 × 20 m', ageGroup: 'U13' },
  fieldType: 'half',
  pitch: { color: 'white', grid: 'positional', orientation: 'portrait' },
  scenes: [
    {
      durationMs: 2000,
      items: [
        { id: 'p1', type: 'player', x: 30, y: 20, rotation: 90, size: 1.5, shape: 'triangle', color: '#dc2626', label: '9', name: 'Müller', highlight: true },
        { id: 'b1', type: 'ball', x: 31, y: 20, rotation: 0, size: 1, shape: 'circle', color: '#ffffff', label: '', name: '', highlight: false },
      ],
      lines: [
        {
          id: 'l1',
          type: 'pass',
          points: [
            { x: 30, y: 20 },
            { x: 18, y: 22 },
            { x: 10, y: 34 },
          ],
          smooth: true,
          color: '#ffffff',
          pattern: 'dotted',
          weight: 'thick',
          step: 1,
        },
        {
          id: 'l2',
          type: 'run',
          points: [
            { x: 1, y: 1 },
            { x: 2, y: 2 },
          ],
          smooth: false,
          color: '#facc15',
          pattern: 'dashed',
          weight: 'medium',
          step: null,
        },
      ],
      zones: [
        {
          id: 'z1',
          shape: 'rect',
          x: 20,
          y: 30,
          width: 25,
          height: 18,
          rotation: 15,
          color: '#facc15',
          fillColor: '#2563eb',
          fillOpacity: 0.4,
          dashed: true,
          label: 'Zone A',
          goals: 4,
          corners: [
            { x: -10, y: -9 },
            { x: 10, y: -9 },
            { x: 14, y: 9 },
            { x: -14, y: 9 },
          ],
        },
      ],
    },
  ],
}

/** Serializes, applies a change to the raw JSON object and serializes again. */
function tamper(change: (data: Record<string, any>) => void): string {
  const data = JSON.parse(serializeDrill(drill))
  change(data)
  return JSON.stringify(data)
}

function expectError(text: string, message: RegExp) {
  expect(() => parseDrill(text)).toThrow(DrillFileError)
  expect(() => parseDrill(text)).toThrow(message)
}

describe('serializeDrill / parseDrill', () => {
  it('round-trips a drill', () => {
    expect(parseDrill(serializeDrill(drill))).toEqual(drill)
  })

  it('round-trips an empty drill', () => {
    expect(parseDrill(serializeDrill(emptyDrill()))).toEqual(emptyDrill())
    expect(emptyDrill().pitch).toMatchObject({ color: 'darkGreenPlain', lineWidth: 'thin', roundedCorners: true })
  })

  it('writes format and version into the file', () => {
    const data = JSON.parse(serializeDrill(drill))
    expect(data.format).toBe(FILE_FORMAT)
    expect(data.version).toBe(FILE_VERSION)
  })

  it('reads older files without a category', () => {
    const text = tamper((d) => {
      delete d.category
    })
    expect(parseDrill(text).category).toBeNull()
  })

  it('converts lines from version 1 files (start, end, control point)', () => {
    const text = tamper((d) => {
      d.version = 1
      d.scenes[0].lines[0].points = [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]
      d.scenes[0].lines[0].control = { x: 5, y: 8 }
      delete d.scenes[0].lines[0].smooth
      d.scenes[0].lines[1].control = null
      delete d.scenes[0].lines[1].smooth
    })
    const [curved, straight] = parseDrill(text).scenes[0].lines
    expect(curved.points).toEqual([
      { x: 0, y: 0 },
      { x: 5, y: 4 },
      { x: 10, y: 0 },
    ])
    expect(curved.smooth).toBe(true)
    expect(curved).not.toHaveProperty('control')
    expect(straight.points).toHaveLength(2)
  })

  it('reads version 3 files without name tag, highlight and zone fill', () => {
    const text = tamper((d) => {
      d.version = 3
      delete d.scenes[0].items[0].name
      delete d.scenes[0].items[0].highlight
      delete d.scenes[0].zones[0].fillColor
      delete d.scenes[0].zones[0].fillOpacity
    })
    const scene = parseDrill(text).scenes[0]
    expect([scene.items[0].name, scene.items[0].highlight]).toEqual(['', false])
    expect(scene.zones[0].fillColor).toBe(scene.zones[0].color)
    expect(scene.zones[0].fillOpacity).toBe(0.22)
  })

  it('round-trips text boxes with multi-line text', () => {
    const textbox = {
      id: 't1',
      type: 'textbox' as const,
      x: 50,
      y: 10,
      rotation: 0,
      size: 1,
      shape: 'circle' as const,
      color: '#fde047',
      label: 'Erst passen,\ndann laufen!',
      name: '',
      highlight: false,
    }
    const withBox = { ...drill, scenes: [{ ...drill.scenes[0], items: [...drill.scenes[0].items, textbox] }] }
    expect(parseDrill(serializeDrill(withBox)).scenes[0].items[2]).toEqual(textbox)
  })

  it('reads version 6 lines without pattern and weight using the usual style', () => {
    const text = tamper((d) => {
      d.version = 6
      for (const line of d.scenes[0].lines) {
        delete line.pattern
        delete line.weight
      }
    })
    const [pass, run] = parseDrill(text).scenes[0].lines
    expect([pass.pattern, pass.weight]).toEqual(['solid', 'medium'])
    expect(run.pattern).toBe('dashed')
  })

  it('reads version 10 files without area as training drills', () => {
    const text = tamper((d) => {
      d.version = 10
      delete d.area
    })
    expect(parseDrill(text).area).toBe('drill')
  })

  it('reads version 8 files without drill info', () => {
    const text = tamper((d) => {
      d.version = 8
      delete d.info
    })
    expect(parseDrill(text).info).toEqual({ players: null, durationMin: null, fieldSize: '', ageGroup: null })
  })

  it('reads version 7 lines without step numbers', () => {
    const text = tamper((d) => {
      d.version = 7
      for (const line of d.scenes[0].lines) delete line.step
    })
    expect(parseDrill(text).scenes[0].lines.map((l) => l.step)).toEqual([null, null])
  })

  it('round-trips freehand strokes with many points', () => {
    const points = Array.from({ length: 30 }, (_, i) => ({ x: i, y: Math.sin(i) * 3 + 20 }))
    const text = tamper((d) => {
      d.scenes[0].lines[0].type = 'freeArrow'
      d.scenes[0].lines[0].points = points
    })
    expect(parseDrill(text).scenes[0].lines[0]).toMatchObject({ type: 'freeArrow', points })
  })

  it('round-trips shirt players and coaches', () => {
    const text = tamper((d) => {
      d.scenes[0].items[0].shape = 'shirt'
      d.scenes[0].items[1].type = 'coach'
      d.scenes[0].items[1].label = 'CO'
    })
    const items = parseDrill(text).scenes[0].items
    expect(items[0].shape).toBe('shirt')
    expect(items[1]).toMatchObject({ type: 'coach', label: 'CO' })
  })

  it('round-trips pitch line settings, grass designs, ball designs and the coordination grid', () => {
    const text = tamper((d) => {
      d.pitch.color = 'grassCheck'
      d.pitch.lineWidth = 'thin'
      d.pitch.lineColor = '#fde047'
      d.pitch.roundedCorners = true
      d.pitch.mowing = 'alongNarrow'
      d.pitch.lighting = 'strong'
      d.scenes[0].lines[0].weight = 'extraThick'
      d.scenes[0].items[1].color = 'training'
      d.scenes[0].items[0].type = 'agility'
      d.scenes[0].items[0].label = '4'
    })
    const drill = parseDrill(text)
    expect(drill.pitch).toMatchObject({
      color: 'grassCheck',
      lineWidth: 'thin',
      lineColor: '#fde047',
      roundedCorners: true,
      mowing: 'alongNarrow',
      lighting: 'strong',
    })
    expect(drill.scenes[0].lines[0].weight).toBe('extraThick')
    expect(() => parseDrill(tamper((d) => (d.pitch.mowing = 'diagonal')))).toThrow()
    expect(drill.scenes[0].items[1].color).toBe('training')
    expect(drill.scenes[0].items[0]).toMatchObject({ type: 'agility', label: '4' })
    expect(() => parseDrill(tamper((d) => (d.pitch.lineWidth = 'huge')))).toThrow()
  })

  it('keeps special mowing patterns and falls back to the usual one for unknown patterns', () => {
    const withPattern = (mowPattern: unknown) =>
      parseDrill(
        tamper((d) => {
          d.pitch.mowing = 'check'
          d.pitch.mowPattern = mowPattern
        }),
      ).pitch
    expect(withPattern('checkCircle')).toMatchObject({ mowing: 'check', mowPattern: 'checkCircle' })
    // A pattern of a later version: the drill still opens, with the closest usual pattern
    for (const unknown of ['spiral', 7, null]) {
      const pitch = withPattern(unknown)
      expect(pitch.mowing).toBe('check')
      expect('mowPattern' in pitch).toBe(false)
    }
    // Older files have none
    const old = parseDrill(tamper((d) => (d.version = 84)))
    expect('mowPattern' in old.pitch).toBe(false)
  })

  it('keeps an own turf and falls back to the usual design when it is broken', () => {
    const turf = { pattern: 'painted', light: '#4f8f3a', dark: '#2f6a2b', band: 6, angle: 45, soft: 0.4, contrast: 1, blades: 0.5, patches: 0.5, wear: 0, paint: { columns: 3, rows: 2, cells: '010101' } }
    const load = (value: unknown) =>
      parseDrill(
        tamper((d) => {
          d.pitch.color = 'grassPro'
          d.pitch.mowing = 'check'
          d.pitch.turf = value
        }),
      ).pitch
    expect(load(turf)).toMatchObject({ color: 'grassPro', mowing: 'check', turf })
    const broken = load({ ...turf, paint: { columns: 3, rows: 2, cells: '01' } })
    expect(broken).toMatchObject({ color: 'grassPro', mowing: 'check' })
    expect('turf' in broken).toBe(false)
  })

  it('leaves line settings out of older files', () => {
    const pitch = parseDrill(tamper(() => undefined)).pitch
    expect(pitch.lineWidth).toBeUndefined()
    expect(pitch.roundedCorners).toBeUndefined()
  })

  it('round-trips light source, light kind, own gradient and new pitch colors', () => {
    const text = tamper((d) => {
      d.pitch.color = 'black'
      d.pitch.lighting = 'medium'
      d.pitch.lightSource = 'topLeft'
      d.pitch.lightKind = 'vignette'
      d.pitch.gradient = { from: '#2f7d32', to: '#111214', direction: 'diagonal' }
    })
    expect(parseDrill(text).pitch).toMatchObject({
      color: 'black',
      lighting: 'medium',
      lightSource: 'topLeft',
      lightKind: 'vignette',
      gradient: { from: '#2f7d32', to: '#111214', direction: 'diagonal' },
    })
    expect(() => parseDrill(tamper((d) => (d.pitch.lightSource = 'moon')))).toThrow()
    expect(() => parseDrill(tamper((d) => (d.pitch.gradient = { from: 'green', to: '#000000', direction: 'radial' })))).toThrow()
    // Default values are not kept.
    const plain = parseDrill(tamper((d) => ((d.pitch.lightSource = 'center'), (d.pitch.lightKind = 'spot')))).pitch
    expect(plain.lightSource).toBeUndefined()
    expect(plain.lightKind).toBeUndefined()
  })

  it('round-trips own grid labels', () => {
    const own = { kind: 'letters', position: 'center', size: 'large' }
    expect(parseDrill(tamper((d) => (d.pitch.gridLabelStyle = own))).pitch.gridLabelStyle).toEqual(own)
    expect(() => parseDrill(tamper((d) => (d.pitch.gridLabelStyle = { ...own, kind: 'roman' })))).toThrow()
  })

  it('round-trips players without arrow and perspective dummies', () => {
    const text = tamper((d) => {
      d.scenes[0].items[0].facing = false
      d.scenes[0].items[1].type = 'poleDummy'
    })
    const items = parseDrill(text).scenes[0].items
    expect(items[0].facing).toBe(false)
    expect(items[1].type).toBe('poleDummy')
    expect(parseDrill(tamper(() => undefined)).scenes[0].items[0].facing).toBeUndefined()
  })

  it('round-trips pictures and the background picture', () => {
    const text = tamper((d) => {
      d.images = { 'img-1': 'data:image/jpeg;base64,AAAA' }
      d.scenes[0].items[0].type = 'image'
      d.scenes[0].items[0].label = 'img-1'
      d.pitch.background = 'img-1'
      d.pitch.backgroundOpacity = 0.7
    })
    const drill = parseDrill(text)
    expect(drill.images).toEqual({ 'img-1': 'data:image/jpeg;base64,AAAA' })
    expect(drill.pitch).toMatchObject({ background: 'img-1', backgroundOpacity: 0.7 })
    expect(drill.scenes[0].items[0]).toMatchObject({ type: 'image', label: 'img-1' })
    // Only picture data is accepted, nothing else (e.g. scripts or web addresses)
    expect(() => parseDrill(tamper((d) => (d.images = { x: 'https://example.com/a.png' })))).toThrow()
  })

  it('round-trips plain lines without arrowhead', () => {
    const text = tamper((d) => {
      d.scenes[0].lines[0].type = 'line'
      d.scenes[0].lines[0].pattern = 'dashdot'
    })
    expect(parseDrill(text).scenes[0].lines[0]).toMatchObject({ type: 'line', pattern: 'dashdot' })
  })

  it('round-trips shorts and socks colors, reads old files without them and rejects broken ones', () => {
    const text = tamper((d) => (d.scenes[0].items[0].kit = { shorts: '#ffffff', socks: '' }))
    expect(parseDrill(text).scenes[0].items[0].kit).toEqual({ shorts: '#ffffff' })
    expect(parseDrill(tamper(() => {})).scenes[0].items[0].kit).toBeUndefined()
    expect(parseDrill(tamper((d) => (d.scenes[0].items[0].kit = {}))).scenes[0].items[0].kit).toBeUndefined()
    expect(() => parseDrill(tamper((d) => (d.scenes[0].items[0].kit = { socks: 5 })))).toThrow()
    expect(() => parseDrill(tamper((d) => (d.scenes[0].items[0].kit = 'rot')))).toThrow()
  })

  it('round-trips border colors, reads old files without them and rejects broken ones', () => {
    expect(parseDrill(tamper((d) => (d.scenes[0].items[0].rim = '#dc2626'))).scenes[0].items[0].rim).toBe('#dc2626')
    expect('rim' in parseDrill(tamper(() => {})).scenes[0].items[0]).toBe(false)
    expect(() => parseDrill(tamper((d) => (d.scenes[0].items[0].rim = 5)))).toThrow()
    expect(parseDrill(tamper((d) => (d.scenes[0].items[0].glowColor = '#ffffff'))).scenes[0].items[0].glowColor).toBe('#ffffff')
    expect(() => parseDrill(tamper((d) => (d.scenes[0].items[0].glowColor = true)))).toThrow()
    // Highlight look (version 79): odd values are cleaned, usual ones dropped.
    const look = parseDrill(tamper((d) => Object.assign(d.scenes[0].items[0], { glowStyle: 'double', glowSize: 9, glowShade: 0.4 }))).scenes[0].items[0]
    expect([look.glowStyle, look.glowSize, look.glowShade]).toEqual(['double', 3, 0.4])
    const plain = parseDrill(tamper((d) => Object.assign(d.scenes[0].items[0], { glowStyle: 'ring', glowSize: 1, glowShade: 0 }))).scenes[0].items[0]
    expect(['glowStyle' in plain, 'glowSize' in plain, 'glowShade' in plain]).toEqual([false, false, false])
    expect(parseDrill(tamper((d) => Object.assign(d.scenes[0].items[0], { glowStyle: 'zig' }))).scenes[0].items[0].glowStyle).toBeUndefined()
  })

  it('round-trips the text look and keeps big texts big', () => {
    const drill = parseDrill(
      tamper((d) => {
        Object.assign(d.scenes[0].items[0], { type: 'text', size: 20, textGlow: 0.5, textOutline: '#000000', textThin: true })
      }),
    )
    expect(drill.scenes[0].items[0]).toMatchObject({ size: 20, textGlow: 0.5, textOutline: '#000000', textThin: true })
    const player = parseDrill(tamper((d) => (d.scenes[0].items[0].size = 20))).scenes[0].items[0]
    if (player.type !== 'text') expect(player.size).toBe(2.5)
  })

  it('round-trips font, capitals, spacing, text on the grass and the title card (version 49)', () => {
    const drill = parseDrill(
      tamper((d) => {
        Object.assign(d.scenes[0].items[0], { type: 'text', textFamily: 'heavy', textItalic: true, textCaps: true, textSpacing: 0.3, textFlat: true })
        d.titleCard = { kicker: 'Einheit 3', accent: '#38bdf8' }
      }),
    )
    expect(drill.scenes[0].items[0]).toMatchObject({ textFamily: 'heavy', textItalic: true, textCaps: true, textSpacing: 0.3, textFlat: true })
    expect(drill.titleCard).toEqual({ kicker: 'Einheit 3', accent: '#38bdf8' })
    const odd = parseDrill(
      tamper((d) => {
        Object.assign(d.scenes[0].items[0], { textFamily: 'comic', textSpacing: 9, textFlat: 'yes' })
        d.titleCard = { kicker: 3, accent: 'red' }
      }),
    )
    expect(['textFamily' in odd.scenes[0].items[0], odd.scenes[0].items[0].textSpacing, 'textFlat' in odd.scenes[0].items[0], odd.titleCard]).toEqual([false, 1, false, undefined])
  })

  it('round-trips text alignment, line height and band (version 58) and drops odd values', () => {
    const drill = parseDrill(
      tamper((d) => {
        Object.assign(d.scenes[0].items[0], { type: 'text', textAlign: 'right', textLineHeight: 1.5, textBand: '#000000', textBandAlpha: 0.4, textTilt: 60, mono: true })
      }),
    )
    expect(drill.scenes[0].items[0]).toMatchObject({ textAlign: 'right', textLineHeight: 1.5, textBand: '#000000', textBandAlpha: 0.4, tilt: 60, mono: true })
    const odd = parseDrill(
      tamper((d) => {
        Object.assign(d.scenes[0].items[0], { textAlign: 'center', textLineHeight: 9, textBand: '', textBandAlpha: 5, textTilt: 2, mono: 'ja' })
      }),
    )
    const item = odd.scenes[0].items[0]
    expect(['textAlign' in item, item.textLineHeight, 'textBand' in item, item.textBandAlpha, 'tilt' in item, 'mono' in item]).toEqual([false, 2, false, 1, false, false])
  })

  it('round-trips pictures on the grass (version 51), bigger up to the pitch width', () => {
    const pic = parseDrill(tamper((d) => Object.assign(d.scenes[0].items[0], { type: 'image', label: 'img1', size: 4.5, flat: true }))).scenes[0].items[0]
    expect(pic).toMatchObject({ size: 4.5, flat: true })
    const crest = parseDrill(tamper((d) => Object.assign(d.scenes[0].items[0], { type: 'crest', label: '', size: 30, flat: true }))).scenes[0].items[0]
    expect(crest).toMatchObject({ size: 12, flat: true })
    // Cones cannot lie on the grass; player discs can since version 63.
    const cone = parseDrill(tamper((d) => Object.assign(d.scenes[0].items[0], { type: 'cone', flat: true }))).scenes[0].items[0]
    expect('flat' in cone).toBe(false)
    const player = parseDrill(tamper((d) => Object.assign(d.scenes[0].items[0], { type: 'player', flat: true }))).scenes[0].items[0]
    expect(player).toMatchObject({ type: 'player', flat: true })
  })

  it('round-trips arc lines (version 50) and drops the flag without exactly three points', () => {
    const arc = parseDrill(
      tamper((d) => {
        d.scenes[0].lines = [{ id: 'l1', type: 'run', points: [{ x: 0, y: 0 }, { x: 5, y: 4 }, { x: 10, y: 0 }], smooth: true, color: '#ffffff', pattern: 'dashed', weight: 'thin', step: null, arc: true }]
      }),
    )
    expect(arc.scenes[0].lines[0].arc).toBe(true)
    const two = parseDrill(
      tamper((d) => {
        d.scenes[0].lines = [{ id: 'l1', type: 'run', points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], smooth: true, color: '#ffffff', pattern: 'dashed', weight: 'thin', step: null, arc: true }]
      }),
    )
    expect('arc' in two.scenes[0].lines[0]).toBe(false)
  })

  it('round-trips guide lines, reads old files without them and rejects broken ones', () => {
    const guides = [{ id: 'g1', axis: 'x', at: 16.5 }, { id: 'g2', axis: 'y', at: 34 }]
    expect(parseDrill(tamper((d) => (d.guides = guides))).guides).toEqual(guides)
    expect('guides' in parseDrill(tamper(() => {}))).toBe(false)
    expect(() => parseDrill(tamper((d) => (d.guides = [{ id: 'g', axis: 'z', at: 1 }])))).toThrow()
    expect(() => parseDrill(tamper((d) => (d.guides = 'oben')))).toThrow()
  })

  it('round-trips scene captions, reads old files without them and rejects broken ones', () => {
    const text = tamper((d) => (d.scenes[0].caption = '  1. Pass   in die Tiefe '))
    expect(parseDrill(text).scenes[0].caption).toBe('1. Pass in die Tiefe')
    expect(parseDrill(tamper(() => {})).scenes[0].caption).toBeUndefined()
    expect(parseDrill(tamper((d) => (d.scenes[0].caption = '   '))).scenes[0].caption).toBeUndefined()
    expect(() => parseDrill(tamper((d) => (d.scenes[0].caption = 7)))).toThrow()
  })

  it('round-trips line ends and rejects unknown ones', () => {
    const text = tamper((d) => {
      d.scenes[0].lines[0].head = 'open'
      d.scenes[0].lines[0].tail = 'dot'
    })
    expect(parseDrill(text).scenes[0].lines[0]).toMatchObject({ head: 'open', tail: 'dot' })
    const plain = parseDrill(tamper(() => {})).scenes[0].lines[0]
    expect(plain.head).toBeUndefined()
    expect(plain.tail).toBeUndefined()
    expect(() => parseDrill(tamper((d) => (d.scenes[0].lines[0].head = 'star')))).toThrow()
  })

  it('round-trips the own opacity of items and lines, kept between 0.05 and 1', () => {
    const text = tamper((d) => {
      d.scenes[0].items[0].alpha = 0.5
      d.scenes[0].lines[0].alpha = 0
    })
    const scene = parseDrill(text).scenes[0]
    expect(scene.items[0].alpha).toBe(0.5)
    expect(scene.lines[0].alpha).toBe(0.05)
    expect(() => parseDrill(tamper((d) => (d.scenes[0].items[0].alpha = 'half')))).toThrow()
  })

  it('round-trips the look of text boxes and rejects broken ones', () => {
    const box = { shape: 'cloud', tail: 'sw', tailKind: 'thought', bold: true }
    expect(parseDrill(tamper((d) => (d.scenes[0].items[0].box = box))).scenes[0].items[0].box).toEqual(box)
    expect(() => parseDrill(tamper((d) => (d.scenes[0].items[0].box = { shape: 'star' })))).toThrow()
    expect('box' in parseDrill(tamper((d) => (d.scenes[0].items[0].box = {}))).scenes[0].items[0]).toBe(false)
  })

  it('round-trips the own opacity of zones', () => {
    expect(parseDrill(tamper((d) => (d.scenes[0].zones[0].alpha = 0.4))).scenes[0].zones[0].alpha).toBe(0.4)
    expect('alpha' in parseDrill(serializeDrill(drill)).scenes[0].zones[0]).toBe(false)
  })

  it('round-trips fixed items, lines and zones', () => {
    const text = tamper((d) => {
      d.scenes[0].items[0].locked = true
      d.scenes[0].lines[0].locked = true
      d.scenes[0].zones[0].locked = true
    })
    const scene = parseDrill(text).scenes[0]
    expect([scene.items[0].locked, scene.lines[0].locked, scene.zones[0].locked]).toEqual([true, true, true])
    // Lenient: "true" as text counts, anything else means not fixed (instead of a broken file).
    expect(parseDrill(tamper((d) => (d.scenes[0].items[0].locked = 'true'))).scenes[0].items[0].locked).toBe(true)
    expect('locked' in parseDrill(tamper((d) => (d.scenes[0].items[0].locked = 'yes'))).scenes[0].items[0]).toBe(false)
  })

  it('round-trips zone outline pattern, thickness and rounded corners', () => {
    const text = tamper((d) => {
      Object.assign(d.scenes[0].zones[0], { pattern: 'dotted', weight: 'thick', rounded: true })
    })
    expect(parseDrill(text).scenes[0].zones[0]).toMatchObject({ pattern: 'dotted', weight: 'thick', rounded: true })
    const broken = tamper((d) => {
      d.scenes[0].zones[0].pattern = 'wavy'
    })
    expect(() => parseDrill(broken)).toThrow()
  })

  it('reads outlines with any number of corners', () => {
    const text = tamper((d) => {
      d.scenes[0].zones[0].corners.push({ x: 0, y: 12 })
    })
    expect(parseDrill(text).scenes[0].zones[0].corners).toHaveLength(5)
  })

  it('reads version 5 zones without free corners', () => {
    const text = tamper((d) => {
      d.version = 5
      delete d.scenes[0].zones[0].corners
    })
    expect(parseDrill(text).scenes[0].zones[0].corners).toBeNull()
  })

  it('reads version 4 zones without goals', () => {
    const text = tamper((d) => {
      d.version = 4
      delete d.scenes[0].zones[0].goals
    })
    expect(parseDrill(text).scenes[0].zones[0].goals).toBe(0)
  })

  it.each([
    'minigoal', 'slalom', 'dummy', 'wall', 'ladder', 'hurdle', 'ring', 'flag', 'disc', 'rebounder',
    'targetSheet', 'hurdleRow', 'medicineBall', 'ballNet', 'bibs', 'bottle', 'bench', 'jumpBox', 'whistle', 'footprints',
    'referee', 'assistant', 'refereeFigure', 'assistantFigure',
  ] as const)(
    'round-trips the %s item',
    (type) => {
      const equipment = { ...drill.scenes[0].items[1], id: 'eq', type, rotation: 45 }
      const withItem = { ...drill, scenes: [{ ...drill.scenes[0], items: [equipment] }] }
      expect(parseDrill(serializeDrill(withItem)).scenes[0].items[0]).toEqual(equipment)
    },
  )

  it('reads older files without zones', () => {
    const text = tamper((d) => {
      d.version = 2
      delete d.scenes[0].zones
    })
    expect(parseDrill(text).scenes[0].zones).toEqual([])
  })

  it('clamps zone sizes to the allowed range', () => {
    const text = tamper((d) => {
      d.scenes[0].zones[0].width = 0
      d.scenes[0].zones[0].height = 9999
    })
    const [zone] = parseDrill(text).scenes[0].zones
    expect(zone.width).toBe(1)
    expect(zone.height).toBe(140)
  })

  it('reads older files without orientation as landscape', () => {
    const text = tamper((d) => {
      delete d.pitch.orientation
    })
    expect(parseDrill(text).pitch.orientation).toBe('landscape')
  })

  it('round-trips an own grid and rejects broken sizes', () => {
    const text = tamper((d) => {
      d.pitch.grid = 'custom'
      d.pitch.customGrid = { columns: [20, 12.5, 20], rows: [30] }
    })
    expect(parseDrill(text).pitch).toMatchObject({ grid: 'custom', customGrid: { columns: [20, 12.5, 20], rows: [30] } })
    const broken = tamper((d) => {
      d.pitch.customGrid = { columns: [-5], rows: [10] }
    })
    expect(() => parseDrill(broken)).toThrow()
  })

  it('reads older files without pitch style as green pitch without grid', () => {
    const text = tamper((d) => {
      delete d.pitch
    })
    expect(parseDrill(text).pitch).toEqual({ color: 'grass', grid: 'none', orientation: 'landscape' })
  })

  it('reads older files without player shape as circles', () => {
    const text = tamper((d) => {
      delete d.scenes[0].items[0].shape
    })
    expect(parseDrill(text).scenes[0].items[0].shape).toBe('circle')
  })

  it('reads older files without item size', () => {
    const text = tamper((d) => {
      delete d.scenes[0].items[0].size
    })
    expect(parseDrill(text).scenes[0].items[0].size).toBe(1)
  })

  it('clamps item sizes outside the allowed range', () => {
    const text = tamper((d) => {
      d.scenes[0].items[0].size = 99
    })
    expect(parseDrill(text).scenes[0].items[0].size).toBe(2.5)
  })

  it('drops unknown extra fields', () => {
    const text = tamper((d) => {
      d.scenes[0].items[0].extra = 'x'
    })
    expect(parseDrill(text).scenes[0].items[0]).not.toHaveProperty('extra')
  })
})

describe('reshaped ellipse zones', () => {
  it('keeps the free points of an ellipse', () => {
    const corners = [{ x: 0, y: -4 }, { x: 5, y: 0 }, { x: 0, y: 6 }, { x: -3, y: 0 }]
    const zone = { ...drill.scenes[0].zones[0], shape: 'ellipse' as const, corners }
    const reshaped: Drill = { ...drill, scenes: [{ ...drill.scenes[0], zones: [zone] }] }
    expect(parseDrill(serializeDrill(reshaped)).scenes[0].zones[0].corners).toEqual(corners)
  })
})

describe('parseDrill rejects invalid files', () => {
  it('rejects text that is not JSON', () => {
    expectError('hallo', /keine gültige JSON-Datei/)
  })

  it('rejects JSON from another program', () => {
    expectError('{"foo": 1}', /keine Übung aus dem Trainingsplaner/)
    expectError('[1, 2]', /keine Übung aus dem Trainingsplaner/)
  })

  it('rejects files from a newer version', () => {
    expectError(tamper((d) => (d.version = FILE_VERSION + 1)), /neueren Version/)
  })

  it.each<[string, (d: Record<string, any>) => void]>([
    ['missing title', (d) => delete d.title],
    ['unknown field type', (d) => (d.fieldType = 'beach')],
    ['no scenes', (d) => (d.scenes = [])],
    ['zero duration', (d) => (d.scenes[0].durationMs = 0)],
    ['unknown item type', (d) => (d.scenes[0].items[0].type = 'spaceship')],
    ['position not a number', (d) => (d.scenes[0].items[0].x = '30')],
    ['missing rotation', (d) => delete d.scenes[0].items[0].rotation],
    ['size not a number', (d) => (d.scenes[0].items[0].size = 'groß')],
    ['unknown player shape', (d) => (d.scenes[0].items[0].shape = 'star')],
    ['unknown pitch color', (d) => (d.pitch.color = 'pink')],
    ['unknown zone shape', (d) => (d.scenes[0].zones[0].shape = 'hexagon')],
    ['name not text', (d) => (d.scenes[0].items[0].name = 7)],
    ['highlight not yes/no', (d) => (d.scenes[0].items[0].highlight = 'ja')],
    ['fill opacity not a number', (d) => (d.scenes[0].zones[0].fillOpacity = 'halb')],
    ['unsupported number of goals', (d) => (d.scenes[0].zones[0].goals = 5)],
    ['outline with only two corners', (d) => d.scenes[0].zones[0].corners.splice(2)],
    ['unknown line pattern', (d) => (d.scenes[0].lines[0].pattern = 'zigzag')],
    ['unknown line weight', (d) => (d.scenes[0].lines[0].weight = 'huge')],
    ['step not a number', (d) => (d.scenes[0].lines[0].step = 'eins')],
    ['unknown age group', (d) => (d.info.ageGroup = 'U99')],
    ['unknown area', (d) => (d.area = 'match')],
    ['negative player count', (d) => (d.info.players = -3)],
    ['broken corner', (d) => (d.scenes[0].zones[0].corners[0] = { x: 'links' })],
    ['zone without size', (d) => delete d.scenes[0].zones[0].width],
    ['zone id used twice', (d) => (d.scenes[0].zones[0].id = 'p1')],
    ['unknown grid', (d) => (d.pitch.grid = 'hexagons')],
    ['unknown orientation', (d) => (d.pitch.orientation = 'diagonal')],
    ['unknown line type', (d) => (d.scenes[0].lines[0].type = 'header')],
    ['line with one point', (d) => (d.scenes[0].lines[0].points = [{ x: 0, y: 0 }])],
    ['broken waypoint', (d) => (d.scenes[0].lines[0].points[1] = { x: 1 })],
    ['missing smooth flag', (d) => delete d.scenes[0].lines[0].smooth],
    [
      'old format with three points',
      (d) => {
        d.scenes[0].lines[0].control = null
        delete d.scenes[0].lines[0].smooth
      },
    ],
    [
      'old format with broken control point',
      (d) => {
        d.scenes[0].lines[1].control = { x: 1 }
        delete d.scenes[0].lines[1].smooth
      },
    ],
    ['duplicate ids', (d) => (d.scenes[0].items[1].id = 'p1')],
    ['unknown category', (d) => (d.category = 'fitness')],
  ])('rejects %s', (_name, change) => {
    expectError(tamper(change), /beschädigt oder unvollständig/)
  })
})

describe('fileNameFromTitle', () => {
  it('keeps normal titles including umlauts', () => {
    expect(fileNameFromTitle('Rondo 4 gegen 2 – Übung')).toBe('Rondo 4 gegen 2 – Übung')
  })

  it('removes characters that are not allowed in file names', () => {
    expect(fileNameFromTitle('A/B: "Test"?')).toBe('AB Test')
  })

  it('falls back to a default name', () => {
    expect(fileNameFromTitle('  ')).toBe('uebung')
    expect(fileNameFromTitle('???')).toBe('uebung')
  })
})

describe('version 69: pressing marks', () => {
  it('keeps the marks and leaves them out when nothing is on', () => {
    const marked: Drill = { ...drill, pitch: { ...drill.pitch, marks: { dir: 'left', pressLines: true, pressZones: true, funnel: 'wide' } } }
    expect(parseDrill(serializeDrill(marked)).pitch.marks).toEqual({ dir: 'left', pressLines: true, pressZones: true, funnel: 'wide' })
    const raw = JSON.parse(serializeDrill({ ...drill, pitch: { ...drill.pitch, marks: { dir: 'left' } } }))
    raw.pitch.marks = { dir: 'left', funnel: 'sideways', pressLines: 'yes' }
    expect(parseDrill(JSON.stringify(raw)).pitch.marks).toBeUndefined()
    expect(parseDrill(serializeDrill(drill)).pitch.marks).toBeUndefined()
  })
})

describe('version 70: adjustable funnel', () => {
  it('keeps funnel sizes, drops the usual ones and keeps odd ones in range', () => {
    const marks = { funnel: 'center' as const, funnelDepth: 52.5, funnelEnd: 0, funnelWidth: 7.32 }
    expect(parseDrill(serializeDrill({ ...drill, pitch: { ...drill.pitch, marks } })).pitch.marks).toEqual(marks)
    const raw = JSON.parse(serializeDrill({ ...drill, pitch: { ...drill.pitch, marks } }))
    raw.pitch.marks = { funnel: 'wide', funnelDepth: 500, funnelEnd: 16.5, funnelWidth: 'x' }
    expect(parseDrill(JSON.stringify(raw)).pitch.marks).toEqual({ funnel: 'wide', funnelDepth: 105 })
    raw.pitch.marks = { pressLines: true, funnelDepth: 20 }
    expect(parseDrill(JSON.stringify(raw)).pitch.marks).toEqual({ pressLines: true })
  })
})

describe('version 71: funnel color and opacity', () => {
  it('keeps color and opacity, leaves out the usual ones and ignores wrong values', () => {
    const marks = { funnel: 'center' as const, funnelColor: '#2f80ed', funnelAlpha: 0.25 }
    expect(parseDrill(serializeDrill({ ...drill, pitch: { ...drill.pitch, marks } })).pitch.marks).toEqual(marks)
    const raw = JSON.parse(serializeDrill({ ...drill, pitch: { ...drill.pitch, marks } }))
    raw.pitch.marks = { funnel: 'wide', funnelColor: 'blue', funnelAlpha: 0.5 }
    expect(parseDrill(JSON.stringify(raw)).pitch.marks).toEqual({ funnel: 'wide' })
    raw.pitch.marks = { funnel: 'wide', funnelAlpha: 7 }
    expect(parseDrill(JSON.stringify(raw)).pitch.marks).toEqual({ funnel: 'wide', funnelAlpha: 1 })
  })
})

describe('version 72: rooms', () => {
  it('keeps half-spaces, ball side, functional zones and opacity and ignores wrong values', () => {
    const marks = { halfSpaces: true, ballSide: 'bottom' as const, functional: ['zone14' as const, 'rest' as const], alpha: 0.75 }
    expect(parseDrill(serializeDrill({ ...drill, pitch: { ...drill.pitch, marks } })).pitch.marks).toEqual(marks)
    const raw = JSON.parse(serializeDrill({ ...drill, pitch: { ...drill.pitch, marks } }))
    raw.pitch.marks = { halfSpaces: 'yes', ballSide: 'left', functional: ['rest', 'nope', 'rest'], alpha: 0.5 }
    expect(parseDrill(JSON.stringify(raw)).pitch.marks).toEqual({ functional: ['rest'] })
    raw.pitch.marks = { halfSpaces: false, ballSide: 'left', functional: [], alpha: 0.75 }
    expect(parseDrill(JSON.stringify(raw)).pitch.marks).toBeUndefined()
  })
})

describe('version 22: retreat lines, notes and crests', () => {
  it('keeps retreat lines and notes below the pitch', () => {
    const withNotes: Drill = { ...drill, pitch: { ...drill.pitch, retreatLines: true, showNotes: true, notes: 'Pressing ab der Linie' } }
    const parsed = parseDrill(serializeDrill(withNotes))
    expect(parsed.pitch.retreatLines).toBe(true)
    expect(parsed.pitch.showNotes).toBe(true)
    expect(parsed.pitch.notes).toBe('Pressing ab der Linie')
  })

  it('keeps a crest item with its picture', () => {
    const crest = { id: 'c1', type: 'crest' as const, x: 10, y: 10, rotation: 0, size: 1, shape: 'circle' as const, color: '#ffffff', label: 'img1', name: '', highlight: false }
    const withCrest: Drill = {
      ...drill,
      images: { img1: 'data:image/png;base64,AAAA' },
      scenes: [{ ...drill.scenes[0], items: [...drill.scenes[0].items, crest] }],
    }
    const parsed = parseDrill(serializeDrill(withCrest))
    expect(parsed.scenes[0].items[2]).toEqual(crest)
    expect(parsed.images).toEqual({ img1: 'data:image/png;base64,AAAA' })
  })

  it('rejects notes that are not text', () => {
    const data = JSON.parse(serializeDrill(drill))
    data.pitch.notes = 5
    expect(() => parseDrill(JSON.stringify(data))).toThrow(DrillFileError)
  })
})

describe('step number look (version 52)', () => {
  it('keeps a chosen look and drops broken or default values', () => {
    const text = tamper((d) => {
      d.scenes[0].lines[0].stepStyle = { fill: '#9ca3af', text: '#111827', shape: 'square', size: 1.5, at: 'end' }
      if (d.scenes[0].lines[1]) d.scenes[0].lines[1].stepStyle = { fill: 'red', size: 99, shape: 'star', at: 'start' }
    })
    const lines = parseDrill(text).scenes[0].lines
    expect(lines[0].stepStyle).toEqual({ fill: '#9ca3af', text: '#111827', shape: 'square', size: 1.5, at: 'end' })
    if (lines[1]) expect(lines[1].stepStyle).toEqual({ fill: '#111827', text: '#ffffff', shape: 'circle', size: 2.5, at: 'start' })
    const plain = tamper((d) => {
      d.scenes[0].lines[0].stepStyle = { fill: '#111827', text: '#ffffff', shape: 'circle', size: 1, at: 'middle' }
    })
    expect(parseDrill(plain).scenes[0].lines[0].stepStyle).toBeUndefined()
  })
})

describe('title card look and info cards (version 53)', () => {
  it('keeps place, look, scenes and info cards; old cards stay as they were', () => {
    const text = tamper((d) => {
      d.titleCard = {
        kicker: 'Einheit 3',
        accent: '#f472b6',
        x: 0.1,
        rotation: -5,
        background: '#d1d5db',
        text: '#000000',
        opacity: 0.5,
        scenes: [2],
        cards: [
          { id: 'c1', heading: 'Ziel', body: 'Tiefe\nBreite', accent: '#22c55e', x: 0.7, y: 0.1, scale: 1.4, hidden: true },
          { heading: 'ohne id' },
        ],
      }
    })
    const card = parseDrill(text).titleCard!
    expect(card).toMatchObject({ kicker: 'Einheit 3', x: 0.1, rotation: -5, background: '#d1d5db', text: '#000000', opacity: 0.5, scenes: [2] })
    expect(card.cards).toEqual([{ id: 'c1', heading: 'Ziel', body: 'Tiefe\nBreite', accent: '#22c55e', x: 0.7, y: 0.1, scale: 1.4, hidden: true }])
    const old = parseDrill(tamper((d) => (d.titleCard = { kicker: 'Alt', accent: '#38bdf8' }))).titleCard
    expect(old).toEqual({ kicker: 'Alt', accent: '#38bdf8' })
  })
})

describe('version 73: own text and place of mark labels', () => {
  it('keeps clean tweaks and drops unknown ones', () => {
    const raw = JSON.parse(serializeDrill(drill))
    raw.pitch.marks = { pressZones: true, tweaks: { zone1: { text: 'Hoch', dx: 2 }, nope: { text: 'x' } } }
    expect(parseDrill(JSON.stringify(raw)).pitch.marks).toEqual({ pressZones: true, tweaks: { zone1: { text: 'Hoch', dx: 2 } } })
  })
})

describe('version 74: moved marks and thickness', () => {
  it('keeps shifts and thickness of known marks and drops usual values', () => {
    const raw = JSON.parse(serializeDrill(drill))
    raw.pitch.marks = { pressLines: true, funnel: 'center', tweaks: { line1: { mx: 3, w: 1.5 }, line2: { w: 1 }, funnel: { my: -2, w: 0.5 } } }
    expect(parseDrill(JSON.stringify(raw)).pitch.marks?.tweaks).toEqual({ line1: { mx: 3, w: 1.5 }, funnel: { my: -2, w: 0.5 } })
  })
})
