import { useEffect, useState } from 'react'
import { listEntries } from '../../library/libraryDb'
import { playsFor, type PlayRef } from '../../library/setPieces'
import { ratingsNow } from '../../teams/matchRating'
import type { Position } from '../../teams/team'
import { RatingChip } from './MatchRatingTable'
import type { Match } from '../../teams/match'
import { livePhase, pitchLineup } from '../../teams/liveMatch'
import type { MatchTag, TagDirection, TagSide } from '../../teams/matchTagData'
import { screenDirection, toStored, type PitchPoint } from '../../teams/tagPitch'
import { TagPitch } from './TagPitch'
import { PLACE_NOTES, parseAlternatives } from '../../teams/tagVoice'
import { VoiceBar } from './VoiceBar'
import { visibleActions, type TagActionSet } from '../../teams/tagActionSet'
import { TagActionSetEditor } from './TagActionSetEditor'
import {
  addTag,
  canChangeMode,
  canTag,
  createTag,
  isGoalTag,
  OPPONENT_TEAM,
  sortedOpponents,
  tagCounts,
  tagStamp,
  tagToastText,
  tagWho,
  type TagStamp,
} from '../../teams/matchTags'
import { splitButtons, TAG_ACTIONS, tagLabel, type TagActionDef, type TagQuality } from '../../teams/tagActions'
import { ChoiceSheet, Sheet, type ToastData } from './Sheet'
import { OpponentPlayersEditor } from './OpponentPlayersEditor'
import { TagListSheet } from './TagListSheet'
import { canHaveAssistPlace, canHaveGoalZone } from '../../teams/tagGoal'
import type { GoalZone } from '../../teams/matchTagData'
import { GoalZonePicker } from './GoalZonePicker'
import { buzz, loadTagSettings, saveTagSettings, type TagSettings } from './tagSettings'

interface Who {
  side: TagSide
  playerId: string | null
}

/** An action on its way to a tag: waiting for "Wir / Gegner", the result or the player. */
interface Flow {
  action: TagActionDef
  stamp: TagStamp
  result?: string
  who?: Who
  /** Direction chosen in this flow (before the match has it) */
  direction?: TagDirection
  /** Note given with a voice/text command ("Strafraum") */
  note?: string
  /** Way a set piece is taken */
  variant?: string
  /** Play of the set-piece library (null = none chosen on purpose) */
  play?: PlayRef | null
  /** The tag waiting for goal details (shot on target or goal) */
  draft?: MatchTag
  step: 'side' | 'result' | 'player' | 'variant' | 'play' | 'direction' | 'place' | 'goalZone' | 'assistPlace'
}

const QUALITY_BORDER: Record<TagQuality, string> = {
  good: 'border-emerald-500',
  bad: 'border-red-500',
  neutral: 'border-slate-500',
}

/** Time of a tap (outside the component, so the linter sees it is only used in event handlers) */
const clock = () => Date.now()

/** "Ohne Angabe" in the variant question */
const NO_VARIANT = '-'

const sameWho = (a: Who | null, b: Who) => !!a && a.side === b.side && a.playerId === b.playerId

/** One button per result for actions with up to two results, otherwise one button for the action. */
const buttonsFor = (actions: TagActionDef[]) => actions.flatMap((action) =>
  splitButtons(action)
    ? action.results.map((r) => ({ key: `${action.id}-${r.id}`, action, result: r.id as string | undefined, label: tagLabel(action.id, r.id), quality: r.quality }))
    : [{ key: action.id, action, result: undefined as string | undefined, label: `${action.label} …`, quality: 'neutral' as TagQuality }],
)

