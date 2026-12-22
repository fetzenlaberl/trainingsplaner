import { useCallback, useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { useTipManifest } from '../../hooks/useTipManifest'
import { useTipTitle } from '../../hooks/useTipTitle'
import { cleanCode, codeFromHash, HASH_KEY, loadJoined, memberGame, othersByMatch, othersFromData, saveJoined, standingsFromData, withJoined, type JoinedGame, type MemberState, type OtherTip, type PublicStandings } from '../../tipgame/online'
import { onlineConfig, OnlineError, rpc } from '../../tipgame/onlineApi'
import { expertDayPoints, expertNameOf } from '../../tipgame/tipExpert'
import { competitionColor, competitionOf, currentDay, jokerOf, kickoffText, matchPoints, maxMatchPoints, started, type Score, type TipGame } from '../../tipgame/tipGame'
import { quickAvailable, quickTips } from '../../tipgame/tipQuick'
import { openTips, whenText } from '../../tipgame/tipReminder'
import { inputClass } from '../ui'
import { teamPlace } from '../../tipgame/fixtures'
import { CompetitionChip, PlaceTag, ScoreInput, TeamBadge, useTables } from './TipParts'
import { badgeLookOf, BadgeStyleContext } from './badgeStyle'
import { TipOnlineRanking } from './TipOnlineRanking'
import { OPEN_EVENT } from './tipRound'
import { TipInfoBar } from './TipInfoBar'
import { LinkClosed } from './LinkClosed'

/** Per tab: this tip window came in through an invitation link. A reload must not drop the player into the main app. */
const LINK_SESSION = 'trainingsplaner.tipLinkSession'
function linkSession(): string | null {
  try {
    return sessionStorage.getItem(LINK_SESSION)
  } catch {
    return null
  }
}
function setLinkSession(value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(LINK_SESSION)
    else sessionStorage.setItem(LINK_SESSION, value)
  } catch {
    // no session storage: only the reload case is lost
  }
}


type View = { kind: 'join'; code: string } | { kind: 'round'; joined: JoinedGame }

function roundFor(game: string): View {
  const known = loadJoined().find((j) => j.game === game)
  return known ? { kind: 'round', joined: known } : { kind: 'join', code: '' }
}

function viewFor(code: string | null): View {
  const known = code ? loadJoined().find((j) => j.code === code) : undefined
  return known ? { kind: 'round', joined: known } : { kind: 'join', code: code ?? '' }
}

/** Reads a join link ("#tipprunde=CODE") from the address once and removes it. */
function takeCode(): string | null {
  const { hash, pathname, search } = window.location
  const code = codeFromHash(hash)
  if (code) window.history.replaceState(window.history.state, '', pathname + search)
  return code
}

