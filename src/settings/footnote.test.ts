import { describe, expect, it } from 'vitest'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'
import { clampOpacity, footnoteFontSize, footnoteText, parseFootnoteSettings } from './footnote'

describe('footnote', () => {
  const settings = { text: 'jfangm', showDate: true }

  it('shows the text and the day of the last change', () => {
    expect(footnoteText(settings, { changedAt: '2026-11-29' })).toBe('jfangm 29.11.2026')
    expect(footnoteText({ ...settings, showDate: false }, { changedAt: '2026-11-29' })).toBe('jfangm')
    // Older drills have no day yet.
    expect(footnoteText(settings, {})).toBe('jfangm')
  })

  it('is empty without text or when hidden in the drill', () => {
    expect(footnoteText({ text: '  ', showDate: true }, { changedAt: '2026-11-29' })).toBe('')
    expect(footnoteText(settings, { changedAt: '2026-11-29', hideFootnote: true })).toBe('')
  })

  it('reads stored settings safely', () => {
    const look = { size: 'medium', position: 'bottomRight', fx: 0.9, fy: 0.95, tilt: 0 }
    expect(parseFootnoteSettings({ text: 'jfangm', showDate: false, opacity: 0.5 })).toEqual({ text: 'jfangm', showDate: false, opacity: 0.5, ...look })
    expect(parseFootnoteSettings(null)).toEqual({ text: '', showDate: true, opacity: 0.5, ...look })
    expect(parseFootnoteSettings({ text: 3, opacity: 7, size: 'riesig', position: 'mitte' })).toEqual({ text: '', showDate: true, opacity: 1, ...look })
    expect(parseFootnoteSettings({ text: 'x', size: 'large', position: 'topLeft' })).toMatchObject({ size: 'large', position: 'topLeft' })
    expect(parseFootnoteSettings({ text: 'x', tilt: 47 }).tilt).toBe(45)
    expect(parseFootnoteSettings({ text: 'x', tilt: 200 }).tilt).toBe(80)
    expect(parseFootnoteSettings({ text: 'x', position: 'custom', fx: 0.3, fy: 2 })).toMatchObject({ position: 'custom', fx: 0.3, fy: 1 })
    expect(clampOpacity(0)).toBe(0.1)
  })

  it('keeps the font small but readable', () => {
    expect(footnoteFontSize(300, 200)).toBe(11)
    expect(footnoteFontSize(2100, 1400)).toBe(28)
    expect(footnoteFontSize(2100, 1400, 'small')).toBe(22)
    expect(footnoteFontSize(2100, 1400, 'large')).toBe(42)
    expect(footnoteFontSize(300, 200, 'small')).toBe(9)
  })

  it('saves the day and the footnote switch with the drill', () => {
    const drill = { ...emptyDrill(), changedAt: '2026-11-29', hideFootnote: true }
    expect(parseDrill(serializeDrill(drill))).toEqual(drill)
    const broken = JSON.parse(serializeDrill(drill))
    broken.changedAt = '29.11.2026'
    broken.hideFootnote = 'ja'
    const parsed = parseDrill(JSON.stringify(broken))
    expect(parsed.changedAt).toBeUndefined()
    expect(parsed.hideFootnote).toBeUndefined()
  })
})
