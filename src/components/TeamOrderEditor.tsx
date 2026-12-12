import { useState } from 'react'
import type { Team } from '../teams/team'
import { groupNames, MAX_GROUP_LENGTH, moveGroup, moveTeam, renameGroup, setTeamGroup, teamSections } from '../teams/teamOrder'
import { buttonClass, inputClass } from './ui'

const arrow = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-30'
const NEW_GROUP = '\u0000new'

/**
 * Order and group the teams: ▲▼ per team (inside its group) and per group, group per team
 * (existing, new or none), rename a group. `onChange` gets the full new list.
 */
export function TeamOrderEditor({ teams, onChange, onDone }: { teams: Team[]; onChange: (list: Team[]) => void; onDone: () => void }) {
  const [newFor, setNewFor] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameTo, setRenameTo] = useState('')
  const sections = teamSections(teams)
  const groups = groupNames(teams)
  const namedCount = sections.filter((s) => s.group).length

  function applyNew(teamId: string) {
    if (newName.trim()) onChange(setTeamGroup(teams, teamId, newName, Date.now()))
    setNewFor(null)
    setNewName('')
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <p className="flex-1 text-xs text-slate-400">Mit ▲▼ verschieben, rechts die Gruppe wählen (z. B. eine Liga).</p>
        <button type="button" className={buttonClass} onClick={onDone}>
          ✓ Fertig
        </button>
      </div>
      {sections.map((s) => {
        const gi = groups.indexOf(s.group)
        return (
          <section key={s.group || '\u0000'} aria-label={s.group || 'Ohne Gruppe'} className="flex flex-col gap-1 rounded-lg border border-slate-700 p-1.5">
            {(s.group || namedCount > 0) && (
              <div className="flex items-center gap-1">
                {renaming === s.group && s.group ? (
                  <form
                    className="flex flex-1 gap-1"
                    onSubmit={(e) => {
                      e.preventDefault()
                      onChange(renameGroup(teams, s.group, renameTo, Date.now()))
                      setRenaming(null)
                    }}
                  >
                    <input className={`${inputClass} min-w-0 flex-1`} aria-label="Neuer Name der Gruppe" value={renameTo} maxLength={MAX_GROUP_LENGTH} autoFocus onChange={(e) => setRenameTo(e.target.value)} />
                    <button type="submit" className={buttonClass}>
                      OK
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="min-w-0 flex-1 truncate px-1 text-xs font-semibold tracking-wide text-slate-300 uppercase">{s.group || 'Ohne Gruppe'}</span>
                    {s.group && (
                      <>
                        <button
                          type="button"
                          className={arrow}
                          title="Gruppe umbenennen (leer = Gruppe auflösen)"
                          aria-label={`Gruppe ${s.group} umbenennen`}
                          onClick={() => {
                            setRenaming(s.group)
                            setRenameTo(s.group)
                          }}
                        >
                          ✎
                        </button>
                        <button type="button" className={arrow} disabled={gi <= 0} aria-label={`Gruppe ${s.group} nach oben`} onClick={() => onChange(moveGroup(teams, s.group, -1, Date.now()))}>
                          ▲
                        </button>
                        <button type="button" className={arrow} disabled={gi >= groups.length - 1} aria-label={`Gruppe ${s.group} nach unten`} onClick={() => onChange(moveGroup(teams, s.group, 1, Date.now()))}>
                          ▼
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            )}
            <ul className="flex flex-col gap-1">
              {s.teams.map((t, i) => (
                <li key={t.id} className="flex flex-wrap items-center gap-1 rounded-md bg-slate-900 p-1">
                  <span className="h-3 w-3 shrink-0 rounded-full border border-white/40" style={{ backgroundColor: t.color }} />
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-100">{t.name || 'Ohne Namen'}</span>
                  <button type="button" className={arrow} disabled={i === 0} aria-label={`${t.name} nach oben`} onClick={() => onChange(moveTeam(teams, t.id, -1, Date.now()))}>
                    ▲
                  </button>
                  <button type="button" className={arrow} disabled={i === s.teams.length - 1} aria-label={`${t.name} nach unten`} onClick={() => onChange(moveTeam(teams, t.id, 1, Date.now()))}>
                    ▼
                  </button>
                  {newFor === t.id ? (
                    <form
                      className="flex w-full gap-1"
                      onSubmit={(e) => {
                        e.preventDefault()
                        applyNew(t.id)
                      }}
                    >
                      <input className={`${inputClass} min-w-0 flex-1`} aria-label="Name der neuen Gruppe" placeholder="z. B. Liga ABC" value={newName} maxLength={MAX_GROUP_LENGTH} autoFocus onChange={(e) => setNewName(e.target.value)} />
                      <button type="submit" className={buttonClass}>
                        OK
                      </button>
                    </form>
                  ) : (
                    <select
                      className={`${inputClass} w-full text-sm`}
                      aria-label={`Gruppe von ${t.name}`}
                      value={t.group ?? ''}
                      onChange={(e) => {
                        if (e.target.value === NEW_GROUP) {
                          setNewFor(t.id)
                          setNewName('')
                        } else onChange(setTeamGroup(teams, t.id, e.target.value, Date.now()))
                      }}
                    >
                      <option value="">Ohne Gruppe</option>
                      {groups.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                      <option value={NEW_GROUP}>+ Neue Gruppe …</option>
                    </select>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
