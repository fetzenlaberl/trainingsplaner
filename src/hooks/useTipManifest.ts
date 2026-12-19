import { useEffect } from 'react'
import { TIP_TITLE } from './useTipTitle'

/**
 * Web app manifest for the home screen shortcut of a tip round: own name and a start address with the
 * round code, so the shortcut opens straight into the tip game. All addresses are absolute because a
 * manifest read from a blob: address cannot resolve relative ones.
 */
export function tipManifest(code: string, appUrl: string): Record<string, unknown> {
  const app = appUrl.replace(/[#?].*$/, '')
  return {
    id: `${app}?tippspiel`,
    name: TIP_TITLE,
    short_name: 'Tippspiel',
    description: 'Mittippen in der Tipprunde',
    lang: 'de',
    start_url: `${app}#tipprunde=${code}`,
    scope: app,
    display: 'standalone',
    theme_color: '#0f172a',
    background_color: '#ffffff',
    icons: [
      { src: `${app}tipp/icon-192.png`, sizes: '192x192', type: 'image/png' },
      { src: `${app}tipp/icon-512.png`, sizes: '512x512', type: 'image/png' },
      { src: `${app}tipp/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}

/**
 * While a tip round is open, the manifest link points to a manifest named "Fetzenlaberl Tippspiel" whose
 * start address carries the round code. Afterwards the original manifest returns.
 * Not guaranteed: Chrome may keep the manifest it read at page load; then "Zum Startbildschirm hinzufügen"
 * still suggests "Trainingsplaner" (the round's address itself can always be bookmarked).
 */
export function useTipManifest(code: string | null) {
  useEffect(() => {
    if (!code || typeof URL.createObjectURL !== 'function') return
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    if (!link) return
    const app = new URL(import.meta.env.BASE_URL, window.location.origin).href
    const original = link.getAttribute('href')
    const url = URL.createObjectURL(new Blob([JSON.stringify(tipManifest(code, app))], { type: 'application/manifest+json' }))
    link.setAttribute('href', url)
    return () => {
      if (original !== null) link.setAttribute('href', original)
      URL.revokeObjectURL(url)
    }
  }, [code])
}
