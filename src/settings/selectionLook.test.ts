import { describe, expect, it } from 'vitest'
import { parseSelectionLook, SELECTION_LOOKS, SELECTION_STYLES } from './selectionLook'

describe('selection look', () => {
  it('defaults to the tactics-board look for unknown or missing values', () => {
    expect(parseSelectionLook(null)).toBe('tafel')
    expect(parseSelectionLook('blau')).toBe('tafel')
    expect(parseSelectionLook('klassisch')).toBe('klassisch')
  })

  it('offers both looks: orange solid and the classic light-blue dashed one', () => {
    expect(SELECTION_LOOKS.map((l) => l.value)).toEqual(['tafel', 'klassisch'])
    expect(SELECTION_STYLES.tafel).toMatchObject({ color: '#ff7a1a', dashed: false, recolorLine: true })
    expect(SELECTION_STYLES.klassisch).toMatchObject({ color: '#38bdf8', dashed: true, recolorLine: false })
  })
})
