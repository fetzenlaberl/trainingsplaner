import { useEffect, useRef, useState } from 'react'
import { downloadBlob } from '../export/download'
import { canShareFiles, pdfFile, shareOrDownload } from '../export/share'
import { appendSentence } from '../scouting/scoutVideo'
import { formatDate } from '../sessions/session'
import { addGoal, MAX_GOALS, openGoals, sortedGoals, type PlayerProfile } from '../teams/playerProfile'
import {
  addTalk,
  agreementLines,
  agreementsWithoutGoal,
  MAX_TALK_TEXT,
  MAX_TALKS,
  observationsForTalk,
  peopleText,
  previousTalk,
  removeTalk,
  sortedTalks,
  TALK_PEOPLE,
  togglePerson,
  updateTalk,
  type PlayerTalk,
} from '../teams/playerTalks'
import type { Team, TeamPlayer } from '../teams/team'
import { DictateButton } from './scouting/DictateButton'
import { TrashIcon } from './TrashIcon'
import { buttonClass, dangerButtonClass, inputClass, toggleButtonClass } from './ui'

/** "Gespräche" in the player profile: prepare a talk with player or parents and write down what was agreed. */
export function TalkList({ team, player, profile, today, onChange }: { team: Team; player: TeamPlayer; profile: PlayerProfile; today: string; onChange: (profile: PlayerProfile) => void }) {
  const list = sortedTalks(profile.talks)
  const [openId, setOpenId] = useState<string | null>(() => (list[0] && list[0].date >= today ? list[0].id : null))
  // Two dictated sentences can arrive before the next render, so changes build on the latest state
  const latest = useRef(profile)
  useEffect(() => {
    latest.current = profile
  }, [profile])
  const change = (fn: (p: PlayerProfile) => PlayerProfile) => {
    latest.current = fn(latest.current)
    onChange(latest.current)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-200">
          💬 Gespräche <span className="font-normal text-slate-400">· {list.length}</span>
        </h3>
        <button
          type="button"
          className={buttonClass}
          disabled={list.length >= MAX_TALKS}
          onClick={() => {
            change((p) => addTalk(p, today))
            setOpenId(latest.current.talks?.at(-1)?.id ?? null)
          }}
        >
          + Gespräch
        </button>
      </div>
      {list.length === 0 && <p className="text-sm text-slate-500">Noch keine. „+ Gespräch“ zeigt dir auch, was du ansprechen kannst.</p>}
      <ul className="flex flex-col gap-1.5">
        {list.map((talk) => {
          const open = talk.id === openId
          return (
            <li key={talk.id} className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-800/40 p-2">
              <button type="button" className="flex min-h-10 items-center gap-2 text-left text-sm" aria-expanded={open} onClick={() => setOpenId(open ? null : talk.id)}>
                <span aria-hidden className="text-slate-400">{open ? '▾' : '▸'}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold text-slate-100">{formatDate(talk.date)}</span>
                  {talk.date > today && <span className="text-amber-300"> · geplant</span>}
                  {talk.people.length > 0 && <span className="text-slate-400"> · {peopleText(talk.people)}</span>}
                  {!open && (talk.agreed.trim() || talk.discussed.trim()) && (
                    <span className="block truncate text-slate-400">{talk.agreed.trim() ? `Vereinbart: ${agreementLines(talk.agreed).join(' · ')}` : talk.discussed.trim()}</span>
                  )}
                </span>
              </button>
              {open && <TalkEditor team={team} player={player} talk={talk} profile={profile} today={today} change={change} />}
            </li>
          )
        })}
      </ul>
      {list.length > 0 && <p className="text-xs text-slate-500">🔒 Nur für dich: Gespräche stehen in keiner Nachricht und nicht im Entwicklungsbogen. Weiter geht nur das Gesprächsblatt, wenn du es druckst oder teilst.</p>}
    </div>
  )
}

