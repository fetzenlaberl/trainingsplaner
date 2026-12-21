import { useCallback, useEffect, useRef, useState } from 'react'
import { applyExpertPull, type ExpertPull } from '../../tipgame/expertLink'
import { applyPull, publicGameData, type OwnerPull, type PullSummary } from '../../tipgame/online'
import { onlineConfig, OnlineError, rpc, serverFeatures } from '../../tipgame/onlineApi'
import type { TipGame } from '../../tipgame/tipGame'

export interface OnlineStatus {
  busy: boolean
  /** Time of the last successful exchange */
  at: number | null
  error: string | null
  /** What the last fetch brought */
  last: PullSummary | null
  /** The tips sent over an expert link could not be fetched (shown next to the status) */
  expertError?: string
  /** The game has an expert but the server is too old to hide his tips: they are not sent */
  expertWaiting?: boolean
}

const PULL_EVERY = 60_000
const PUBLISH_DELAY = 1500

/**
 * Keeps an online tip game in step: sends the game (without tips) a moment after each change and
 * fetches new members and tips when the game is opened, every minute while the page is visible and
 * on demand. Fetched changes go to `onPulled` (saved without an undo step).
 */
export function useTipOnlineSync(game: TipGame | null, onPulled: (next: TipGame) => void) {
  const [status, setStatus] = useState<OnlineStatus>({ busy: false, at: null, error: null, last: null })
  const online = game?.online && onlineConfig() ? game.online : null
  const published = useRef(new Map<string, string>())
  // newest fetch time per online game; only saved with the game when something new came
  // (only valid while the game is the one saved by that fetch: if Drive replaced it, the time is stale)
  const sinceOf = useRef(new Map<string, { at: string; updatedAt: number }>())
  const latest = useRef(game)
  // the expert fetch failed (e.g. expertenlink.sql not run yet): ask again only after a while
  const expertRetryAt = useRef(0)
  // server time up to which the expert-link tips were fetched in this session, per online game
  const expertSince = useRef(new Map<string, string>())
  const pulledRef = useRef(onPulled)
  useEffect(() => {
    latest.current = game
    pulledRef.current = onPulled
  })

  const pull = useCallback(async () => {
    const g = latest.current
    if (!g?.online || !onlineConfig()) return
    setStatus((s) => ({ ...s, busy: true }))
    try {
      // a few seconds overlap: changes saved while the last fetch ran are not missed
      const mem = sinceOf.current.get(g.online.id)
      const known = [g.online.since, mem && mem.updatedAt === g.updatedAt ? mem.at : undefined].filter((s): s is string => !!s).sort().at(-1)
      const since = known ? new Date(Date.parse(known) - 5000).toISOString() : null
      const answer = await rpc<OwnerPull>('tip_owner_pull', { p_game: g.online.id, p_key: g.online.key, p_since: since })
      const now = latest.current
      if (!now || now.id !== g.id || !now.online) return
      const pulled = applyPull(now, answer, Date.now())
      let next = pulled.game
      const summary: PullSummary = pulled.summary
      // Tips the expert sent over his own link (older servers do not know the function: skipped).
      // Own "since", moved on only after a successful fetch: not tied to the players' fetch above, so a
      // link tip is not lost when that one moved on without it (or the function was not there yet).
      let expertError: string | undefined
      if (Date.now() >= expertRetryAt.current) {
        try {
          const ek = [next.expert?.fetched, expertSince.current.get(g.online.id)].filter((s): s is string => !!s).sort().at(-1)
          const eSince = ek ? new Date(Date.parse(ek) - 5000).toISOString() : null
          const sent = await rpc<ExpertPull>('tip_expert_pull', { p_game: g.online.id, p_key: g.online.key, p_since: eSince })
          const merged = applyExpertPull(next, sent, Date.now(), typeof answer.now === 'string' ? answer.now : undefined)
          next = merged.game
          if (typeof answer.now === 'string') expertSince.current.set(g.online.id, answer.now)
          if (merged.changed) {
            summary.expertTips = merged.changed
            summary.expertName = merged.name ?? next.expert?.name
          }
        } catch {
          expertRetryAt.current = Date.now() + 5 * 60_000
          expertError = 'Tipps vom Expertenlink konnten nicht geholt werden.'
        }
      }
      if (typeof answer.now === 'string' && !summary.skipped) sinceOf.current.set(g.online.id, { at: answer.now, updatedAt: next.updatedAt })
      // save only when something is new (every save also travels through the Google Drive sync)
      if (next.updatedAt !== now.updatedAt) pulledRef.current(next)
      setStatus({ busy: false, at: Date.now(), error: null, ...(expertError ? { expertError } : {}), last: summary.newPlayers.length || summary.tips || summary.expertTips ? summary : null })
    } catch (err) {
      setStatus((s) => ({ ...s, busy: false, error: err instanceof OnlineError ? err.message : 'Abgleich hat nicht geklappt.' }))
    }
  }, [])

  // fetch when the game is opened and every minute while visible
  const onlineId = online?.id
  useEffect(() => {
    if (!onlineId) return
    void pull()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void pull()
    }, PULL_EVERY)
    const onVisible = () => document.visibilityState === 'visible' && void pull()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [onlineId, pull])

  // the expert's tips only go online when the server hides them until kick-off
  const [expertOk, setExpertOk] = useState<boolean | null>(null)
  const wantsExpert = !!online && !!game?.expert
  useEffect(() => {
    if (!wantsExpert) return
    let live = true
    void serverFeatures().then((f) => live && setExpertOk(f.expert))
    return () => {
      live = false
    }
  }, [wantsExpert])

  // send the game a moment after a change of matches, teams, players or rules
  const data = online && game ? JSON.stringify(publicGameData(game, expertOk === true)) : null
  const onlineKey = online?.key
  useEffect(() => {
    if (!onlineId || !onlineKey || data === null) return
    // the first time in this session the game is sent once, so the server has the current state
    if (published.current.get(onlineId) === data) return
    const timer = window.setTimeout(() => {
      rpc('tip_publish', { p_data: JSON.parse(data), p_game: onlineId, p_key: onlineKey }).then(
        () => {
          published.current.set(onlineId, data)
          setStatus((s) => ({ ...s, at: Date.now(), error: null }))
        },
        (err) => setStatus((s) => ({ ...s, error: err instanceof OnlineError ? err.message : 'Senden hat nicht geklappt.' })),
      )
    }, PUBLISH_DELAY)
    return () => window.clearTimeout(timer)
  }, [onlineId, onlineKey, data])

  /** Remember what was just sent when the game is put online. */
  const markPublished = useCallback((g: TipGame) => {
    if (g.online) published.current.set(g.online.id, JSON.stringify(publicGameData(g)))
  }, [])

  return { status: wantsExpert && expertOk === false ? { ...status, expertWaiting: true } : status, pull, markPublished }
}
