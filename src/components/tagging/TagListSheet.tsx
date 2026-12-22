import { useState } from 'react'
import type { Match } from '../../teams/match'
import { MAX_TAG_NOTE, type MatchTag, type TagSide } from '../../teams/matchTagData'
import { isGoalTag, linkedEvent, opponentPlayerLabel, recentTags, removeTag, setTagPlace, sortedOpponents, tagText, updateTag } from '../../teams/matchTags'
import { GoalZonePicker } from './GoalZonePicker'
import { GOAL_ZONE_LABELS, canHaveGoalZone, goalZoneText, hasAssistPlace, setAssistPlace, setGoalZone } from '../../teams/tagGoal'
import { hasPlace, placeText, screenDirection, toScreen, toStored } from '../../teams/tagPitch'
import { TagPitch } from './TagPitch'
import { GOAL_RESULT, tagAction, tagLabel } from '../../teams/tagActions'
import { matchPlayerLabel } from '../../teams/match'
import { inputClass } from '../ui'
import { ChoiceSheet, Sheet, type ToastData } from './Sheet'

interface Who {
  side: TagSide
  playerId: string | null
  label: string
}

/** Everybody a tag can be moved to: the own players, "Wir"/"Gegner" for team actions, opponent players when scouting. */
function whoOptions(match: Match, tag: MatchTag): Who[] {
  if (tagAction(tag.action)?.teamOnly) {
    return [
      { side: 'own', playerId: null, label: 'Wir' },
      { side: 'opponent', playerId: null, label: 'Gegner' },
    ]
  }
  const own = match.players.map((p) => ({ side: 'own' as const, playerId: p.playerId, label: matchPlayerLabel(p) }))
  const opponents =
    match.tagMode === 'scouting'
      ? sortedOpponents(match.opponentPlayers ?? []).map((p) => ({ side: 'opponent' as const, playerId: p.id, label: opponentPlayerLabel(p) }))
      : []
  return [...own, { side: 'opponent', playerId: null, label: 'Gegner' }, ...opponents]
}