/** Watches the address for a join link and listens for openTipRound(). */
export function TipOnlineGate() {
  const [start] = useState(() => {
    const code = takeCode()
    return code && onlineConfig() ? code : null
  })
  // After a reload of a link window the round (or the "Fertig" page) comes back instead of the main app.
  const [again] = useState(() => (start ? null : linkSession()))
  const [view, setView] = useState<View | null>(() => (start ? viewFor(start) : again !== null && again !== '' ? roundFor(again) : null))
  // Came in through the invitation link: closing ends here instead of going on into the Trainingsplaner.
  const [fromLink, setFromLink] = useState(start !== null || again !== null)
  // saves the tips still waiting in the open round (set by Round)
  const flushRef = useRef<(() => Promise<boolean>) | null>(null)
  const [closing, setClosing] = useState(false)
  const [done, setDone] = useState(again === '')
  const [reopen, setReopen] = useState<View | null>(null)
  useEffect(() => {
    const onHash = () => {
      const code = takeCode()
      if (code && onlineConfig()) {
        setView(viewFor(code))
        setFromLink(true)
        setDone(false)
      }
    }
    const onOpen = (e: Event) => {
      setView(viewFor((e as CustomEvent<string | null>).detail))
      setFromLink(false)
      setDone(false)
    }
    window.addEventListener('hashchange', onHash)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener(OPEN_EVENT, onOpen)
    }
  }, [])
  // remember the link window for reloads: '' = already finished, otherwise the game of the open round
  useEffect(() => {
    if (!fromLink) setLinkSession(null)
    else setLinkSession(done || !view ? '' : view.kind === 'round' ? view.joined.game : 'join')
  }, [fromLink, done, view])
  useTipTitle(done || view !== null)
  // A bookmark saves the address as it is now: while a round is open it carries the invitation code
  // ("#tipprunde=CODE"), so the bookmark leads straight back into the tip game, not into the app.
  const bookmarkCode = !done && view ? (view.kind === 'round' ? view.joined.code : cleanCode(view.code)) : ''
  // shortcut on the home screen: own name and start address with the code (Chrome on Android)
  useTipManifest(bookmarkCode || null)
  useEffect(() => {
    const { pathname, search, hash } = window.location
    if (bookmarkCode) {
      window.history.replaceState(window.history.state, '', `${pathname}${search}#${HASH_KEY}=${bookmarkCode}`)
    } else if (codeFromHash(hash)) {
      window.history.replaceState(window.history.state, '', pathname + search)
    }
  }, [bookmarkCode])
  /** Saves what is still open, then back to the app or – from the link – close the window if allowed. */
  async function close() {
    setClosing(true)
    const ok = (await flushRef.current?.()) ?? true
    setClosing(false)
    // saving failed: stay, so no tip is lost (the round shows the error)
    if (ok) finish()
  }

  function finish() {
    const last = view
    setView(null)
    if (!fromLink) return
    setDone(true)
    setReopen(last)
    // Browsers only let a page close a window it opened itself; otherwise the "Fertig" page stays.
    window.close()
  }
  if (done)
    return (
      <LinkClosed
        onAgain={
          reopen
            ? () => {
                setDone(false)
                setView(reopen.kind === 'round' ? { kind: 'round', joined: loadJoined().find((j) => j.game === reopen.joined.game) ?? reopen.joined } : reopen)
              }
            : undefined
        }
      />
    )
  if (!view) return null
  return (
    <Sheet onClose={() => void close()} closeLabel={closing ? 'Speichert …' : fromLink ? '✕ Schließen' : 'Schließen'} title={view.kind === 'round' ? 'Tippspiel' : '🔑 Mittippen'}>
      {view.kind === 'join' ? (
        <JoinForm initialCode={view.code} onJoined={(joined) => setView({ kind: 'round', joined })} onOpen={(joined) => setView({ kind: 'round', joined })} />
      ) : (
        <Round joined={view.joined} flushRef={flushRef} onLeave={() => setView({ kind: 'join', code: '' })} />
      )}
    </Sheet>
  )
}

export function Sheet({ title, onClose, closeLabel, children }: { title: string; onClose: () => void; closeLabel: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex flex-col bg-slate-950 text-slate-100 outline-none"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <header className="flex items-center gap-2 border-b border-slate-800 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">🎯 {title}</h2>
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm" onClick={onClose}>
          {closeLabel}
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <div className="mx-auto flex max-w-xl flex-col gap-3">{children}</div>
      </div>
    </div>
  )
}

const LAST_NAME = 'trainingsplaner.tipSlipName'

