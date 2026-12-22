import { useCallback, useEffect, useState } from 'react'
import { applyExpertPull, expertLink, expertMailto, expertMessage, expiryText, linkState, openMatchCount, reportExpertPull, type ExpertLinkInfo, type ExpertPull } from '../../tipgame/expertLink'
import { OnlineError, rpc } from '../../tipgame/onlineApi'
import { withExpertOn } from '../../tipgame/tipExpert'
import type { TipGame } from '../../tipgame/tipGame'
import { MessageDialog } from '../MessageDialog'
import { buttonClass, inputClass } from '../ui'

const STATE_TEXT = { open: '⏳ offen', used: '✅ abgeschickt', expired: '⌛ abgelaufen' } as const
const appAddress = () => window.location.href.replace(/#.*$/, '')

/**
 * "🎓 Expertentipp per Link" (inside "🌐 Online"): a link just for the expert. He opens it on the
 * phone without any sign-in, types name and tips and sends them once; they arrive here by themselves.
 */
export function TipExpertLinks({ game, onChange }: { game: TipGame; onChange: (g: TipGame) => void }) {
  const online = game.online!
  // null = the server does not know expert links yet (expertenlink.sql not run)
  const [available, setAvailable] = useState<boolean | null>(null)
  const [links, setLinks] = useState<ExpertLinkInfo[]>([])
  const [day, setDay] = useState('')
  const [validDays, setValidDays] = useState(5)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [fresh, setFresh] = useState<{ link: string; expires: string; text: string } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [check, setCheck] = useState<string | null>(null)
  const days = game.days.filter((d) => d.matches.length > 0)

  const load = useCallback(async () => {
    try {
      await rpc('tip_expert_link_ok', {})
    } catch {
      setAvailable(false)
      return
    }
    setAvailable(true)
    try {
      const a = await rpc<{ links: ExpertLinkInfo[] }>('tip_expert_link_list', { p_game: online.id, p_key: online.key })
      setLinks(a.links ?? [])
    } catch (err) {
      setError(err instanceof OnlineError ? err.message : 'Die Links konnten nicht geladen werden.')
    }
  }, [online.id, online.key])
  useEffect(() => {
    void load()
  }, [load])

  async function create() {
    setBusy(true)
    setError(null)
    setNotice(null)
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const nowText = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
    if (openMatchCount(game, day || null, nowText) === 0) {
      setError(
        (day ? 'In diesem Spieltag haben schon alle Spiele begonnen' : 'In diesem Tippspiel hat schon jedes Spiel begonnen') +
          ' – ein Link würde sofort „abgelaufen“ zeigen. Bitte zuerst neue Spiele eintragen (und „Jetzt abgleichen“) oder einen anderen Spieltag wählen.',
      )
      setBusy(false)
      return
    }
    try {
      const a = await rpc<{ id: string; token: string; expires: string }>('tip_expert_link_create', { p_game: online.id, p_key: online.key, p_day: day || null, p_days: validDays })
      // the expert is part of the round from now on (the tips arrive into it)
      if (!game.expert) onChange(withExpertOn(game, true, Date.now()))
      const link = expertLink(a.token, appAddress())
      const text = expertMessage(game, link, a.expires, days.find((d) => d.id === day)?.name)
      setFresh({ link, expires: a.expires, text })
      setMessage(text)
      void load()
    } catch (err) {
      setError(err instanceof OnlineError ? err.message : 'Der Link konnte nicht erzeugt werden.')
    } finally {
      setBusy(false)
    }
  }

  /** Asks the server for ALL tips sent over links, says what is there and takes them over. */
  async function refetch() {
    setBusy(true)
    setError(null)
    setCheck(null)
    try {
      const sent = await rpc<ExpertPull>('tip_expert_pull', { p_game: online.id, p_key: online.key, p_since: null })
      const r = reportExpertPull(game, sent)
      if (r.total === 0) {
        setCheck('Auf dem Server liegt noch kein Tipp vom Expertenlink.')
        return
      }
      const merged = applyExpertPull(game, sent, Date.now())
      if (merged.game !== game) onChange(merged.game)
      const who = r.names.length ? ` von ${r.names.join(', ')}` : ''
      setCheck(
        `Server: ${r.total} Tipp${r.total === 1 ? '' : 's'}${who}. ${r.known} passen zu Spielen dieses Tippspiels${r.unknown ? `, ${r.unknown} nicht (die Spiele gibt es hier nicht mehr)` : ''}. ` +
          (merged.changed ? `${merged.changed} davon neu übernommen.` : r.known ? 'Alle schon übernommen.' : 'Nichts zu übernehmen.'),
      )
    } catch (err) {
      setError(err instanceof OnlineError ? err.message : 'Abruf hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  async function revoke(id: string) {
    setError(null)
    try {
      await rpc('tip_expert_link_revoke', { p_game: online.id, p_key: online.key, p_id: id })
      setLinks((l) => l.filter((x) => x.id !== id))
    } catch (err) {
      setError(err instanceof OnlineError ? err.message : 'Zurückziehen hat nicht geklappt.')
    }
  }

  async function copy(text: string, ok = '✓ Link kopiert.') {
    try {
      await navigator.clipboard.writeText(text)
      setNotice(ok)
    } catch {
      setNotice('Kopieren ging nicht.')
    }
  }

  const now = Date.now()
  return (
    <section aria-label="Expertentipp per Link" className="flex flex-col gap-2 rounded-xl border border-amber-800/50 bg-amber-950/20 p-3">
      <h3 className="text-sm font-semibold text-amber-100">🎓 Expertentipp per Link</h3>
      <p className="text-xs text-slate-300">
        Ein eigener Link nur für den Experten: Er öffnet ihn am Handy ohne Anmeldung, gibt seinen Namen und die Tipps ein und schickt sie ab. Der Tipp landet direkt als Expertentipp in dieser Runde und überschreibt dort je Spiel einen schon vorhandenen Tipp (auch einen berechneten oder von Hand eingetragenen). Der Experte sieht nur den aktuellen Spieltag. Jeder Link gilt nur für dieses Tippspiel, nur einmal und nur bis zum Anstoß bzw. bis zum Ablauf.
      </p>
      {available === false ? (
        <p className="rounded-lg bg-amber-900/30 px-2 py-1.5 text-xs text-amber-200">
          Der Server kennt das noch nicht: einmal die Datei <code>supabase/expertenlink.sql</code> im Supabase SQL Editor ausführen (siehe Anleitung „Tippspiel online“).
        </p>
      ) : available === null ? (
        <p className="text-xs text-slate-400">Wird geprüft …</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
            <select className={`${inputClass} min-w-0 flex-1`} aria-label="Für welche Spiele" value={day} onChange={(e) => setDay(e.target.value)}>
              <option value="">Alle Spiele, die noch nicht begonnen haben</option>
              {days.map((d) => (
                <option key={d.id} value={d.id}>
                  Nur {d.name}
                </option>
              ))}
            </select>
            <select className={inputClass} aria-label="Gültig für" value={validDays} onChange={(e) => setValidDays(Number(e.target.value))}>
              {[1, 3, 5, 7, 14].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Tag' : 'Tage'} gültig
                </option>
              ))}
            </select>
            <button type="button" className={buttonClass} disabled={busy} onClick={() => void create()}>
              {busy ? 'Einen Moment …' : '🎓 Link für den Experten'}
            </button>
          </div>
          {fresh && (
            <div className="flex flex-col gap-1 rounded-lg bg-slate-900 p-2 text-xs text-slate-300">
              <p className="break-all">{fresh.link}</p>
              <p className="text-slate-400">Den Link siehst du nur jetzt – danach kannst du ihn nur noch zurückziehen und einen neuen machen.</p>
              <div className="flex flex-wrap gap-2">
                <a
                  className={buttonClass}
                  href={expertMailto(game, fresh.link, fresh.expires, days.find((d) => d.id === day)?.name)}
                  onClick={() => setNotice('✉ Dein Mailprogramm sollte sich öffnen. Falls nicht: „📋 Text kopieren“ und selbst einfügen.')}
                >
                  ✉ Per E-Mail senden
                </a>
                <button type="button" className={buttonClass} onClick={() => void copy(fresh.text, '✓ Text kopiert.')}>
                  📋 Text kopieren
                </button>
                <button type="button" className={buttonClass} onClick={() => setMessage(fresh.text)}>
                  💬 Nachricht an den Experten
                </button>
                <button type="button" className={buttonClass} onClick={() => void copy(fresh.link)}>
                  🔗 Link kopieren
                </button>
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={buttonClass} disabled={busy} onClick={() => void refetch()} title="Holt alle Tipps, die über Expertenlinks abgeschickt wurden, vom Server und übernimmt sie – und zeigt, was dort liegt">
              🔍 Expertentipps neu holen
            </button>
          </div>
          {check && (
            <p role="status" className="rounded-lg bg-slate-900 px-2 py-1.5 text-xs text-slate-200">
              {check}
            </p>
          )}
          {notice && (
            <p role="status" className="text-xs text-emerald-300">
              {notice}
            </p>
          )}
          {links.length > 0 && (
            <ul className="flex flex-col gap-1 text-xs text-slate-300" aria-label="Links für den Experten">
              {links.map((l) => {
                const state = linkState(l, now)
                const dayName = days.find((d) => d.id === l.day)?.name
                return (
                  <li key={l.id} className="flex items-center gap-2 rounded-lg bg-slate-900 px-2 py-1.5">
                    <span className="min-w-0 flex-1">
                      {STATE_TEXT[state]}
                      {l.name ? ` · ${l.name}` : ''}
                      {dayName ? ` · ${dayName}` : ''}
                      {state === 'open' ? ` · ${expiryText(l.expires)}` : ''}
                    </span>
                    {state === 'open' && (
                      <button type="button" className="min-h-9 rounded-lg bg-slate-800 px-2" onClick={() => void revoke(l.id)}>
                        Zurückziehen
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          <p className="text-xs text-slate-500">Hat der Experte abgeschickt, holt sich die App den Tipp beim nächsten Abgleich (jede Minute). Bis zum Anstoß sehen die Mitspieler ihn nicht.</p>
        </>
      )}
      {error && <p className="rounded-lg bg-red-900/50 px-3 py-2 text-sm text-red-200">{error}</p>}
      {message && <MessageDialog title="Nachricht an den Experten" initial={message} onClose={() => setMessage(null)} />}
    </section>
  )
}
