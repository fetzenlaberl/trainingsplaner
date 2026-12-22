/**
 * "Neu holen": looks for a new app version, activates it and reloads, so the newest app and the newest
 * games file (the reload fetches it again) are in use. Works without a service worker too (plain reload).
 * Open edits must be saved before (the caller does).
 */
export async function refreshApp(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) {
      await reg.update()
      const next = reg.installing ?? reg.waiting
      if (next && next.state !== 'activated') {
        await new Promise<void>((resolve) => {
          const done = () => next.state === 'installed' && resolve()
          if (next.state === 'installed') resolve()
          else next.addEventListener('statechange', done)
          setTimeout(resolve, 20000)
        })
        const waiting = reg.waiting
        if (waiting) {
          await new Promise<void>((resolve) => {
            navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true })
            waiting.postMessage({ type: 'SKIP_WAITING' })
            setTimeout(resolve, 5000)
          })
        }
      }
    }
  } catch {
    // offline or no service worker: the reload below still fetches what it can
  }
  window.location.reload()
}
