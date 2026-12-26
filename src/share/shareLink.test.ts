import { describe, expect, it } from 'vitest'
import { FANGO_TEMPLATES, fangoTemplateDrill } from '../model/fangoTemplates'
import { sizeFormatDrill, SIZE_FORMATS } from '../model/fieldTemplates'
import { emptyDrill } from '../model/serialize'
import type { Drill } from '../model/types'
import { decodeDrillHash, encodeDrillHash, hasDrillHash, prepareForSharing, QR_MAX_LENGTH, shareUrl } from './shareLink'

function sample(): Drill {
  const drill = emptyDrill()
  drill.title = 'Rondo 4 gegen 2'
  drill.images = { pic1: 'data:image/png;base64,AAAA', crest1: 'data:image/png;base64,BBBB' }
  drill.pitch = {
    ...drill.pitch,
    background: 'pic1',
    backgroundOpacity: 0.5,
    turf: { pattern: 'none', light: '#4f8f3a', dark: '#2f6a2b', band: 6, angle: 45, soft: 0.4, contrast: 1, blades: 0.5, patches: 0.5, wear: 0, picture: { image: 'pic1', mode: 'mow', x: 50, y: 30, size: 20, strength: 1 } },
  }
  drill.scenes[0].items = [
    { id: 'p1', type: 'player', x: 10.123456, y: 20.987654, rotation: 0, size: 1.5, shape: 'circle', color: '#dc2626', label: '7', name: 'Max Muster', highlight: false },
    { id: 'img', type: 'image', x: 5, y: 5, rotation: 0, size: 1, shape: 'circle', color: '#fff', label: 'pic1', name: '', highlight: false },
    { id: 'cr', type: 'crest', x: 8, y: 8, rotation: 0, size: 1, shape: 'circle', color: '#fff', label: 'crest1', name: '', highlight: false },
  ]
  return drill
}

describe('prepareForSharing', () => {
  it('leaves out pictures, crests, the background picture and, by default, player names', () => {
    const { drill, droppedPictures } = prepareForSharing(sample())
    expect(droppedPictures).toBe(true)
    expect(drill.images).toBeUndefined()
    expect(drill.pitch.background).toBeUndefined()
    // The own turf goes along, only its picture stays behind
    expect(drill.pitch.turf?.pattern).toBe('none')
    expect('picture' in drill.pitch.turf!).toBe(false)
    expect(drill.scenes[0].items.map((i) => i.id)).toEqual(['p1', 'cr'])
    expect(drill.scenes[0].items[1].label).toBe('')
    expect(drill.scenes[0].items[0].name).toBe('')
  })

  it('keeps names on request and reports no pictures when there are none', () => {
    const plain = emptyDrill()
    plain.scenes[0].items = [sample().scenes[0].items[0]]
    const { drill, droppedPictures } = prepareForSharing(plain, { withoutNames: false })
    expect(droppedPictures).toBe(false)
    expect(drill.scenes[0].items[0].name).toBe('Max Muster')
  })
})

describe('drill link', () => {
  it('round-trips a drill through the hash, rounded to centimeters', () => {
    const { drill } = prepareForSharing(sample())
    const hash = encodeDrillHash(drill)
    expect(hash.startsWith('#uebung=1.')).toBe(true)
    expect(hasDrillHash(hash)).toBe(true)
    const back = decodeDrillHash(hash)
    expect(back.title).toBe('Rondo 4 gegen 2')
    expect(back.scenes[0].items[0]).toMatchObject({ x: 10.12, y: 20.99, label: '7' })
  })

  it('builds the link from the app address and replaces an old hash', () => {
    const url = shareUrl(emptyDrill(), 'https://example.org/app/#uebung=1.alt')
    expect(url.startsWith('https://example.org/app/#uebung=1.')).toBe(true)
    expect(url).not.toContain('alt')
  })

  it('explains broken, cut or foreign links in German', () => {
    expect(hasDrillHash('#anderes')).toBe(false)
    expect(() => decodeDrillHash('#nichts')).toThrow(/keine Übung/)
    expect(() => decodeDrillHash('#uebung=9.abc')).toThrow(/neueren Version/)
    const hash = encodeDrillHash(emptyDrill())
    expect(() => decodeDrillHash(hash.slice(0, hash.length - 10))).toThrow(/beschädigt|Link/)
  })

  it('keeps small drills short enough for a QR code', () => {
    const lengths = SIZE_FORMATS.map((format) => encodeDrillHash(prepareForSharing(sizeFormatDrill(format)).drill).length)
    expect(Math.max(...lengths)).toBeLessThan(QR_MAX_LENGTH)
  })

  it('reports the link lengths of the coach templates', () => {
    const lengths = FANGO_TEMPLATES.map((t) => encodeDrillHash(prepareForSharing(fangoTemplateDrill(t.key)).drill).length)
    const fit = lengths.filter((n) => n < QR_MAX_LENGTH).length
    console.log(`Fango: ${fit}/${lengths.length} fit a QR code; min ${Math.min(...lengths)}, max ${Math.max(...lengths)}`)
    expect(lengths.every((n) => n > 0)).toBe(true)
  })
})

describe('QR code', () => {
  it('makes a square code for a link up to the QR limit and none beyond', async () => {
    const { qrModules } = await import('./QrCode')
    const small = qrModules('https://example.org/#uebung=1.abc')
    expect(small).not.toBeNull()
    expect(small!.length).toBe(small![0].length)
    expect(qrModules('a'.repeat(QR_MAX_LENGTH))).not.toBeNull()
    expect(qrModules('a'.repeat(QR_MAX_LENGTH + 1))).toBeNull()
  })
})
