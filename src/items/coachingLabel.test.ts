import { describe, expect, it } from 'vitest'
import { canLieOnGrass, isStanding } from '../perspective/upright'
import { parseDrill, serializeDrill } from '../model/serialize'
import { templateDrill } from '../model/templates'
import { ITEM_TEMPLATES } from './palette'
import { parseTextBoxStyle, splitLabelText, textBoxStroke } from './textBoxStyle'
import { textBoxBody } from './textBoxGeometry'

describe('coaching label (AB3)', () => {
  it('splits the text into a headline in capitals and a subline', () => {
    expect(splitLabelText('Pressing auslösen\nRücken zum Tor = Signal')).toEqual({ head: 'PRESSING AUSLÖSEN', sub: 'Rücken zum Tor = Signal' })
    expect(splitLabelText('Nur Überschrift')).toEqual({ head: 'NUR ÜBERSCHRIFT', sub: '' })
    expect(splitLabelText('Kopf\nZeile 1\nZeile 2').sub).toBe('Zeile 1\nZeile 2')
  })

  it('is a valid text box shape with small corners and a faint frame', () => {
    expect(parseTextBoxStyle({ shape: 'label', tail: 'sw' })).toEqual({ shape: 'label', tail: 'sw' })
    const body = textBoxBody('label', 10, 4, 1)
    expect(body.corner).toBeGreaterThan(0)
    expect(body.corner).toBeLessThan(textBoxBody('rounded', 10, 4, 1).corner)
    // The color goes into the bar; the frame only gets thick when a thickness is chosen.
    expect(textBoxStroke({ shape: 'label', border: '#dc2626' }, 1)?.width).toBe(0.08)
    expect(textBoxStroke({ shape: 'label', border: '#dc2626', borderWeight: 'thick' }, 1)?.color).toBe('#dc2626')
  })

  it('lets text boxes lie on the grass in 3D', () => {
    expect(canLieOnGrass('textbox')).toBe(true)
    expect(isStanding({ type: 'textbox' })).toBe(true)
    expect(isStanding({ type: 'textbox', flat: true })).toBe(false)
  })

  it('keeps the label and its lying on the grass when saving and loading', () => {
    const entry = ITEM_TEMPLATES.find((p) => p.key === 'coach-label')
    expect(entry?.item.flat).toBe(true)
    const drill = templateDrill('perspective')
    drill.scenes[0].items.push({
      id: 'lbl',
      type: 'textbox',
      x: 30,
      y: 20,
      rotation: 0,
      size: 1,
      shape: 'circle',
      name: '',
      highlight: false,
      color: '#0f172a',
      label: 'Pressing\nSignal',
      box: { shape: 'label', tail: 'sw' },
      flat: true,
    })
    const loaded = parseDrill(serializeDrill(drill))
    const item = loaded.scenes[0].items.find((i) => i.id === 'lbl')
    expect(item?.box?.shape).toBe('label')
    expect(item?.flat).toBe(true)
  })
})
