import { useState } from 'react'
import { QrCode } from '../../share/QrCode'
import { joinLink, publicGameData } from '../../tipgame/online'
import { onlineConfig, OnlineError, rpc } from '../../tipgame/onlineApi'
import type { TipGame } from '../../tipgame/tipGame'
import { MessageDialog } from '../MessageDialog'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'
import { Shell } from './TipDialogs'
import { TipExpertLinks } from './TipExpertLinks'
import { inviteMessage, statusText } from './onlineText'
import type { OnlineStatus } from './useTipOnlineSync'

const PRIMARY = buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600')

const appAddress = () => window.location.href.replace(/#.*$/, '')

/**
 * "🌐 Online": put the tip game online (code, short link, QR code, invitation for the group) or
 * take it offline. `onChange` saves without an undo step.
 */
export function TipOnlineDialog({
  game,
  status,
  onChange,
  onPublished,
  onRefresh,
  onClose,
}: {
  game: TipGame
  status: OnlineStatus
  onChange: (g: TipGame) => void
  onPublished: (g: TipGame) => void
  onRefresh: () => void
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [confirmOff, setConfirmOff] = useState(false)
  const [resetId, setResetId] = useState('')
  const configured = onlineConfig() !== null
  const online = game.online
  const link = online ? joinLink(online.code, appAddress()) : ''

  async function publish() {
    setBusy(true)
    setError(null)
    try {
      const answer = await rpc<{ id: string; code: string; key: string }>('tip_publish', { p_data: publicGameData(game) })
      const next: TipGame = { ...game, online: { id: answer.id, code: answer.code, key: answer.key }, updatedAt: Date.now() }
      onPublished(next)
      onChange(next)
    } catch (err) {
      setError(err instanceof OnlineError ? err.message : 'Online stellen hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  async function unpublish() {
    if (!online) return
    setBusy(true)
    setError(null)
    try {
      await rpc('tip_unpublish', { p_game: online.id, p_key: online.key })
    } catch (err) {
      // already gone on the server ("owner") is fine – take it offline here too
      if (!(err instanceof OnlineError && err.code === 'owner')) {
        setError(err instanceof OnlineError ? err.message : 'Offline nehmen hat nicht geklappt.')
        setBusy(false)
        return
      }
    }
    const next: TipGame = { ...game, updatedAt: Date.now() }
    delete next.online
    onChange(next)
    setBusy(false)
    setConfirmOff(false)
  }

  async function reset() {
    if (!online || !resetId) return
    const name = game.players.find((p) => p.id === resetId)?.name ?? ''
    setBusy(true)
    setError(null)
    try {
      const answer = await rpc<{ ok: boolean }>('tip_owner_reset', { p_game: online.id, p_key: online.key, p_player: resetId })
      setNotice(answer.ok ? `✓ ${name} ist online abgemeldet und kann mit neuer PIN wieder beitreten.` : `${name} war online nicht angemeldet.`)
      setResetId('')
    } catch (err) {
      setError(err instanceof OnlineError ? err.message : 'Abmelden hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setNotice('✓ Link kopiert.')
    } catch {
      setNotice('Kopieren ging nicht.')
    }
  }

  return (
    <Shell title="🌐 Online-Tippspiel" onClose={onClose}>
      {!configured ? (
        <p className="text-sm text-slate-300">
          Das Online-Tippspiel ist in dieser App noch nicht eingerichtet. Dafür braucht es ein kostenloses Supabase-Projekt – die Anleitung steht in <code>docs/tippspiel-online.md</code>.
        </p>
      ) : !online ? (
        <>
          <p className="text-sm text-slate-300">
            Stell das Tippspiel online: Du bekommst einen kurzen Link und Code für die ganze Saison. Die Mitspieler melden sich selbst mit Namen und einer eigenen PIN an und tippen direkt in der App – bis zum Anstoß, danach sperrt der Server. Neue Mitspieler und ihre Tipps kommen von selbst hierher, ohne Einlesen.
          </p>
          <p className="text-xs text-slate-500">
            Auf den Server kommen Spiele, Mannschaften, Punkte-Regeln, die Spitznamen der Mitspieler und die Rangliste, dazu deren Tipps. Du bleibst Spielleiter auf diesem Gerät (der Schlüssel ist in der Datensicherung). Tippschein-Link und Einlesen gehen weiterhin.
          </p>
          <button type="button" className={PRIMARY} disabled={busy} onClick={() => void publish()}>
            {busy ? 'Wird online gestellt …' : '🌐 Online stellen'}
          </button>
        </>
      ) : (
        <>
          <div className="flex flex-col items-center gap-1">
            <span className="text-xs text-slate-400">Code</span>
            <span className="font-mono text-3xl font-bold tracking-[0.3em] text-white">{online.code}</span>
          </div>
          <div className="self-center rounded-lg bg-white p-2">
            <QrCode text={link} size={200} label={`QR-Code ${game.name}`} />
          </div>
          <p className="break-all text-center text-xs text-slate-400">{link}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className={PRIMARY} onClick={() => setMessage(inviteMessage(game, online.code, link))}>
              💬 Einladung an die Gruppe
            </button>
            <button type="button" className={buttonClass} onClick={() => void copy()}>
              🔗 Link kopieren
            </button>
            <button type="button" className={buttonClass} disabled={status.busy} onClick={onRefresh}>
              🔄 Jetzt abgleichen
            </button>
          </div>
          {notice && (
            <p role="status" className="text-center text-sm text-emerald-300">
              {notice}
            </p>
          )}
          <p className={`text-center text-xs ${status.error ? 'text-amber-300' : 'text-slate-400'}`}>{statusText(status) || 'Noch nicht abgeglichen.'}</p>
          {status.expertWaiting && (
            <p className="rounded-lg bg-amber-900/30 px-2 py-1.5 text-xs text-amber-200">
              🎓 Die Expertentipps gehen noch nicht online: Der Server muss sie bis zum Anstoß verstecken können. Dazu einmal die neue Datei <code>supabase/tippspiel.sql</code> im Supabase SQL Editor ausführen (siehe Anleitung „Tippspiel online“).
            </p>
          )}
          <p className="text-xs text-slate-500">
            Die Einladung reicht einmal für die ganze Saison: neue Spieltage sehen die Mitspieler von selbst. Spiele, Termine und Ergebnisse schickt die App nach jeder Änderung mit; neue Tipps holt sie jede Minute, solange das Tippspiel offen ist. Die Rangliste (Punkte, Volltreffer, Tendenzen – keine fremden Tipps) rechnet deine App und schickt sie mit; die Mitspieler sehen sie unter „🏆 Rangliste“. Nach dem Anstoß sperrt der Server die Tipps; was du hier selbst einträgst, bleibt, bis der Mitspieler online etwas ändert.
          </p>
          <TipExpertLinks game={game} onChange={onChange} />
          <div role="group" aria-label="Mitspieler online abmelden" className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
            <span>PIN vergessen?</span>
            <select className={`${inputClass} min-w-0 flex-1`} aria-label="Mitspieler" value={resetId} onChange={(e) => setResetId(e.target.value)}>
              <option value="">Mitspieler wählen …</option>
              {game.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button type="button" className={buttonClass} disabled={!resetId || busy} onClick={() => void reset()}>
              Online abmelden
            </button>
          </div>
          <p className="text-xs text-slate-500">„Online abmelden“ löscht Anmeldung und PIN dieses Mitspielers (seine Tipps bleiben). Er tritt mit demselben Namen und einer neuen PIN wieder bei. Wer gar nicht mehr mitspielt: zuerst hier abmelden, dann unter „Einstellungen“ löschen.</p>
          {!confirmOff ? (
            <button type="button" className={`${buttonClass} self-start text-xs`} onClick={() => setConfirmOff(true)}>
              Offline nehmen …
            </button>
          ) : (
            <div role="group" aria-label="Offline nehmen" className="flex flex-col gap-2 rounded-lg border border-red-800 bg-red-950/40 p-3 text-sm text-red-100">
              <p>Online-Tippspiel löschen? Der Link geht dann nicht mehr und die Mitspieler können nicht mehr tippen. Alle bisher geholten Tipps bleiben hier.</p>
              <div className="flex gap-2">
                <button type="button" className={dangerButtonClass} disabled={busy} onClick={() => void unpublish()}>
                  Offline nehmen
                </button>
                <button type="button" className={buttonClass} onClick={() => setConfirmOff(false)}>
                  Abbrechen
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {error && <p className="rounded-lg bg-red-900/50 px-3 py-2 text-sm text-red-200">{error}</p>}
      {message && <MessageDialog title="Einladung an die Gruppe" initial={message} onClose={() => setMessage(null)} />}
    </Shell>
  )
}
