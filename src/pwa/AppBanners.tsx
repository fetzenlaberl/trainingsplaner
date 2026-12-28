import { useEffect, useState, useSyncExternalStore } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { buttonClass } from '../components/ui'
import { isDbBlocked, onDbBlocked } from '../storage/db'

/** Chrome/Edge/Android event that allows showing the install dialog from a button. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Installs the app, or null where the browser does not offer it (or it is installed already). */
export function useInstallPrompt(): (() => Promise<void>) | null {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null)
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as InstallPromptEvent)
    }
    const onInstalled = () => setInstallEvent(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])
  if (!installEvent) return null
  return async () => {
    await installEvent.prompt()
    await installEvent.userChoice
    setInstallEvent(null)
  }
}


let registration: ServiceWorkerRegistration | undefined

/** Asks the server whether a newer version exists; true when the check could run. */
export async function checkForAppUpdate(): Promise<boolean> {
  if (!registration) return false
  try {
    await registration.update()
    return true
  } catch {
    return false
  }
}

/** Notice at the bottom when a new version of the app has been downloaded, or an old one is still open elsewhere. */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      registration = reg
    },
  })
  // An installed app on a tablet stays open for days: look for a new version now and then and when it comes back to the front.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'visible') void checkForAppUpdate()
    }
    const timer = window.setInterval(check, 60 * 60 * 1000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  const blocked = useSyncExternalStore(onDbBlocked, isDbBlocked)

  if (blocked)
    return (
      <div role="alert" className="fixed bottom-4 left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border border-amber-500 bg-slate-900/95 px-4 py-3 text-sm text-white shadow-2xl">
        Die App ist noch in einem anderen Fenster offen, in einer älteren Version. Schließ es bitte, dann erscheinen hier deine gespeicherten Daten.
      </div>
    )
  if (!needRefresh && !offlineReady) return null
  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-slate-600 bg-slate-900/95 px-4 py-3 text-sm text-white shadow-2xl"
    >
      {needRefresh ? (
        <>
          <span>Neue Version verfügbar.</span>
          <button
            type="button"
            className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`}
            onClick={() => void updateServiceWorker(true)}
          >
            Neu laden
          </button>
          <button type="button" className={buttonClass} onClick={() => setNeedRefresh(false)}>
            Später
          </button>
        </>
      ) : (
        <>
          <span>Die App funktioniert jetzt auch ohne Internet.</span>
          <button type="button" className={buttonClass} onClick={() => setOfflineReady(false)}>
            OK
          </button>
        </>
      )}
    </div>
  )
}