function JoinForm({ initialCode, onJoined, onOpen }: { initialCode: string; onJoined: (j: JoinedGame) => void; onOpen: (j: JoinedGame) => void }) {
  const [code, setCode] = useState(initialCode)
  const [name, setName] = useState(() => localStorage.getItem(LAST_NAME) ?? '')
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const joined = loadJoined()
  const clean = cleanCode(code)
  const ready = clean !== null && name.trim() !== '' && /^\d{4}$/.test(pin)

  async function join() {
    if (!ready || !clean) return
    setBusy(true)
    setError(null)
    try {
      const a = await rpc<{ game: string; code: string; player: string; name: string; token: string }>('tip_join', { p_code: clean, p_name: name.trim(), p_pin: pin })
      const entry: JoinedGame = { game: a.game, code: a.code, player: a.player, name: a.name, token: a.token, title: '' }
      saveJoined(withJoined(loadJoined(), entry))
      localStorage.setItem(LAST_NAME, a.name)
      onJoined(entry)
    } catch (err) {
      setError(err instanceof OnlineError ? err.message : 'Beitreten hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {joined.length > 0 && (
        <section aria-label="Meine Tipprunden" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-white">Meine Tipprunden</h3>
          {joined.map((j) => (
            <button key={j.game} type="button" className="min-h-12 rounded-xl border border-slate-700 bg-slate-900 px-3 text-left text-sm" onClick={() => onOpen(j)}>
              <span className="font-semibold text-white">{j.title || `Code ${j.code}`}</span>
              <span className="ml-2 text-slate-400">als {j.name}</span>
            </button>
          ))}
          <h3 className="mt-2 text-sm font-semibold text-white">Neue Tipprunde</h3>
        </section>
      )}
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void join()
        }}
      >
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          Code vom Spielleiter
          <input className={`${inputClass} font-mono uppercase tracking-widest`} autoCapitalize="characters" autoComplete="off" maxLength={8} placeholder="z. B. K7M2QX" value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          Dein Name (Spitzname)
          <input className={inputClass} maxLength={40} autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          PIN (4 Ziffern)
          <input
            className={`${inputClass} font-mono tracking-[0.5em]`}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        </label>
        <button type="submit" className="min-h-12 rounded-xl bg-emerald-600 text-base font-semibold text-white disabled:opacity-40" disabled={!ready || busy}>
          {busy ? 'Einen Moment …' : 'Mittippen'}
        </button>
        {error && <p className="rounded-lg bg-red-900/50 px-3 py-2 text-sm text-red-200">{error}</p>}
        <p className="text-xs text-slate-500">
          Zum ersten Mal dabei? Denk dir eine PIN aus und merk sie dir. Schon dabei, aber neues Handy? Gleicher Name, gleiche PIN. PIN vergessen? Der Spielleiter kann dich online abmelden, dann trittst du mit neuer PIN wieder bei.
        </p>
      </form>
    </>
  )
}

