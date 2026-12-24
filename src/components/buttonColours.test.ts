import { describe, expect, it } from 'vitest'
import { buttonClass, dangerButtonClass } from './ui'

const sources = import.meta.glob<string>('../**/*.tsx', { query: '?raw', import: 'default', eager: true })

describe('colours of the toolbar buttons', () => {
  it('the shared class brings no colour of its own that could cover the one of a button', () => {
    expect(buttonClass).toMatch(/^app-button /)
    expect(buttonClass).not.toMatch(/(^|[ :])(bg|text)-[a-z]+-\d/)
    expect(dangerButtonClass).not.toMatch(/(^| )bg-/)
  })

  it('no button works around the shared class (replace or "!")', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100)
    const wrong = Object.entries(sources).flatMap(([file, text]) =>
      text
        .split('\n')
        .filter((l) => /[bB]uttonClass\.replace\(/.test(l) || (/\$\{\w*[bB]uttonClass\}/.test(l) && /(!bg-|bg-[a-z]+-\d+!)/.test(l)))
        .map((l) => `${file}: ${l.trim()}`),
    )
    expect(wrong).toEqual([])
  })
})
