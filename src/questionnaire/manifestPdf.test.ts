import { describe, expect, it, vi } from 'vitest'

const saved: Blob[] = []
vi.mock('../export/download', () => ({ downloadBlob: (b: Blob) => void saved.push(b) }))

import { exportManifestPdf } from './manifestPdf'
import type { Manifest } from './manifest'

describe('manifest pdf', () => {
  it('creates a pdf with sections and a signature page', async () => {
    const m: Manifest = {
      credit: 'erarbeitet im Februar 2027',
      subtitle: 'Vereinbarung der Spieler des SK Beispiel',
      sections: Array.from({ length: 6 }, (_, i) => ({ key: `k${i}`, heading: `Absatz ${i}`, body: 'Ein langer Text mit Umlauten äöüß. '.repeat(40) })),
      declaration: 'Erklärung: Ich erkenne an.',
      slogan: 'voigas Beispiel',
    }
    await exportManifestPdf(m, '', 'SK Beispiel', ['Anna', 'Ben'])
    expect(saved).toHaveLength(1)
    const head = new TextDecoder().decode((await saved[0].arrayBuffer()).slice(0, 5))
    expect(head).toBe('%PDF-')
  })
})
