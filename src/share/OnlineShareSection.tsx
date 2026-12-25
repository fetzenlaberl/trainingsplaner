import { useEffect, useState } from 'react'
import { buttonClass } from '../components/ui'
import type { Drill } from '../model/types'
import { QrCode } from './QrCode'
import {
  DEFAULT_EXPIRY_DAYS,
  EXPIRY_CHOICES,
  expiryLabel,
  loadOwnShares,
  onlineConfig,
  OnlineError,
  publishDrill,
  revokeShare,
  saveOwnShares,
  shareViews,
  shortLink,
  updateDrill,
  withoutShare,
  withShare,
  type OwnShare,
} from './onlineShare'

const PRIMARY = `${buttonClass} bg-emerald-700 hover:bg-emerald-600`
const DANGER = `${buttonClass} bg-red-800 hover:bg-red-700`

function appAddress(): string {
  return window.location.href.replace(/#.*$/, '')
}

function errorText(err: unknown): string {
  return err instanceof OnlineError ? err.message : 'Das hat nicht geklappt. Bitte später noch einmal.'
}

/**
 * "Kurzlink (online)" in the share window: the drill is uploaded (cleaned up like the long link) and
 * gets a short link that expires and can be withdrawn. Hidden when the build has no online storage.
 */
export function OnlineShareSection({ drill, withoutNames }: { drill: Drill; withoutNames: boolean }) {
  const config = onlineConfig()
  const [shares, setShares] = useState<OwnShare[]>(() => loadOwnShares())
  const [current, setCurrent] = useState<OwnShare | null>(null)
  const [days, setDays] = useState(DEFAULT_EXPIRY_DAYS)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [views, setViews] = useState<Record<string, number>>({})
  const [open, setOpen] = useState(false)
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  useEffect(() => {
    if (!open) return
    let alive = true
    for (const s of shares) {
      void shareViews(s).then((v) => alive && v !== null && setViews((old) => ({ ...old, [s.id]: v })))
    }
    return () => {
      alive = false
    }
    // asked once when the list is opened
  }, [open])

  if (!config) return null

  const link = current ? shortLink(current.token, appAddress()) : ''
  const sameTitle = shares.find((s) => s.title === (drill.title || 'Übung'))

  function remember(next: OwnShare) {
    const list = withShare(shares, next, Date.now())
    setShares(list)
    saveOwnShares(list)
  }

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await action()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const create = () =>
    run(async () => {
      const made = await publishDrill(drill, days, { withoutNames })
      remember(made)
      setCurrent(made)
    })

  const refresh = (share: OwnShare) =>
    run(async () => {
      try {
        const next = await updateDrill(share, drill, days, { withoutNames })
        remember(next)
        setCurrent(next)
        setMessage('✓ Der Link zeigt jetzt die aktuelle Übung.')
      } catch (err) {
        if (err instanceof OnlineError && err.code === 'link') {
          // withdrawn or expired meanwhile: forget it
          const list = withoutShare(shares, share.id)
          setShares(list)
          saveOwnShares(list)
        }
        throw err
      }
    })

  const revoke = (share: OwnShare) =>
    run(async () => {
      if (!window.confirm(`Den Link zu „${share.title}“ zurückziehen? Wer ihn danach öffnet, sieht die Übung nicht mehr.`)) return
      await revokeShare(share)
      const list = withoutShare(shares, share.id)
      setShares(list)
      saveOwnShares(list)
      if (current?.id === share.id) setCurrent(null)
      setMessage('✓ Link zurückgezogen, die Übung ist online gelöscht.')
    })

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('✓ Link kopiert – jetzt z. B. in WhatsApp einfügen.')
    } catch {
      setError('Kopieren war nicht möglich. Bitte den Link von Hand markieren.')
    }
  }

  async function send(share: OwnShare) {
    const url = shortLink(share.token, appAddress())
    try {
      await navigator.share({ title: share.title, text: `Übung „${share.title}“ aus dem Trainingsplaner`, url })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      await copy(url)
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-slate-700 p-3">
      <h3 className="text-sm font-semibold text-white">Kurzlink (online)</h3>
      <p className="text-xs text-slate-400">
        Kurzer Link statt des langen. Die Übung (ohne Bilder{withoutNames ? ' und Spielernamen' : ''}) wird online gespeichert, bis der Link abläuft oder
        du ihn zurückziehst. Wer den Link kennt, kann sie sehen – gib ihn nur weiter, wo du es willst.
      </p>
      <label className="flex items-center gap-2 text-sm text-slate-300">
        Gilt
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-md border border-slate-600 bg-slate-800 px-2 py-1 text-sm text-slate-100">
          {EXPIRY_CHOICES.map((c) => (
            <option key={c.days} value={c.days}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      {current ? (
        <div className="flex flex-col items-center gap-2">
          <QrCode text={link} size={180} label={`QR-Code für den Kurzlink zu „${current.title}“`} />
          <textarea
            readOnly
            value={link}
            rows={2}
            aria-label="Kurzlink zur Übung"
            className="w-full resize-none rounded-md border border-slate-600 bg-slate-800 px-2 py-1.5 font-mono text-xs text-slate-300"
            onFocus={(e) => e.currentTarget.select()}
          />
          <p className="text-xs text-slate-400">Gilt {expiryLabel(current.expires)}.</p>
          <div className="flex flex-wrap justify-end gap-2">
            {canShare && (
              <button type="button" className={buttonClass} onClick={() => void copy(link)}>
                Link kopieren
              </button>
            )}
            <button type="button" className={PRIMARY} onClick={() => void (canShare ? send(current) : copy(link))}>
              {canShare ? 'Teilen …' : 'Link kopieren'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          {sameTitle && (
            <button type="button" className={buttonClass} disabled={busy} onClick={() => void refresh(sameTitle)}>
              Bestehenden Link aktualisieren
            </button>
          )}
          <button type="button" className={PRIMARY} disabled={busy} onClick={() => void create()}>
            {busy ? 'Lädt hoch …' : 'Kurzlink erstellen'}
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="text-sm text-emerald-300">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
      {shares.length > 0 && (
        <div className="border-t border-slate-700 pt-2">
          <button type="button" className="text-xs text-slate-300 underline" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? 'Meine Kurzlinks ausblenden' : `Meine Kurzlinks (${shares.length})`}
          </button>
          {open && (
            <ul className="mt-2 flex flex-col gap-2">
              {shares.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-800 p-2 text-xs text-slate-300">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-white">{s.title}</span>
                    {expiryLabel(s.expires)}
                    {views[s.id] !== undefined ? ` · ${views[s.id]}× geöffnet` : ''}
                  </span>
                  <span className="flex gap-1">
                    <button type="button" className={buttonClass} disabled={busy} onClick={() => setCurrent(s)}>
                      Link
                    </button>
                    <button type="button" className={DANGER} disabled={busy} onClick={() => void revoke(s)}>
                      Zurückziehen
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
