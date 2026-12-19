import { describe, expect, it } from 'vitest'
import { tipManifest } from './useTipManifest'

describe('tipManifest', () => {
  it('names the shortcut and starts in the round', () => {
    const m = tipManifest('K7M2QX', 'https://x.github.io/trainingsplaner/?a#b')
    expect(m.name).toBe('Fetzenlaberl Tippspiel')
    expect(m.start_url).toBe('https://x.github.io/trainingsplaner/#tipprunde=K7M2QX')
    expect(m.scope).toBe('https://x.github.io/trainingsplaner/')
    expect(JSON.stringify(m.icons)).toContain('trainingsplaner/tipp/icon-512.png')
    expect(m.id).not.toBe('https://x.github.io/trainingsplaner/')
  })
})
