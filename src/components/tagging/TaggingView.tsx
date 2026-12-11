import { useState } from 'react'
import type { Match } from '../../teams/match'
import { pitchLineup } from '../../teams/liveMatch'
import type { MatchTag, TagSide } from '../../teams/matchTagData'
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
  step: 'side' | 'result' | 'player'
}

const QUALITY_BORDER: Record<TagQuality, string> = {
  good: 'border-emerald-500',
  bad: 'border-red-500',
  neutral: 'border-slate-500',
}

const sameWho = (a: Who | null, b: Who) => !!a && a.side === b.side && a.playerId === b.playerId

/** One button per result for actions with up to two results, otherwise one button for the action. */
const BUTTONS = TAG_ACTIONS.flatMap((action) =>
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
}

/** "Analyse" in the live match: players on the pitch as tiles, action buttons below, no scrolling on the phone. */
export function TaggingView({ match, onChange, onGoalTag, undoTag, notify, onLeave }: Props) {
  const [settings, setSettings] = useState<TagSettings>(loadTagSettings)
  const [selected, setSelected] = useState<Who | null>(null)
  const [flow, setFlow] = useState<Flow | null>(null)
  const [sheet, setSheet] = useState<'list' | 'settings' | 'opponents' | null>(null)
  const [viewSide, setViewSide] = useState<TagSide>('own')
  const allowed = canTag(match)
  const scouting = match.tagMode === 'scouting'
  const lineup = pitchLineup(match)
  const counts = tagCounts(match.tags ?? [])
  const opponents = sortedOpponents(match.opponentPlayers ?? [])
  const taggedOpponents = new Set((match.tags ?? []).filter((t) => t.side === 'opponent' && t.playerId).map((t) => t.playerId!))

  function changeSettings(next: TagSettings) {
    setSettings(next)
    saveTagSettings(next)
  }

  function commit(who: Who, action: TagActionDef, result: string, stamp: TagStamp) {
    const tag = createTag(stamp, who.side, who.playerId, action.id, result, Date.now())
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

  function tapAction(action: TagActionDef, result: string | undefined) {
    const stamp = tagStamp(match, Date.now())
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

  const hint = !allowed
    ? 'Taggen startet mit dem Anpfiff.'
    : flow?.step === 'player'
      ? `${tagLabel(flow.action.id, flow.result ?? '')} → Spieler antippen`
      : selected
        ? `${tagWho(match, selected)} gewählt → Aktion antippen`
        : settings.order === 'playerFirst'
          ? 'Spieler antippen, dann Aktion'
          : 'Aktion antippen, dann Spieler'

  const ownTiles = lineup.onPitch.map((p) => ({ who: { side: 'own' as const, playerId: p.playerId }, number: p.number || '–', name: p.name, count: counts.get(p.playerId) ?? 0 }))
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
        <button type="button" className="min-h-9 rounded-lg bg-slate-800 px-3 text-sm font-semibold" onClick={() => setSheet('list')}>
          Liste ({match.tags?.length ?? 0})
        </button>
        <button type="button" className="min-h-9 rounded-lg bg-slate-800 px-3 text-sm" aria-label="Einstellungen zum Taggen" onClick={() => setSheet('settings')}>
          ⚙
        </button>
      </div>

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
        {BUTTONS.map((b) => (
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