function nowText(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

interface Fetched {
  game: TipGame
  standings: PublicStandings | null
  others: OtherTip[]
}

async function fetchRound(joined: JoinedGame): Promise<Fetched> {
  const [state, others] = await Promise.all([
    rpc<MemberState>('tip_member_state', { p_game: joined.game, p_token: joined.token }),
    // an older server has no tip_match_tips yet: then simply no tips of the others
    rpc<unknown>('tip_match_tips', { p_game: joined.game, p_token: joined.token }).then(
      (a) => othersFromData(a, joined.player),
      () => [] as OtherTip[],
    ),
  ])
  const g = memberGame(joined.game, state)
  if (!g) throw new OnlineError('data', 'Das Tippspiel konnte nicht gelesen werden.')
  return { game: g, standings: standingsFromData(state.data?.standings), others }
}

interface Pending {
  tips: Record<string, Score | null>
  jokers: Record<string, string | null>
}

const SAVE_DELAY = 800

/** One online tip game of a fellow player: match days with the own tips, saved right away. */
function Round({ joined, flushRef, onLeave }: { joined: JoinedGame; flushRef: React.RefObject<(() => Promise<boolean>) | null>; onLeave: () => void }) {
  const [game, setGame] = useState<TipGame | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [notice, setNotice] = useState<string | null>(null)
  const [dayId, setDayId] = useState<string | null>(null)
  const [now, setNow] = useState(nowText)
  const pending = useRef<Pending>({ tips: {}, jokers: {} })
  const timer = useRef<number | undefined>(undefined)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [standings, setStandings] = useState<PublicStandings | null>(null)
  const [tab, setTab] = useState<'tips' | 'ranking'>('tips')
  const [others, setOthers] = useState<OtherTip[]>([])
  const tables = useTables()

  const show = useCallback(
    ({ game: g, standings: s, others: o }: Fetched) => {
      setGame(g)
      setStandings(s)
      setOthers(o)
      setError(null)
      setNow(nowText())
      if (g.name !== joined.title) saveJoined(loadJoined().map((j) => (j.game === joined.game ? { ...j, title: g.name } : j)))
    },
    [joined],
  )
  const fail = (err: unknown) => setError(err instanceof OnlineError ? err.message : 'Laden hat nicht geklappt.')
  const load = useCallback(() => fetchRound(joined).then(show, fail), [joined, show])

  useEffect(() => {
    let alive = true
    fetchRound(joined).then(
      (g) => alive && show(g),
      (err) => alive && fail(err),
    )
    return () => {
      alive = false
    }
  }, [joined, show])

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const batch = pending.current
    if (!Object.keys(batch.tips).length && !Object.keys(batch.jokers).length) return true
    pending.current = { tips: {}, jokers: {} }
    setSaveState('saving')
    try {
      const answer = await rpc<{ saved: number; late: string[] }>('tip_save', {
        p_game: joined.game,
        p_token: joined.token,
        p_tips: Object.entries(batch.tips).map(([m, s]) => ({ m, h: s?.home ?? null, a: s?.away ?? null })),
        p_jokers: batch.jokers,
      })
      setSaveState('saved')
      if (answer.late.length) {
        setNotice('Mindestens ein Spiel hat schon begonnen – dieser Tipp wurde nicht mehr angenommen.')
        void load()
      }
      return true
    } catch (err) {
      // keep what could not be saved for the next try
      pending.current = { tips: { ...batch.tips, ...pending.current.tips }, jokers: { ...batch.jokers, ...pending.current.jokers } }
      setSaveState('error')
      setNotice(err instanceof OnlineError ? err.message : 'Speichern hat nicht geklappt.')
      return false
    }
  }, [joined, load])

  // save what is still open when the round is closed
  useEffect(() => () => void flush(), [flush])
  useEffect(() => {
    flushRef.current = flush
    return () => {
      flushRef.current = null
    }
  }, [flush, flushRef])

  function queue(change: (p: Pending) => void) {
    change(pending.current)
    setSaveState('saving')
    setNotice(null)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), SAVE_DELAY)
  }

  function setTip(matchId: string, score: Score | null) {
    if (!game) return
    const tips = { ...game.tips }
    if (score) tips[matchId] = { [joined.player]: score }
    else delete tips[matchId]
    setGame({ ...game, tips })
    queue((p) => (p.tips[matchId] = score))
  }

  /** "Quicktipp": random tips for the open matches of the day without a tip (one batch, saved like normal tips). */
  function quickTip(day: TipGame['days'][number]) {
    if (!game) return
    const t = quickTips(game, day, joined.player, nowText())
    const ids = Object.keys(t)
    if (!ids.length) {
      setNotice('Keine offenen Spiele ohne Tipp.')
      return
    }
    const tips = { ...game.tips }
    for (const id of ids) tips[id] = { [joined.player]: t[id] }
    setGame({ ...game, tips })
    queue((p) => {
      for (const id of ids) p.tips[id] = t[id]
    })
    setNotice(`🎲 Quicktipp: ${ids.length} Spiele getippt – du kannst sie noch ändern.`)
  }

  function setJoker(day: string, matchId: string | null) {
    if (!game) return
    const jokers = { ...(game.jokers ?? {}) }
    if (matchId) jokers[day] = { [joined.player]: matchId }
    else delete jokers[day]
    setGame({ ...game, jokers })
    queue((p) => (p.jokers[day] = matchId))
  }

  function leave() {
    saveJoined(loadJoined().filter((j) => j.game !== joined.game))
    onLeave()
  }

  if (error)
    return (
      <div className="flex flex-col gap-3">
        <p className="rounded-lg bg-red-900/50 px-3 py-2 text-sm text-red-200">{error}</p>
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm" onClick={() => void load()}>
          Noch einmal versuchen
        </button>
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm" onClick={leave}>
          Neu beitreten (Name und PIN)
        </button>
      </div>
    )
  if (!game) return <p className="text-sm text-slate-400">Wird geladen …</p>

  const days = game.days.filter((d) => d.matches.length > 0)
  const day = days.find((d) => d.id === dayId) ?? (currentDay({ ...game, days }))
  const index = day ? days.indexOf(day) : -1
  const joker = day ? jokerOf(game, day.id, joined.player) : undefined
  const jokerLocked = !!joker && day?.matches.some((m) => m.id === joker && started(m, now))
  const tipped = day ? day.matches.filter((m) => game.tips[m.id]?.[joined.player]).length : 0
  const points = day
    ? day.matches.reduce((sum, m) => {
        const tip = game.tips[m.id]?.[joined.player]
        return tip && m.result ? sum + matchPoints(game, day.id, m.id, joined.player, tip, m.result).points : sum
      }, 0)
    : 0
  const team = (id: string) => game.teams.find((t) => t.id === id)
  const othersBy = othersByMatch(others)
  const open = openTips(game, joined.player, now)
  const today = now.slice(0, 10)
  const expertPoints = day && game.expert ? expertDayPoints(game, day) : null

  return (
    <BadgeStyleContext.Provider value={badgeLookOf(game)}>
      <h3 className="text-lg font-semibold text-white">{game.name}</h3>
      <p className="-mt-2 text-sm text-slate-400">
        Du tippst als <span className="font-semibold text-white">{joined.name}</span>
        {game.season ? ` · ${game.season}` : ''}
        <span className="ml-2 text-xs" role="status">
          {saveState === 'saving' ? 'speichert …' : saveState === 'saved' ? '✓ gespeichert' : saveState === 'error' ? '⚠ nicht gespeichert' : ''}
        </span>
      </p>
      <TipInfoBar game={{ ...game, id: joined.game }} />
      {notice && <p className="rounded-lg bg-amber-900/40 px-3 py-2 text-sm text-amber-100">{notice}</p>}
      {open.matches.length > 0 && (
        <p role="status" className="rounded-lg border border-amber-700/60 bg-amber-950/40 px-3 py-2 text-sm text-amber-100">
          ⏰ Noch nicht getippt: {open.matches.length} {open.matches.length === 1 ? 'Spiel' : 'Spiele'}
          {open.next && ` – das nächste ${whenText(open.next, today)} (${team(open.next.home)?.name ?? '?'} – ${team(open.next.away)?.name ?? '?'})`}
          {tab === 'tips' && day && !day.matches.some((m) => open.matches.includes(m)) && (
            <button type="button" className="ml-2 underline" onClick={() => open.next && setDayId(days.find((d) => d.matches.includes(open.next!))?.id ?? null)}>
              anzeigen
            </button>
          )}
        </p>
      )}
      <div role="tablist" aria-label="Ansicht" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900 p-1">
        {(
          [
            ['tips', '✏️ Tippen'],
            ['ranking', '🏆 Rangliste'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`min-h-10 rounded-lg text-sm ${tab === id ? 'bg-slate-700 font-semibold text-white' : 'text-slate-300'}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'ranking' ? (
        <TipOnlineRanking standings={standings} me={joined.player} />
      ) : !day ? (
        <p className="text-sm text-slate-300">Noch keine Spiele – der Spielleiter trägt sie ein. Schau später wieder vorbei.</p>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Voriger Spieltag" className="min-h-11 min-w-11 rounded-lg bg-slate-800 disabled:opacity-30" disabled={index <= 0} onClick={() => setDayId(days[index - 1].id)}>
              ‹
            </button>
            <div className="min-w-0 flex-1 text-center">
              <p className="truncate font-semibold text-white">{day.name}</p>
              <p className="text-xs text-slate-400">
                {tipped} von {day.matches.length} getippt
                {day.matches.some((m) => m.result) ? ` · ${points} Punkte` : ''}
              </p>
              {game.expert && expertPoints !== null && day.matches.some((m) => m.result && game.tips[m.id]?.[joined.player]) && (
                <p className="text-xs text-amber-200">
                  🎓 Du {points} : {expertPoints} {expertNameOf(game, day)}
                  {points > expertPoints ? ' – geschlagen! ✅' : points === expertPoints ? ' – gleichauf 🤝' : ''}
                </p>
              )}
            </div>
            <button type="button" aria-label="Nächster Spieltag" className="min-h-11 min-w-11 rounded-lg bg-slate-800 disabled:opacity-30" disabled={index >= days.length - 1} onClick={() => setDayId(days[index + 1].id)}>
              ›
            </button>
          </div>
          {quickAvailable(game, day.id) && day.matches.some((m) => !game.tips[m.id]?.[joined.player] && !started(m, now)) && (
            <button type="button" className="min-h-11 rounded-xl bg-slate-800 text-sm font-semibold text-white hover:bg-slate-700" onClick={() => quickTip(day)} title="Alle offenen Spiele zufällig tippen">
              🎲 Quicktipp (offene Spiele zufällig tippen)
            </button>
          )}
          <ul className="flex flex-col gap-2">
            {day.matches.map((m) => {
              const locked = started(m, now)
              const tip = game.tips[m.id]?.[joined.player]
              const p = tip && m.result ? matchPoints(game, day.id, m.id, joined.player, tip, m.result) : null
              const home = team(m.home)
              const away = team(m.away)
              return (
                <li key={m.id} className="rounded-xl border border-l-4 border-slate-800 bg-slate-900 p-2" style={competitionColor(game, m) ? { borderLeftColor: competitionColor(game, m) } : undefined}>
                  <p className="mb-1 flex flex-wrap gap-x-2 text-xs text-slate-400">
                    <span>{kickoffText(m) || 'Termin offen'}</span>
                    {m.competition && <CompetitionChip name={competitionOf(game, m)} color={competitionColor(game, m)} />}
                    {locked && !m.result && <span className="text-amber-300">läuft – Tipp gesperrt</span>}
                    {m.result && (
                      <span className="text-slate-200">
                        Ergebnis {m.result.home}:{m.result.away}
                        {p && <span className={p.exact ? 'ml-1 text-emerald-300' : p.tendency ? 'ml-1 text-emerald-200' : 'ml-1'}> · {p.points} P.</span>}
                      </span>
                    )}
                    {game.expert?.tips[m.id] && (
                      <span className="text-amber-200">
                        🎓 {expertNameOf(game, day)}: {game.expert.tips[m.id].home}:{game.expert.tips[m.id].away}
                      </span>
                    )}
                  </p>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
                    <span className="flex min-w-0 items-center justify-end gap-1.5 text-right">
                      <PlaceTag place={teamPlace(tables, home, competitionOf(game, m))} />
                      <span className="truncate">{home?.name ?? '?'}</span>
                      <TeamBadge team={home} size={24} />
                    </span>
                    <ScoreInput autoNext label={`${home?.name} gegen ${away?.name}`} value={tip} disabled={locked} onChange={(s) => setTip(m.id, s)} />
                    <span className="flex min-w-0 items-center gap-1.5">
                      <TeamBadge team={away} size={24} />
                      <span className="truncate">{away?.name ?? '?'}</span>
                      <PlaceTag place={teamPlace(tables, away, competitionOf(game, m))} />
                    </span>
                  </div>
                  {locked && othersBy[m.id] && (
                    <details className="mt-2 text-sm">
                      <summary className="min-h-9 cursor-pointer py-1 text-slate-300">👥 Tipps der anderen ({othersBy[m.id].length})</summary>
                      <ul className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5">
                        {othersBy[m.id].map((o) => {
                          const pts = m.result ? matchPoints(game, day.id, m.id, o.p, { home: o.h, away: o.a }, m.result) : null
                          return (
                            <li key={o.p} className="flex justify-between gap-2">
                              <span className="truncate text-slate-300">{o.n}</span>
                              <span className={pts?.exact ? 'font-semibold text-emerald-300' : pts?.tendency ? 'text-emerald-200' : 'text-slate-100'}>
                                {o.h}:{o.a}
                                {pts ? ` · ${pts.points}` : ''}
                              </span>
                            </li>
                          )
                        })}
                      </ul>
                    </details>
                  )}
                  {game.jokerOn && (
                    <button
                      type="button"
                      aria-pressed={joker === m.id}
                      disabled={locked || jokerLocked}
                      onClick={() => setJoker(day.id, joker === m.id ? null : m.id)}
                      className={`mt-1 min-h-9 rounded-full px-3 text-xs disabled:opacity-50 ${joker === m.id ? 'bg-amber-500 font-semibold text-slate-950' : 'bg-slate-800 text-slate-300'}`}
                    >
                      🃏 {joker === m.id ? 'Joker – zählt doppelt' : 'Joker hier setzen'}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
      <p className="text-xs text-slate-500">
        Jeder Tipp wird sofort gespeichert und kann bis zum Anstoß geändert werden. Punkte: richtige Tendenz {game.rules.tendency}
        {game.rules.homeGoals ? `, Heimtore +${game.rules.homeGoals}` : ''}
        {game.rules.awayGoals ? `, Gasttore +${game.rules.awayGoals}` : ''}
        {game.rules.difference ? `, Tordifferenz +${game.rules.difference}` : ''} (höchstens {maxMatchPoints(game.rules)} je Spiel){game.jokerOn ? '; dein 🃏 Joker zählt je Spieltag bei einem Spiel doppelt' : ''}.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm" onClick={() => void flush().then(load)}>
          🔄 Aktualisieren
        </button>
        {!confirmLeave ? (
          <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm text-slate-300" onClick={() => setConfirmLeave(true)}>
            Auf diesem Gerät abmelden …
          </button>
        ) : (
          <button type="button" className="min-h-11 rounded-lg bg-red-800 px-3 text-sm" onClick={leave}>
            Wirklich abmelden (mit Name und PIN wieder rein)
          </button>
        )}
      </div>
    </BadgeStyleContext.Provider>
  )
}
