import { describe, expect, it } from 'vitest'
import css from '../index.css?raw'

const sources = import.meta.glob<string>('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
const used = (re: RegExp) => [...new Set(Object.entries(sources).flatMap(([file, text]) => (file.includes('.test.') ? [] : [...text.matchAll(re)].map((m) => m[1]))))].sort()

const HUES = 'amber|yellow|orange|red|rose|pink|fuchsia|purple|violet|indigo|blue|sky|cyan|teal|emerald|green|lime'

describe('light look', () => {
  it('every pale text color of the app has a dark ink', () => {
    const colors = used(new RegExp(`text-((?:${HUES})-(?:50|100|200|300|400))\\b`, 'g'))
    expect(colors.length).toBeGreaterThan(10)
    const missing = colors.filter((c) => {
      const hue = c.split('-')[0]
      return !css.includes(`--text-color-${c}: var(--ink-${hue}, var(--color-${c}));`) || !css.includes(`--ink-${hue}: var(--color-${hue}-800);`)
    })
    expect(missing).toEqual([])
  })

  it('every dark tinted surface turns pale', () => {
    const missing = used(new RegExp(`\\bbg-((?:${HUES})-9[05]0)\\b`, 'g')).filter((c) => !css.includes(`--color-${c}: var(--color-${c.split('-')[0]}-200);`))
    expect(missing).toEqual([])
  })
})
