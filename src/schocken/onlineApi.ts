// Online-Schocken: calls the database functions of supabase/schocken.sql.

import { createRpc, OnlineError } from '../online/rpc'

export { onlineConfig, OnlineError } from '../online/rpc'

const MESSAGES: Record<string, string> = {
  net: 'Keine Verbindung zum Online-Tisch – bitte gleich noch einmal.',
  config: 'Online-Schocken ist in dieser App nicht eingerichtet.',
  code: 'Diesen Code gibt es nicht (mehr). Bitte noch einmal genau abschreiben.',
  name: 'Bitte deinen Namen eingeben.',
  seat: 'Diesen Namen gibt es an diesem Tisch nicht – genau so schreiben, wie ihn der Gastgeber eingetragen hat.',
  'pin-format': 'Die PIN hat genau 4 Ziffern.',
  pin: 'Der Name ist schon angemeldet und die PIN passt nicht.',
  locked: 'Zu oft eine falsche PIN – dieser Name ist für 15 Minuten gesperrt.',
  token: 'Du bist auf diesem Gerät nicht mehr angemeldet – bitte mit Name und PIN neu beitreten.',
  owner: 'Dieser Tisch gehört online zu einem anderen Gerät.',
  gone: 'Diesen Tisch gibt es nicht mehr – der Gastgeber hat ihn geschlossen.',
  size: 'Der Abend ist zu groß für den Online-Tisch.',
  data: 'Die Daten sind ungültig.',
  stale: 'Die Runde hat sich inzwischen geändert.',
  done: 'Diese Runde ist fertig gewürfelt.',
  turn: 'Du bist gerade nicht dran.',
  limit: 'Keine Würfe mehr – „Fertig“ drücken.',
  keep: 'Beiseitelegen dürft ihr nur Einser.',
  'all-kept': 'Alle Würfel liegen schon – „Fertig“ drücken.',
  sixes: 'Tauschen geht nur mit zwei oder drei Sechsern aus dem letzten Wurf.',
  first: 'Erst einmal würfeln.',
  'must-roll': 'Nach dem Tauschen noch einmal würfeln.',
  belly: 'Bauchstich geht nur vor dem ersten Wurf des Starters.',
  paused: 'Gerade ist Stop – erst „Weiter“ drücken.',
  'pause-owner': 'Weiter drücken kann nur, wer gestoppt hat, oder der Gastgeber.',
  uncover: 'Gerade gibt es nichts aufzudecken.',
}

/** Calls one database function of supabase/schocken.sql. */
export const rpc = createRpc(MESSAGES)

/** An old server (schocken.sql not run again) does not know the action "belly" and answers "data". */
export function actionError(err: unknown, action: string): unknown {
  return err instanceof OnlineError && err.code === 'data' && action === 'belly'
    ? new OnlineError('update', 'Der Online-Tisch kennt den Bauchstich noch nicht – der Gastgeber muss supabase/schocken.sql in Supabase noch einmal ausführen.')
    : err
}

/** The same for "Stop": an old server has no function for it. */
export const PAUSE_UPDATE = 'Stop hat nicht geklappt. Entweder fehlt die Verbindung, oder der Gastgeber muss supabase/schocken.sql in Supabase noch einmal ausführen.'

/** Polling: fast while the page is visible, slow in the background. */
export const pollDelay = () => (typeof document !== 'undefined' && document.visibilityState === 'hidden' ? 15000 : 2000)