interface Props {
  match: Match
  onChange: (change: Partial<Match>) => void
  /** A shot that is a goal: the live view asks for the assist and saves goal and tag together */
  onGoalTag: (tag: MatchTag) => void
  /** Takes a tag back (works on the latest state of the match) */
  undoTag: (id: string) => void
  notify: (toast: Omit<ToastData, 'id'>) => void
  /** Back to the match view (cancelling the first question) */
  onLeave: () => void
  /** Own goalkeepers (squad position TW), for "T"/"Torwart" in commands */
  keeperIds?: string[]
  actionSet?: TagActionSet
  onActionSetChange?: (set: TagActionSet | null) => void
  teamName?: string
  /** Entering afterwards: this minute and half instead of the live clock, all players of the report as tiles */
  manualStamp?: TagStamp
  /** Positions per squad player id: shows the live rating on the own tiles (missing = no rating) */
  positions?: Record<string, Position | null>
}

/** "Analyse" in the live match: players on the pitch as tiles, action buttons below, no scrolling on the phone. */
export function TaggingView({ match, onChange, onGoalTag, undoTag, notify, onLeave, keeperIds = [], actionSet, onActionSetChange, teamName, manualStamp, positions }: Props) {
  const buttons = buttonsFor(visibleActions(actionSet))
  const [settings, setSettings] = useState<TagSettings>(loadTagSettings)
  const [selected, setSelected] = useState<Who | null>(null)
  const [flow, setFlow] = useState<Flow | null>(null)
  const [sheet, setSheet] = useState<'list' | 'settings' | 'opponents' | null>(null)
  const [viewSide, setViewSide] = useState<TagSide>('own')
  /** The question for the direction at kick-off was put aside (asked again with the first place) */
  const [directionLater, setDirectionLater] = useState(false)
  const [voice, setVoice] = useState(false)
  /** Plays of the set-piece library (only read, for "which play was it?") */
  const [libraryEntries, setLibraryEntries] = useState<Parameters<typeof playsFor>[0]>([])
  useEffect(() => {
    let cancelled = false
    listEntries().then(
      (list) => {
        if (!cancelled) setLibraryEntries(list)
      },
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [])
  const allowed = manualStamp !== undefined || canTag(match)
  const scouting = match.tagMode === 'scouting'
  // Afterwards every player of the report can be tagged (starters first, then the bench).
  const lineup = manualStamp
    ? { ...pitchLineup(match), onPitch: [...match.players.filter((p) => p.role === 'starter'), ...match.players.filter((p) => p.role !== 'starter')] }
    : pitchLineup(match)
  const stampAt = (at: number) => manualStamp ?? tagStamp(match, at)
  const counts = tagCounts(match.tags ?? [])
  const opponents = sortedOpponents(match.opponentPlayers ?? [])
  const taggedOpponents = new Set((match.tags ?? []).filter((t) => t.side === 'opponent' && t.playerId).map((t) => t.playerId!))

  function changeSettings(next: TagSettings) {
    setSettings(next)
    saveTagSettings(next)
  }

  /** Last step before saving: the place, when "📍 Ort" is on and a place is useful for the action. */
  function commit(who: Who, action: TagActionDef, result: string, stamp: TagStamp, note?: string, variant?: string, play?: PlayRef | null) {
    // Set pieces ask how they were taken and which play it was (both can be skipped), before the place.
    if (action.variants && variant === undefined) {
      setFlow({ action, stamp, result, who, note, step: 'variant' })
      return
    }
    if (play === undefined && who.side === 'own' && playsFor(libraryEntries, action.id).length > 0) {
      setFlow({ action, stamp, result, who, note, variant, step: 'play' })
      return
    }
    if (settings.askPlace && (action.location || settings.placeAlways)) {
      setFlow({ action, stamp, result, who, note, variant, play, step: match.tagDirection ? 'place' : 'direction' })
      return
    }
    save(who, action, result, stamp, null, note, variant, play)
  }

  function save(who: Who, action: TagActionDef, result: string, stamp: TagStamp, place: PitchPoint | null, note?: string, variant?: string, play?: PlayRef | null) {
    const tag = { ...createTag(stamp, who.side, who.playerId, action.id, result, Date.now()), ...(place ?? {}), ...(note ? { note } : {}), ...(variant && variant !== NO_VARIANT ? { variant } : {}), ...(play ? { playId: play.id, playTitle: play.title } : {}) }
    if (settings.goalDetails && canHaveGoalZone(tag)) {
      setFlow({ action, stamp, result, who, draft: tag, step: 'goalZone' })
      return
    }
    finish(tag)
  }

  /** Saves a finished tag (a goal together with its goal event). */
  function finish(tag: MatchTag) {
    setFlow(null)
    if (!settings.keepPlayer) setSelected(null)
    buzz()
    if (isGoalTag(tag)) {
      onGoalTag(tag)
      return
    }
    onChange(addTag(match, tag))
    notify({ text: tagToastText(match, tag), undo: () => undoTag(tag.id) })
  }

  /** Goal zone chosen (or skipped); an own goal then asks where the assist came from. */
  function chooseGoalZone(zone: GoalZone | null) {
    if (!flow?.draft) return
    const draft = zone ? { ...flow.draft, goalZone: zone } : flow.draft
    if (canHaveAssistPlace(draft)) setFlow({ ...flow, draft, step: match.tagDirection ? 'assistPlace' : 'direction' })
    else finish(draft)
  }

  /** A typed or spoken command: saved at once (or after the place), always with a toast and undo. */
  function runCommand(texts: string[], at: number) {
    const stamp = stampAt(at)
    if (!allowed || !stamp) {
      notify({ text: 'Taggen startet mit dem Anpfiff.' })
      return
    }
    const r = parseAlternatives(texts, {
      onPitch: lineup.onPitch.map((p) => ({ id: p.playerId, number: p.number })),
      keeperIds,
      scouting,
      opponents: opponents.map((p) => ({ id: p.id, number: p.number })),
    })
    if (!r.ok) {
      buzz()
      notify({ text: `🎙 ${r.error}` })
      return
    }
    const { command } = r
    const action = TAG_ACTIONS.find((a) => a.id === command.action)!
    setFlow(null)
    commit({ side: command.side, playerId: command.playerId }, action, command.result, stamp, command.place ? PLACE_NOTES[command.place] : undefined, command.variant ?? (action.variants ? NO_VARIANT : undefined), null)
  }

  function tapAction(action: TagActionDef, result: string | undefined) {
    const stamp = stampAt(clock())
    if (!allowed || !stamp) {
      notify({ text: 'Taggen startet mit dem Anpfiff.' })
      return
    }
    if (action.teamOnly) {
      // Team actions always ask whose action it was – never silently "Wir".
      setFlow({ action, stamp, result, step: 'side' })
      return
    }
    const direct = settings.order === 'playerFirst' || (settings.keepPlayer && selected)
    if (direct) {
      if (!selected) {
        notify({ text: 'Zuerst einen Spieler antippen.' })
        return
      }
      if (result) commit(selected, action, result, stamp)
      else setFlow({ action, stamp, who: selected, step: 'result' })
      return
    }
    setFlow({ action, stamp, result, step: result ? 'player' : 'result' })
  }

  function tapTile(who: Who) {
    if (flow?.step === 'player' && flow.result) {
      commit(who, flow.action, flow.result, flow.stamp)
      return
    }
    if (settings.order === 'playerFirst' || settings.keepPlayer) setSelected(sameWho(selected, who) ? null : who)
    else notify({ text: 'Zuerst eine Aktion antippen.' })
  }

  function chooseResult(result: string) {
    if (!flow) return
    if (flow.who) commit(flow.who, flow.action, result, flow.stamp)
    else setFlow({ ...flow, result, step: 'player' })
  }

  function chooseSide(side: TagSide) {
    if (!flow) return
    const who = { side, playerId: null }
    if (flow.result) commit(who, flow.action, flow.result, flow.stamp)
    else setFlow({ ...flow, who, step: 'result' })
  }

  function chooseDirection(direction: TagDirection) {
    onChange({ tagDirection: direction })
    if (flow?.step === 'direction') setFlow({ ...flow, direction, step: flow.draft ? 'assistPlace' : 'place' })
  }

  const hint = !allowed
    ? 'Taggen startet mit dem Anpfiff.'
    : flow?.step === 'player'
      ? `${tagLabel(flow.action.id, flow.result ?? '')} → Spieler antippen`
      : selected
        ? `${tagWho(match, selected)} gewählt → Aktion antippen`
        : settings.order === 'playerFirst'
          ? 'Spieler antippen, dann Aktion'
          : 'Aktion antippen, dann Spieler'

  const liveRatings = positions && !scouting ? new Map(ratingsNow(match, positions, Date.now()).map((r) => [r.playerId, r.rating])) : null
  const ownTiles = lineup.onPitch.map((p) => ({
    who: { side: 'own' as const, playerId: p.playerId },
    number: p.number || '–',
    name: p.name,
    count: counts.get(p.playerId) ?? 0,
    rating: liveRatings?.get(p.playerId),
  }))
  const opponentTeamTile = { who: { side: 'opponent' as const, playerId: null }, number: scouting ? '?' : 'Gegner', name: scouting ? 'unbekannt' : '', count: counts.get(OPPONENT_TEAM) ?? 0 }
  const tiles =
    scouting && viewSide === 'opponent'
      ? [...opponents.map((p) => ({ who: { side: 'opponent' as const, playerId: p.id }, number: p.number, name: p.name ?? '', count: counts.get(p.id) ?? 0 })), opponentTeamTile]
      : scouting
        ? ownTiles
        : [...ownTiles, opponentTeamTile]

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 px-3 py-1.5">
        {scouting && (
          <div role="group" aria-label="Mannschaft" className="flex rounded-lg bg-slate-800 p-0.5">
            {(['own', 'opponent'] as const).map((side) => (
              <button
                key={side}
                type="button"
                aria-pressed={viewSide === side}
                onClick={() => setViewSide(side)}
                className={`min-h-9 rounded-md px-3 text-sm font-semibold ${viewSide === side ? 'bg-emerald-600' : 'text-slate-300'}`}
              >
                {side === 'own' ? 'Wir' : 'Gegner'}
              </button>
            ))}
          </div>
        )}
        <p className={`min-w-0 flex-1 truncate text-sm ${flow?.step === 'player' ? 'font-semibold text-amber-300' : 'text-slate-400'}`}>{hint}</p>
        {flow?.step === 'player' && (
          <button type="button" className="min-h-9 rounded-lg bg-slate-800 px-2 text-sm" onClick={() => setFlow(null)}>
            ✕
          </button>
        )}
        <button
          type="button"
          aria-pressed={voice}
          aria-label="Befehle (Sprache oder Text)"
          title="Befehle sprechen oder eintippen, z. B. „10 Pass plus“"
          onClick={() => setVoice(!voice)}
          className={`min-h-9 rounded-lg px-2.5 text-sm ${voice ? 'bg-emerald-600' : 'bg-slate-800'}`}
        >
          🎙
        </button>
        <button
          type="button"
          aria-pressed={settings.askPlace}
          title="Nach dem Ort auf dem Feld fragen"
          onClick={() => changeSettings({ ...settings, askPlace: !settings.askPlace })}
          className={`min-h-9 rounded-lg px-2.5 text-sm font-semibold ${settings.askPlace ? 'bg-emerald-600' : 'bg-slate-800 text-slate-300'}`}
        >
          📍 Ort
        </button>
        <button type="button" className="min-h-9 rounded-lg bg-slate-800 px-3 text-sm font-semibold" onClick={() => setSheet('list')}>
          Liste ({match.tags?.length ?? 0})
        </button>
        <button type="button" className="min-h-9 rounded-lg bg-slate-800 px-3 text-sm" aria-label="Einstellungen zum Taggen" onClick={() => setSheet('settings')}>
          ⚙
        </button>
      </div>
      {voice && (
        <VoiceBar
          continuous={settings.voiceContinuous}
          onCommand={runCommand}
          onError={(text) => notify({ text: `🎙 ${text}` })}
          onClose={() => setVoice(false)}
        />
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-2">
        {tiles.length === 0 && (
          <p className="py-4 text-sm text-slate-400">
            {scouting && viewSide === 'opponent' ? 'Noch keine Gegnerspieler.' : 'Niemand auf dem Feld – im Spielbericht unter „Bearbeiten“ die Startelf wählen.'}
          </p>
        )}
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {tiles.map((t) => {
            const active = sameWho(selected, t.who)
            return (
              <button
                key={`${t.who.side}-${t.who.playerId ?? 'team'}`}
                type="button"
                aria-pressed={active}
                onClick={() => tapTile(t.who)}
                className={`relative flex min-h-14 flex-col items-center justify-center rounded-xl border-2 px-1 ${
                  active ? 'border-amber-400 bg-amber-500/20' : t.who.side === 'opponent' ? 'border-transparent bg-red-950/60' : 'border-transparent bg-slate-800'
                } ${flow?.step === 'player' ? 'ring-1 ring-amber-400/50' : ''}`}
              >
                <span className={`font-black tabular-nums ${t.number.length > 3 ? 'text-base' : 'text-2xl'}`}>{t.number}</span>
                {t.name && <span className="w-full truncate text-center text-[11px] text-slate-400">{t.name}</span>}
                {'rating' in t && typeof t.rating === 'number' && (
                  <span className="absolute top-0.5 left-1">
                    <RatingChip rating={t.rating} small />
                  </span>
                )}
                {t.count > 0 && (
                  <span className="absolute top-0.5 right-1 rounded-full bg-slate-600 px-1.5 text-[10px] font-bold tabular-nums">{t.count}</span>
                )}
              </button>
            )
          })}
          {scouting && viewSide === 'opponent' && (
            <button
              type="button"
              onClick={() => setSheet('opponents')}
              className="min-h-14 rounded-xl border border-dashed border-slate-600 text-xs text-slate-300"
            >
              Spieler bearbeiten
            </button>
          )}
        </div>
      </div>

      <section aria-label="Aktionen" className="grid shrink-0 grid-cols-3 gap-1.5 border-t border-slate-800 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:grid-cols-5">
        {buttons.map((b) => (
          <button
            key={b.key}
            type="button"
            onClick={() => tapAction(b.action, b.result)}
            className={`min-h-14 rounded-xl border-2 bg-slate-900 px-1 text-sm leading-tight font-bold ${QUALITY_BORDER[b.quality]} ${allowed ? 'active:bg-slate-700' : 'opacity-40'}`}
          >
            {b.label}
          </button>
        ))}
      </section>

      {flow?.step === 'side' && (
        <ChoiceSheet
          title={`${flow.action.label}: wer?`}
          subtitle={flow.stamp.minute ? `${flow.stamp.minute}′` : undefined}
          onCancel={() => setFlow(null)}
          options={[
            { label: 'Wir', onClick: () => chooseSide('own'), className: 'bg-emerald-700 hover:bg-emerald-600' },
            { label: 'Gegner', onClick: () => chooseSide('opponent'), className: 'bg-red-800 hover:bg-red-700' },
          ]}
        />
      )}
      {flow?.step === 'result' && (
        <ChoiceSheet
          title={`${flow.who ? `${tagWho(match, flow.who)} · ` : ''}${flow.action.label}`}
          subtitle={flow.stamp.minute ? `${flow.stamp.minute}′` : undefined}
          onCancel={() => setFlow(null)}
          options={flow.action.results.map((r) => ({
            label: r.label || flow.action.label,
            onClick: () => chooseResult(r.id),
            className: `border-2 bg-slate-800 hover:bg-slate-700 ${QUALITY_BORDER[r.quality]}`,
          }))}
        />
      )}
      {(flow?.step === 'direction' ||
        (!flow && !sheet && settings.askPlace && !match.tagDirection && !directionLater && livePhase(match) === 'first' && !manualStamp)) && (
        <ChoiceSheet
          title="In welche Richtung spielen wir?"
          text="1. Halbzeit, so wie du gerade aufs Feld und aufs Handy schaust. Zur 2. Halbzeit dreht die Anzeige von selbst."
          onCancel={() => {
            setDirectionLater(true)
            setFlow(null)
          }}
          options={[
            { label: '▶ nach rechts', onClick: () => chooseDirection('right'), className: 'bg-emerald-700 hover:bg-emerald-600' },
            { label: '◀ nach links', onClick: () => chooseDirection('left'), className: 'bg-emerald-700 hover:bg-emerald-600' },
          ]}
        />
      )}
      {flow?.step === 'place' && flow.who && flow.result && (match.tagDirection ?? flow.direction) && (
        <PlaceSheet
          title={`${tagWho(match, flow.who)} · ${tagLabel(flow.action.id, flow.result)}`}
          minute={flow.stamp.minute}
          direction={screenDirection((match.tagDirection ?? flow.direction)!, flow.stamp.half)}
          onPick={(screen) => save(flow.who!, flow.action, flow.result!, flow.stamp, toStored(screen, (match.tagDirection ?? flow.direction)!, flow.stamp.half), flow.note, flow.variant, flow.play)}
          onSkip={() => save(flow.who!, flow.action, flow.result!, flow.stamp, null, flow.note, flow.variant, flow.play)}
          onCancel={() => setFlow(null)}
        />
      )}
      {flow?.step === 'variant' && flow.who && flow.result && (
        <ChoiceSheet
          title={`${tagWho(match, flow.who)} · ${tagLabel(flow.action.id, flow.result)}`}
          subtitle={flow.stamp.minute ? `${flow.stamp.minute}′` : undefined}
          text="Wie wurde es ausgeführt?"
          onCancel={() => setFlow(null)}
          options={[
            ...flow.action.variants!.map((v) => ({ label: v.label, onClick: () => commit(flow.who!, flow.action, flow.result!, flow.stamp, flow.note, v.id) })),
            { label: 'Ohne Angabe', onClick: () => commit(flow.who!, flow.action, flow.result!, flow.stamp, flow.note, NO_VARIANT), className: 'border border-dashed border-slate-500 bg-transparent' },
          ]}
        />
      )}
      {flow?.step === 'play' && flow.who && flow.result && (
        <ChoiceSheet
          title={`${tagWho(match, flow.who)} · ${tagLabel(flow.action.id, flow.result, flow.variant && flow.variant !== NO_VARIANT ? flow.variant : undefined)}`}
          subtitle={flow.stamp.minute ? `${flow.stamp.minute}′` : undefined}
          text="Welcher Spielzug aus der Bibliothek war es?"
          onCancel={() => setFlow(null)}
          options={[
            ...playsFor(libraryEntries, flow.action.id).map((p) => ({ label: p.title, onClick: () => commit(flow.who!, flow.action, flow.result!, flow.stamp, flow.note, flow.variant, p) })),
            { label: 'Ohne Spielzug', onClick: () => commit(flow.who!, flow.action, flow.result!, flow.stamp, flow.note, flow.variant, null), className: 'border border-dashed border-slate-500 bg-transparent' },
          ]}
        />
      )}
      {flow?.step === 'goalZone' && flow.draft && (
        <Sheet title={`${tagWho(match, flow.draft)} · ${tagLabel(flow.action.id, flow.result ?? '')}`} subtitle={flow.stamp.minute ? `${flow.stamp.minute}′` : undefined} onCancel={() => setFlow(null)}>
          <p className="mb-2 text-sm text-slate-300">Wohin ins Tor? So, wie der Schütze aufs Tor schaut.</p>
          <GoalZonePicker onPick={chooseGoalZone} />
          <button type="button" className="mt-3 block min-h-12 w-full rounded-xl border border-dashed border-slate-500 text-base font-semibold text-slate-200" onClick={() => chooseGoalZone(null)}>
            Ohne Angabe
          </button>
        </Sheet>
      )}
      {flow?.step === 'assistPlace' && flow.draft && (match.tagDirection ?? flow.direction) && (
        <PlaceSheet
          title={`Vorlage zum Tor · ${tagWho(match, flow.draft)}`}
          minute={flow.stamp.minute}
          direction={screenDirection((match.tagDirection ?? flow.direction)!, flow.stamp.half)}
          prompt="Von wo kam die Vorlage? Auf das Feld tippen."
          skipLabel="Ohne Vorlage-Ort"
          onPick={(screen) => {
            const p = toStored(screen, (match.tagDirection ?? flow.direction)!, flow.stamp.half)
            finish({ ...flow.draft!, assistX: p.x, assistY: p.y })
          }}
          onSkip={() => finish(flow.draft!)}
          onCancel={() => setFlow(null)}
        />
      )}
      {sheet === 'list' && <TagListSheet match={match} onChange={onChange} notify={notify} onClose={() => setSheet(null)} />}
      {sheet === 'opponents' && (
        <Sheet title="Gegnerspieler" onCancel={() => setSheet(null)}>
          <OpponentPlayersEditor
            players={match.opponentPlayers ?? []}
            tagged={taggedOpponents}
            onChange={(list) => onChange({ opponentPlayers: list.length > 0 ? list : undefined })}
          />
        </Sheet>
      )}
      {sheet === 'settings' && (
        <Sheet title="Taggen einstellen" onCancel={() => setSheet(null)}>
          <div className="flex flex-col gap-4 text-sm">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs text-slate-400">Ablauf</span>
              <div className="flex gap-2">
                {(
                  [
                    ['playerFirst', 'Spieler → Aktion'],
                    ['actionFirst', 'Aktion → Spieler'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={settings.order === key}
                    onClick={() => {
                      changeSettings({ ...settings, order: key })
                      setFlow(null)
                    }}
                    className={`min-h-11 flex-1 rounded-lg font-semibold ${settings.order === key ? 'bg-emerald-600' : 'bg-slate-800'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={settings.keepPlayer}
                onChange={(e) => {
                  changeSettings({ ...settings, keepPlayer: e.target.checked })
                  if (!e.target.checked) setSelected(null)
                }}
              />
              Spieler bleibt gewählt (mehrere Aktionen hintereinander für denselben Spieler)
            </label>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="h-5 w-5" checked={settings.askPlace} onChange={(e) => changeSettings({ ...settings, askPlace: e.target.checked })} />
              📍 Nach dem Ort fragen (Zweikampf, Schuss, Ballgewinn/-verlust, Flanke, Angriff, Pressing)
            </label>
            <label className={`flex min-h-11 items-center gap-3 ${settings.askPlace ? '' : 'opacity-50'}`}>
              <input
                type="checkbox"
                className="h-5 w-5"
                disabled={!settings.askPlace}
                checked={settings.placeAlways}
                onChange={(e) => changeSettings({ ...settings, placeAlways: e.target.checked })}
              />
              Ort immer (auch bei Pass und Spielverlagerung)
            </label>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="h-5 w-5" checked={settings.goalDetails} onChange={(e) => changeSettings({ ...settings, goalDetails: e.target.checked })} />
              🥅 Bei Schuss aufs Tor und Tor nach der Torecke fragen (bei eigenem Tor danach nach dem Ort der Vorlage)
            </label>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="h-5 w-5" checked={settings.voiceContinuous} onChange={(e) => changeSettings({ ...settings, voiceContinuous: e.target.checked })} />
              🎙 Dauer-Zuhören (solange die Befehlsleiste offen ist)
            </label>
            <p className="-mt-2 text-xs text-slate-400">
              Befehle sprechen oder eintippen: „10 Pass plus“, „zehn Zweikampf minus“, „7 Schuss daneben Strafraum“, „T Ballgewinn“, „Gegner Pressing erfolgreich“
              {scouting ? ', „Gegner 9 Zweikampf plus“' : ''}. Die Spracherkennung des Browsers braucht meist Internet und schickt die Aufnahme an einen Online-Dienst;
              eintippen geht auch offline.
            </p>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs text-slate-400">Wir spielen in der 1. Halbzeit nach …</span>
              <div className="flex gap-2">
                {(
                  [
                    ['right', '▶ rechts'],
                    ['left', '◀ links'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={match.tagDirection === key}
                    onClick={() => onChange({ tagDirection: key })}
                    className={`min-h-11 flex-1 rounded-lg font-semibold ${match.tagDirection === key ? 'bg-emerald-600' : 'bg-slate-800'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {onActionSetChange && (
              <details className="rounded-lg border border-slate-700 p-2">
                <summary className="min-h-10 cursor-pointer text-sm">
                  Aktionen für {teamName || 'diese Mannschaft'}
                  {actionSet ? ' (eigene Auswahl)' : ''}
                </summary>
                <div className="mt-1">
                  <TagActionSetEditor set={actionSet} onChange={onActionSetChange} />
                </div>
              </details>
            )}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs text-slate-400">Art der Analyse</span>
              {canChangeMode(match) ? (
                <div className="flex gap-2">
                  {(
                    [
                      ['team', 'Eigenes Spiel'],
                      ['scouting', 'Gegnerbeobachtung'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={match.tagMode === key}
                      onClick={() => {
                        onChange({ tagMode: key })
                        setViewSide('own')
                        setSelected(null)
                      }}
                      className={`min-h-11 flex-1 rounded-lg font-semibold ${match.tagMode === key ? 'bg-emerald-600' : 'bg-slate-800'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-slate-300">Gegnerbeobachtung (fest, weil schon einzelne Gegnerspieler getaggt sind)</p>
              )}
            </div>
            {scouting && (
              <button type="button" className="min-h-11 rounded-lg bg-slate-800 font-semibold" onClick={() => setSheet('opponents')}>
                Gegnerspieler bearbeiten ({opponents.length})
              </button>
            )}
          </div>
        </Sheet>
      )}
      {!match.tagMode && (
        <ChoiceSheet
          title="Was willst du analysieren?"
          text="Eigenes Spiel: der Gegner zählt nur als Mannschaft. Gegnerbeobachtung: Gegnerspieler einzeln (nur Nummer und freiwillig Name)."
          onCancel={onLeave}
          options={[
            { label: 'Eigenes Spiel', onClick: () => onChange({ tagMode: 'team' }), className: 'bg-emerald-700 hover:bg-emerald-600' },
            {
              label: 'Gegnerbeobachtung',
              onClick: () => {
                onChange({ tagMode: 'scouting' })
                setSheet('opponents')
              },
            },
          ]}
        />
      )}
    </div>
  )
}

/** As wide as fits: at most 42rem, and low enough that pitch and "Ohne Ort" fit into the sheet (pitch 3 : 2). */
const PLACE_WIDTH = { maxWidth: 'min(42rem, calc((85dvh - 12rem) * 1.5))' }

/** Last step: tap the place on a big pitch, or go on without a place (nothing is guessed). */
function PlaceSheet({
  title,
  minute,
  direction,
  onPick,
  onSkip,
  onCancel,
  prompt = 'Wo war es? Auf das Feld tippen.',
  skipLabel = 'Ohne Ort',
}: {
  prompt?: string
  skipLabel?: string
  title: string
  minute: string
  direction: TagDirection
  onPick: (screen: PitchPoint) => void
  onSkip: () => void
  onCancel: () => void
}) {
  return (
    <Sheet title={title} subtitle={minute ? `${minute}′` : undefined} onCancel={onCancel}>
      <p className="mx-auto mb-2 text-sm text-slate-300" style={PLACE_WIDTH}>{prompt}</p>
      <div className="mx-auto w-full" style={PLACE_WIDTH}>
        <TagPitch direction={direction} onPick={onPick} label="Ort auf dem Feld antippen" />
      </div>
      <button type="button" style={PLACE_WIDTH} className="mx-auto mt-3 block min-h-12 w-full rounded-xl border border-dashed border-slate-500 text-base font-semibold text-slate-200" onClick={onSkip}>
        {skipLabel}
      </button>
    </Sheet>
  )
}