function TalkEditor({ team, player, talk, profile, today, change }: { team: Team; player: TeamPlayer; talk: PlayerTalk; profile: PlayerProfile; today: string; change: (fn: (p: PlayerProfile) => PlayerProfile) => void }) {
  const [prepare, setPrepare] = useState(talk.date >= today)
  const set = (next: Partial<Omit<PlayerTalk, 'id'>>) => change((p) => updateTalk(p, talk.id, next))
  const dictate = (field: 'discussed' | 'agreed', sentence: string) =>
    change((p) => {
      const old = p.talks?.find((t) => t.id === talk.id)?.[field] ?? ''
      // Every dictated agreement gets its own line
      const text = field === 'agreed' ? [old.trimEnd(), sentence.trim()].filter(Boolean).join('\n') : appendSentence(old, sentence)
      return updateTalk(p, talk.id, { [field]: text.slice(0, MAX_TALK_TEXT) })
    })
  /** Off every time: the sheet often goes to parents */
  const [withDiscussed, setWithDiscussed] = useState(false)
  const [busy, setBusy] = useState(false)
  async function makePdf(how: 'download' | 'share') {
    setBusy(true)
    try {
      const { talkPdf } = await import('../teams/talkPdf')
      const { blob, fileName } = await talkPdf(team, player, talk, withDiscussed)
      if (how === 'share') await shareOrDownload(pdfFile(blob, fileName), fileName)
      else downloadBlob(blob, fileName)
    } catch (err) {
      console.error(err)
      window.alert('Das PDF konnte nicht erstellt werden.')
    } finally {
      setBusy(false)
    }
  }
  const missing = agreementsWithoutGoal(talk.agreed, profile.goals)

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <input type="date" className={inputClass} aria-label="Datum des Gesprächs" value={talk.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
        <div role="group" aria-label="Wer ist dabei" className="flex flex-wrap gap-1.5">
          {TALK_PEOPLE.map((p) => (
            <button key={p.key} type="button" aria-pressed={talk.people.includes(p.key)} className={toggleButtonClass(talk.people.includes(p.key))} onClick={() => set({ people: togglePerson(talk.people, p.key) })}>
              {p.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`${dangerButtonClass} ml-auto`}
          aria-label="Gespräch löschen"
          title="Gespräch löschen"
          onClick={() => ((!talk.discussed.trim() && !talk.agreed.trim()) || window.confirm('Dieses Gespräch löschen?')) && change((p) => removeTalk(p, talk.id))}
        >
          <TrashIcon />
        </button>
      </div>

      <button type="button" className={`${buttonClass} self-start`} aria-expanded={prepare} onClick={() => setPrepare(!prepare)}>
        {prepare ? '▾' : '▸'} Vorbereitung
      </button>
      {prepare && <Preparation talk={talk} profile={profile} today={today} />}

      <div className="flex flex-col gap-1">
        <label className="flex flex-col gap-1 text-sm text-slate-400">
          Besprochen
          <textarea className={`${inputClass} min-h-24`} placeholder="z. B. fühlt sich auf der neuen Position wohl" maxLength={MAX_TALK_TEXT} value={talk.discussed} onChange={(e) => set({ discussed: e.target.value })} />
        </label>
        <DictateButton onText={(t) => dictate('discussed', t)} />
      </div>
      <div className="flex flex-col gap-1">
        <label className="flex flex-col gap-1 text-sm text-slate-400">
          Vereinbart (jede Vereinbarung in eine eigene Zeile)
          <textarea className={`${inputClass} min-h-20`} placeholder="z. B. zweimal pro Woche mit links üben" maxLength={MAX_TALK_TEXT} value={talk.agreed} onChange={(e) => set({ agreed: e.target.value })} />
        </label>
        <DictateButton onText={(t) => dictate('agreed', t)} />
      </div>
      {missing.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs text-slate-400">Als Ziel ins Profil übernehmen:</p>
          {missing.map((line) => (
            <button
              key={line}
              type="button"
              className={`${buttonClass} max-w-full self-start text-left`}
              disabled={profile.goals.length >= MAX_GOALS}
              onClick={() => change((p) => addGoal(p, line.slice(0, 2000)))}
            >
              <span className="shrink-0">🎯 +</span>
              <span className="min-w-0 break-words">{line}</span>
            </button>
          ))}
        </div>
      )}
      {agreementLines(talk.agreed).length > missing.length && <p className="text-xs text-emerald-300">✓ {agreementLines(talk.agreed).length - missing.length} als Ziel im Profil</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-700 pt-2">
        <button type="button" className={buttonClass} disabled={busy} onClick={() => void makePdf('download')} title="Blatt mit den Vereinbarungen und Platz für Unterschriften">
          {busy ? '…' : '📄 Gesprächsblatt'}
        </button>
        {canShareFiles() && (
          <button type="button" className={buttonClass} disabled={busy} onClick={() => void makePdf('share')} aria-label="Gesprächsblatt teilen" title="Gesprächsblatt teilen">
            ↗
          </button>
        )}
        <label className="flex min-h-10 items-center gap-2 text-sm text-slate-200">
          <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={withDiscussed} onChange={(e) => setWithDiscussed(e.target.checked)} />
          „Besprochen“ mitdrucken
        </label>
      </div>
    </>
  )
}

/** What to bring up: last agreements, open goals, strengths, areas to work on and the notes since the last talk. */
function Preparation({ talk, profile, today }: { talk: PlayerTalk; profile: PlayerProfile; today: string }) {
  const previous = previousTalk(profile.talks, talk.id)
  const agreed = previous ? agreementLines(previous.agreed) : []
  const goals = sortedGoals(openGoals(profile)).filter((g) => g.text.trim())
  const notes = observationsForTalk(profile.observations, talk, previous)
  const empty = !agreed.length && !goals.length && !notes.length && !profile.strengths.trim() && !profile.weaknesses.trim()
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-slate-200">
      {empty && <p className="text-slate-400">Im Profil steht noch nichts. Ziele und Beobachtungen erscheinen hier von selbst.</p>}
      {previous && agreed.length > 0 && <Points title={`Vereinbart am ${formatDate(previous.date)}`} items={agreed} />}
      {goals.length > 0 && <Points title="Offene Ziele" items={goals.map((g) => (g.due ? `${g.text} (bis ${formatDate(g.due)}${g.due < today ? ', überfällig' : ''})` : g.text))} />}
      {profile.strengths.trim() && <Points title="Stärken" items={[profile.strengths.trim()]} />}
      {profile.weaknesses.trim() && <Points title="Baustellen" items={[profile.weaknesses.trim()]} />}
      {notes.length > 0 && <Points title={previous ? 'Beobachtungen seit dem letzten Gespräch' : 'Beobachtungen'} items={notes.map((o) => `${formatDate(o.date)}: ${o.text.trim()}`)} />}
    </div>
  )
}

function Points({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h4 className="font-semibold text-slate-100">{title}</h4>
      <ul className="list-disc pl-5">
        {items.map((item, i) => (
          <li key={i} className="break-words whitespace-pre-line">{item}</li>
        ))}
      </ul>
    </div>
  )
}
