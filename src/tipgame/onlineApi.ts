// Online tip game: calls the database functions of supabase/tippspiel.sql over the Supabase REST API.
// The address and the publishable key come from the repository variables SUPABASE_URL and
// SUPABASE_KEY at build time (both are public by design; the functions check keys and tokens).
// Without them the online tip game is hidden.

import { createRpc } from '../online/rpc'

export { onlineConfig, OnlineError, type Fetch, type OnlineConfig } from '../online/rpc'

const MESSAGES: Record<string, string> = {
  net: 'Keine Verbindung zum Online-Tippspiel – bitte später noch einmal.',
  config: 'Das Online-Tippspiel ist in dieser App nicht eingerichtet.',
  code: 'Diesen Code gibt es nicht. Bitte noch einmal genau abschreiben.',
  name: 'Bitte einen Namen eingeben.',
  'pin-format': 'Die PIN hat genau 4 Ziffern.',
  pin: 'Den Namen gibt es schon und die PIN passt nicht.',
  locked: 'Zu oft eine falsche PIN – dieser Name ist für 15 Minuten gesperrt.',
  full: 'Das Tippspiel ist voll (200 Mitspieler).',
  token: 'Du bist auf diesem Gerät nicht mehr angemeldet – bitte mit Name und PIN neu beitreten.',
  owner: 'Dieses Tippspiel gehört online zu einem anderen Spielleiter-Schlüssel.',
  size: 'Das Tippspiel ist zu groß für den Online-Abgleich.',
  data: 'Die Daten des Tippspiels sind ungültig.',
  link: 'Diesen Link gibt es nicht (mehr). Bitte beim Spielleiter nach einem neuen fragen.',
  used: 'Dieser Link wurde schon abgeschickt. Jeder Link gilt nur einmal.',
  expired: 'Dieser Link ist nicht mehr gültig: entweder ist seine Frist abgelaufen oder alle Spiele, für die er gedacht war, haben schon begonnen. Bitte beim Spielleiter einen neuen Link holen.',
  none: 'Kein Tipp angenommen – die Spiele haben vielleicht schon begonnen.',
  'link-limit': 'Es sind schon 20 offene Links unterwegs. Bitte erst alte zurückziehen.',
}

/** Calls one database function of supabase/tippspiel.sql. */
export const rpc = createRpc(MESSAGES)

let features: Promise<{ expert: boolean }> | null = null

/** What the server can do (asked once per page load; an older server answers "nothing"). */
export function serverFeatures(): Promise<{ expert: boolean }> {
  features ??= rpc<{ expert?: unknown }>('tip_features', {}).then(
    (f) => ({ expert: f?.expert === true }),
    () => {
      features = null
      return { expert: false }
    },
  )
  return features
}
