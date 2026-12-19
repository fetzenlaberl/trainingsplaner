import { useEffect } from 'react'

/** Name shown when a player saves the tip game as a bookmark or home screen shortcut. */
export const TIP_TITLE = 'Fetzenlaberl Tippspiel'

/**
 * While the tip game window is open, the browser tab (and with it the suggested name of a bookmark and
 * of the iOS home screen shortcut) is called "Fetzenlaberl Tippspiel"; afterwards the app name returns.
 * Limit: the web app manifest is static, so Chrome's "Zum Startbildschirm hinzufügen" on Android may still
 * suggest "Trainingsplaner".
 */
export function useTipTitle(active: boolean) {
  useEffect(() => {
    if (!active) return
    const meta = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]')
    const before = { title: document.title, app: meta?.content }
    document.title = TIP_TITLE
    if (meta) meta.content = TIP_TITLE
    return () => {
      document.title = before.title
      if (meta && before.app !== undefined) meta.content = before.app
    }
  }, [active])
}
