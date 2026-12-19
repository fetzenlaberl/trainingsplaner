import { useTipTitle } from '../../hooks/useTipTitle'
import { useEffect, useState } from 'react'
import { expertRound, expertTokenFromHash, expiryText, type ExpertOpen } from '../../tipgame/expertLink'
import { onlineConfig, OnlineError, rpc } from '../../tipgame/onlineApi'
import { competitionColor, competitionOf, kickoffText, started, type Score, type TipGame } from '../../tipgame/tipGame'
import { inputClass } from '../ui'
import { CompetitionChip, ScoreInput, TeamBadge } from './TipParts'
import { badgeLookOf, BadgeStyleContext } from './badgeStyle'
import { Sheet } from './TipOnlineGate'
import { LinkClosed } from './LinkClosed'

function nowText(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * The page behind the expert's link ("#experte=TOKEN"): no sign-in, only a name and the tips, sent
 * once. The link stays in the address until it is sent, so a reload does not lose it.
 */
export function ExpertTipGate() {
  const [token, setToken] = useState<string | null>(() => (onlineConfig() ? expertTokenFromHash(window.location.hash) : null))
  useEffect(() => {
    const onHash = () => {
      const t = expertTokenFromHash(window.location.hash)
      if (t && onlineConfig()) setToken(t)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  if (!token) return null
  return <ExpertPage token={token} />
}

const LAST_NAME = 'trainingsplaner.expertName'

function ExpertPage({ token }: { token: string }) {
  useTipTitle(true)
  const [open, setOpen] = useState<ExpertOpen | null>(null)
  const [game, setGame] = useState<TipGame | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState(() => localStorage.getItem(LAST_NAME) ?? '')
  const [tips, setTips] = useState<Record<string, Score>>({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ saved: number; late: number } | null>(null)
  const [now] = useState(nowText)

  useEffect(() => {
    let alive = true
    rpc<ExpertOpen>('tip_expert_open', { p_token: token }).then(
      (o) => {
        if (!alive) return
        const g = expertRound(o, now)
        if (g) {
          setOpen(o)
          setGame(g)
        } else setError('Die Daten des Tippspiels konnten nicht gelesen werden.')
      },
      (err) => alive && setError(err instanceof OnlineError ? err.message : 'Der Link konnte nicht geöffnet werden.'),
    )
    return () => {
      alive = false
    }
  }, [token, now])

  // Came in through the one-time link: closing never falls back to the main page of the app.
  const [closed, setClosed] = useState(false)
  function close() {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    setClosed(true)
    // Browsers only let a page close a window it opened itself; otherwise the closing page stays.
    window.close()
  }

  async function send() {
    if (!game) return
    setBusy(true)
    setError(null)
    try {
      const a = await rpc<{ saved: number; late: string[] }>('tip_expert_submit', {
        p_token: token,
        p_name: name.trim(),
        p_tips: Object.entries(tips).map(([m, s]) => ({ m, h: s.home, a: s.away })),
      })
      localStorage.setItem(LAST_NAME, name.trim())
      setDone({ saved: a.saved, late: a.late.length })
    } catch (err) {
      setError(err instanceof OnlineError ? err.message : 'Abschicken hat nicht geklappt. Bitte noch einmal versuchen.')
    } finally {
      setBusy(false)
    }
  }

  if (closed) return <LinkClosed />
  if (done)
    return (
      <div role="dialog" aria-modal="true" aria-label="Fertig" className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-slate-950 p-6 text-center text-slate-100">
        <span className="text-5xl" aria-hidden="true">
          ✅
        </span>
        <p className="text-xl font-semibold">Danke – {done.saved === 1 ? 'dein Tipp ist' : `deine ${done.saved} Tipps sind`} angekommen.</p>
        {done.late > 0 && <p className="max-w-sm text-sm text-amber-200">{done.late === 1 ? 'Ein Spiel hatte' : `${done.late} Spiele hatten`} schon begonnen und {done.late === 1 ? 'wurde' : 'wurden'} nicht mehr angenommen.</p>}
        <p className="max-w-sm text-sm text-slate-400">Der Link ist jetzt verbraucht. Du kannst dieses Fenster schließen.</p>
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-4 text-sm" onClick={close}>
          Schließen
        </button>
      </div>
    )

  const days = game?.days.filter((d) => d.matches.length > 0) ?? []
  const count = Object.keys(tips).length
  const ready = name.trim() !== '' && count > 0
  const team = (id: string) => game?.teams.find((t) => t.id === id)
  return (
    <Sheet onClose={close} closeLabel="✕ Schließen" title="Expertentipp">
      {error && !game ? (
        <p className="rounded-lg bg-red-900/50 px-3 py-2 text-sm text-red-200">{error}</p>
      ) : !game || !open ? (
        <p className="text-sm text-slate-400">Wird geladen …</p>
      ) : (
        <BadgeStyleContext.Provider value={badgeLookOf(game)}>
          <h3 className="text-lg font-semibold text-white">{game.name}</h3>
          <p className="-mt-2 text-sm text-slate-400">
            Dein Tipp als Experte{game.season ? ` · ${game.season}` : ''} · Link gilt {expiryText(open.expires)}
          </p>
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            Dein Name
            <input className={inputClass} maxLength={40} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          {days.map((d) => (
            <section key={d.id} className="flex flex-col gap-2">
              <h4 className="text-sm font-semibold text-white">{d.name}</h4>
              <ul className="flex flex-col gap-2">
                {d.matches.map((m) => {
                  const locked = started(m, now)
                  const home = team(m.home)
                  const away = team(m.away)
                  return (
                    <li key={m.id} className="rounded-xl border border-l-4 border-slate-800 bg-slate-900 p-2" style={competitionColor(game, m) ? { borderLeftColor: competitionColor(game, m) } : undefined}>
                      <p className="mb-1 flex flex-wrap gap-x-2 text-xs text-slate-400">
                        <span>{kickoffText(m) || 'Termin offen'}</span>
                        {m.competition && <CompetitionChip name={competitionOf(game, m)} color={competitionColor(game, m)} />}
                        {locked && <span className="text-amber-300">schon begonnen – kein Tipp mehr</span>}
                      </p>
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
                        <span className="flex min-w-0 items-center justify-end gap-1.5 text-right">
                          <span className="truncate">{home?.name ?? '?'}</span>
                          <TeamBadge team={home} size={24} />
                        </span>
                        <ScoreInput
                          autoNext
                          label={`${home?.name} gegen ${away?.name}`}
                          value={tips[m.id]}
                          disabled={locked}
                          onChange={(s) =>
                            setTips((t) => {
                              const next = { ...t }
                              if (s) next[m.id] = s
                              else delete next[m.id]
                              return next
                            })
                          }
                        />
                        <span className="flex min-w-0 items-center gap-1.5">
                          <TeamBadge team={away} size={24} />
                          <span className="truncate">{away?.name ?? '?'}</span>
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
          {days.length === 0 && <p className="text-sm text-slate-300">Es gibt noch keine Spiele.</p>}
          {error && <p className="rounded-lg bg-red-900/50 px-3 py-2 text-sm text-red-200">{error}</p>}
          <button type="button" className="min-h-12 rounded-xl bg-emerald-600 text-base font-semibold text-white disabled:opacity-40" disabled={!ready || busy} onClick={() => void send()}>
            {busy ? 'Wird abgeschickt …' : `Abschicken (${count} ${count === 1 ? 'Tipp' : 'Tipps'})`}
          </button>
          <p className="text-xs text-slate-500">Ohne Anmeldung. Dieser Link lässt sich nur einmal abschicken – bitte erst alle Tipps eintragen. Die Mitspieler sehen deine Tipps erst nach dem Anstoß des jeweiligen Spiels.</p>
        </BadgeStyleContext.Provider>
      )}
    </Sheet>
  )
}
