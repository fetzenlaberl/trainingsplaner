import { describe, expect, it } from 'vitest'
import { parseUiTheme } from './uiTheme'

describe('parseUiTheme', () => {
  it('keeps light and medium, everything else is dark', () => {
    expect(parseUiTheme('light')).toBe('light')
    expect(parseUiTheme('medium')).toBe('medium')
    expect(parseUiTheme('dark')).toBe('dark')
    expect(parseUiTheme(null)).toBe('dark')
    expect(parseUiTheme('blue')).toBe('dark')
  })
})