/** All tags, newest first; tap one to change player, result or note, or to delete it. */
export function TagListSheet({
  match,
  onChange,
  notify,
  onClose,
}: {
  match: Match
  onChange: (change: Partial<Match>) => void
  notify: (toast: Omit<ToastData, 'id'>) => void
  onClose: () => void
}) {
  const [editId, setEditId] = useState<string | null>(null)
  const [askDelete, setAskDelete] = useState<MatchTag | null>(null)
  const tags = recentTags(match.tags ?? [])
  const editing = tags.find((t) => t.id === editId) ?? null

  function remove(tag: MatchTag, withGoal: boolean) {
    onChange(removeTag(match, tag.id, withGoal))
    setAskDelete(null)
    setEditId(null)
    notify({ text: `Gelöscht: ${tagText(match, tag)}${withGoal ? ' und das Tor' : ''}` })
  }

  if (askDelete) {
    return (
      <ChoiceSheet
        title="Tag mit Tor löschen?"
        text={`„${tagText(match, askDelete)}“ hat ein Tor eingetragen. Soll das Tor auch weg?`}
        onCancel={() => setAskDelete(null)}
        options={[
          { label: 'Tag und Tor löschen', onClick: () => remove(askDelete, true), className: 'bg-red-700 hover:bg-red-600' },
          { label: 'Nur Tag löschen', onClick: () => remove(askDelete, false) },
        ]}
      />
    )
  }

  if (editing) {
    const action = tagAction(editing.action)
    const goalLinked = isGoalTag(editing) && !!linkedEvent(match, editing)
    const options = whoOptions(match, editing)
    return (
      <Sheet title={tagText(match, editing)} subtitle={editing.minute ? `${editing.minute}′` : undefined} onCancel={() => setEditId(null)}>
        <div className="flex flex-col gap-3">
          {goalLinked && <p className="text-sm text-amber-300">Mit einem Tor verknüpft: Spieler und Ergebnis ändern sich nur zusammen mit dem Tor im Spielverlauf.</p>}
          {!goalLinked && (
            <>
              <label className="flex flex-col gap-1 text-xs text-slate-400">
                Wer
                <select
                  className={inputClass}
                  value={`${editing.side}|${editing.playerId ?? ''}`}
                  onChange={(e) => {
                    const [side, id] = e.target.value.split('|')
                    onChange(updateTag(match, editing.id, { side: side as TagSide, playerId: id || null }))
                  }}
                >
                  {options.map((o) => (
                    <option key={`${o.side}|${o.playerId ?? ''}`} value={`${o.side}|${o.playerId ?? ''}`}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              {action && action.results.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {action.results
                    // A goal is only entered with the goal steps, never by changing a tag.
                    .filter((r) => r.id !== GOAL_RESULT)
                    .map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        aria-pressed={editing.result === r.id}
                        onClick={() => onChange(updateTag(match, editing.id, { result: r.id }))}
                        className={`min-h-11 rounded-lg px-3 text-sm font-semibold ${editing.result === r.id ? 'bg-emerald-600' : 'bg-slate-800 hover:bg-slate-700'}`}
                      >
                        {tagLabel(action.id, r.id)}
                      </button>
                    ))}
                </div>
              )}
            </>
          )}
          {canHaveGoalZone(editing) && (
            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-2 text-xs text-slate-400">
                Torecke {editing.goalZone ? `· ${GOAL_ZONE_LABELS[editing.goalZone]}` : '· keine'}
                {editing.goalZone && (
                  <button type="button" className="ml-auto min-h-9 rounded-md bg-slate-800 px-2 text-xs text-slate-200" onClick={() => onChange(setGoalZone(match, editing.id, null))}>
                    Torecke entfernen
                  </button>
                )}
              </span>
              <GoalZonePicker current={editing.goalZone} onPick={(zone) => onChange(setGoalZone(match, editing.id, zone))} />
            </div>
          )}
          {hasAssistPlace(editing) && match.tagDirection && (
            <div className="flex flex-col gap-1">
              <span className="text-xs text-slate-400">Ort der Vorlage (zum Verschieben neue Stelle antippen)</span>
              <div className="mx-auto w-full max-w-sm">
                <TagPitch
                  direction={screenDirection(match.tagDirection, editing.half)}
                  marker={toScreen({ x: editing.assistX, y: editing.assistY }, match.tagDirection, editing.half)}
                  onPick={(screen) => onChange(setAssistPlace(match, editing.id, toStored(screen, match.tagDirection!, editing.half)))}
                  label="Ort der Vorlage verschieben"
                />
              </div>
              <button type="button" className="min-h-9 self-start rounded-md bg-slate-800 px-2 text-xs text-slate-200" onClick={() => onChange(setAssistPlace(match, editing.id, null))}>
                Ort der Vorlage entfernen
              </button>
            </div>
          )}
          <div className="flex flex-col gap-1">
            <span className="flex items-center gap-2 text-xs text-slate-400">
              Ort {hasPlace(editing) ? `· ${placeText(editing)}` : '· keiner'}
              {hasPlace(editing) && (
                <button type="button" className="ml-auto min-h-9 rounded-md bg-slate-800 px-2 text-xs text-slate-200" onClick={() => onChange(setTagPlace(match, editing.id, null))}>
                  Ort entfernen
                </button>
              )}
            </span>
            {match.tagDirection ? (
              <div className="mx-auto w-full max-w-sm">
                <TagPitch
                  direction={screenDirection(match.tagDirection, editing.half)}
                  marker={hasPlace(editing) ? toScreen({ x: editing.x, y: editing.y }, match.tagDirection, editing.half) : null}
                  onPick={(screen) => onChange(setTagPlace(match, editing.id, toStored(screen, match.tagDirection!, editing.half)))}
                  label={hasPlace(editing) ? 'Ort verschieben: neue Stelle antippen' : 'Ort nachtragen: Stelle antippen'}
                />
              </div>
            ) : (
              <p className="text-xs text-slate-500">Für einen Ort zuerst unter ⚙ die Spielrichtung wählen.</p>
            )}
          </div>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Notiz
            <input
              key={editing.id}
              className={inputClass}
              maxLength={MAX_TAG_NOTE}
              defaultValue={editing.note ?? ''}
              onBlur={(e) => {
                if (e.target.value.trim() !== (editing.note ?? '')) onChange(updateTag(match, editing.id, { note: e.target.value.trim() }))
              }}
            />
          </label>
          <div className="flex gap-2">
            <button type="button" className="min-h-11 flex-1 rounded-lg bg-emerald-600 font-semibold hover:bg-emerald-500" onClick={() => setEditId(null)}>
              Fertig
            </button>
            <button
              type="button"
              className="min-h-11 rounded-lg bg-red-700 px-4 font-semibold hover:bg-red-600"
              onClick={() => (linkedEvent(match, editing) ? setAskDelete(editing) : remove(editing, false))}
            >
              Löschen
            </button>
          </div>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet title={`Tags (${tags.length})`} onCancel={onClose}>
      {tags.length === 0 && <p className="text-sm text-slate-500">Noch nichts getaggt.</p>}
      <ul className="flex flex-col gap-1">
        {tags.map((t) => {
          const quality = tagAction(t.action)?.results.find((r) => r.id === t.result)?.quality
          return (
            <li key={t.id}>
              <button
                type="button"
                className={`flex min-h-11 w-full items-center gap-3 rounded-lg border-l-4 bg-slate-800/70 px-3 text-left text-sm hover:bg-slate-800 ${
                  quality === 'good' ? 'border-emerald-500' : quality === 'bad' ? 'border-red-500' : 'border-slate-600'
                }`}
                onClick={() => setEditId(t.id)}
              >
                <span className="w-12 shrink-0 font-mono text-slate-400 tabular-nums">{t.minute ? `${t.minute}′` : '–'}</span>
                <span className="min-w-0 flex-1">
                  {tagText(match, t)}
                  {t.eventId && ' ⚽'}
                  {t.playTitle && <span className="block truncate text-xs text-slate-400">📋 {t.playTitle}</span>}
                  {t.goalZone && <span className="block truncate text-xs text-slate-400">🥅 {goalZoneText(t)}</span>}
                  {hasAssistPlace(t) && <span className="block truncate text-xs text-slate-400">🅰 Vorlage mit Ort</span>}
                  {hasPlace(t) && <span className="block truncate text-xs text-slate-400">📍 {placeText(t)}</span>}
                  {t.note && <span className="block truncate text-xs text-slate-400">{t.note}</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
