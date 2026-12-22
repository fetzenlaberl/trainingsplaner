import { useState, type ReactNode } from 'react'
import {
  ageText,
  areaAverage,
  AREAS,
  bornInput,
  clubSinceText,
  dateText,
  parseClubSince,
  BUILDS,
  FEET,
  MARK_NAMES,
  overallAverage,
  parseBorn,
  PRIORITIES,
  STATUSES,
  TRAITS,
  type ScoutPlayer,
} from '../../scouting/scout'
import { buttonClass, dangerButtonClass, inputClass, toggleButtonClass } from '../ui'
import { LinesField, MarkBadge, MarkButtons, PositionPicker } from './ScoutParts'
import { ScoutReports } from './ScoutReports'
import { ScoutToSquad } from './ScoutToSquad'
import { fitOf, profileName, profileOf, weightsFor, type ProfileKey, type Weights } from '../../scouting/scoutFit'
import { exportScoutPdf } from '../../scouting/scoutExport'
import { ScoutPhoto } from './ScoutPhoto'
import { ScoutVisits } from './ScoutVisits'
import { downloadDossierPdf } from '../../scouting/scoutDossier'
import { ScoutDocs } from './ScoutDocs'
import { ScoutTrialSection } from './ScoutTrial'
import { ScoutHistory } from './ScoutHistory'
import { ScoutReferences } from './ScoutReferences'
import { ScoutStats } from './ScoutStats'
import { ScoutTransfer } from './ScoutTransfer'
import { ScoutDeal } from './ScoutDeal'
import { rolesFor, MAX_ROLES } from '../../scouting/scoutRoles'

const box = 'flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-3'
const field = 'flex flex-col gap-1 text-xs text-slate-400'

function Section({ title, children, extra }: { title: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <section aria-label={title} className={box}>
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-sm font-semibold text-white">{title}</h3>
        {extra}
      </div>
      {children}
    </section>
  )
}

/** Everything about one player in focus; every change is saved at once. */
export function ScoutEditor({
  player,
  today,
  weights,
  onChange,
  onDelete,
  onShare,
}: {
  player: ScoutPlayer
  today: string
  weights: Partial<Record<ProfileKey, Weights>>
  onChange: (p: ScoutPlayer) => void
  onDelete: () => void
  onShare: () => void
}) {
  const [bornText, setBornText] = useState(bornInput(player.born))
  const change = (c: Partial<ScoutPlayer>) => onChange({ ...player, ...c, updatedAt: Date.now() })
  const bornOk = bornText.trim() === '' || parseBorn(bornText) !== ''
  const [sinceText, setSinceText] = useState(player.clubSince ? clubSinceText(player.clubSince) : '')
  const sinceOk = sinceText.trim() === '' || parseClubSince(sinceText) !== ''
  const link = (key: 'oefbLink' | 'tmLink' | 'videoLink', value: string) => {
    const next: ScoutPlayer = { ...player, updatedAt: Date.now() }
    const v = value.trim()
    if (/^https?:\/\/\S+$/i.test(v)) next[key] = v
    else delete next[key]
    onChange(next)
  }
  const optional = (key: 'nationality' | 'origin' | 'highestLeague', value: string) => {
    const next: ScoutPlayer = { ...player, updatedAt: Date.now() }
    if (value.trim()) next[key] = value
    else delete next[key]
    onChange(next)
  }
  const roleOffers = rolesFor(player.positions)
  const roles = player.roles ?? []
  const overall = overallAverage(player)
  const fitProfiles = [...new Set(player.positions.flatMap((p) => profileOf(p) ?? []))]

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={buttonClass} title="Spieler als Datei an einen Trainerkollegen geben" onClick={onShare}>
          📤 Teilen
        </button>
        <button
          type="button"
          className={buttonClass}
          title="Scouting-Bericht als PDF"
          onClick={() =>
            exportScoutPdf(player, today, weights).catch((err) => {
              console.error(err)
              window.alert('Das PDF konnte nicht erstellt werden.')
            })
          }
        >
          📄 Bericht (PDF)
        </button>
        <button
          type="button"
          className={buttonClass}
          title="Dossier: Steckbrief mit Radar und Form auf einer A4-Seite, dahinter die Details"
          onClick={() => {
            const confidential = window.confirm('Dossier mit vertraulichen Angaben (Ansprechpartner, Vertrag, Kosten)?\n\nOK = mit, Abbrechen = ohne (zum Weitergeben).')
            downloadDossierPdf(player, today, weights, { confidential }).catch((err) => {
              console.error(err)
              window.alert('Das PDF konnte nicht erstellt werden.')
            })
          }}
        >
          🗂 Dossier (A4)
        </button>
      </div>
      <Section title="Steckbrief">
        <div className="flex items-start gap-3">
          <ScoutPhoto
            photo={player.photo}
            name={player.name}
            onChange={(photo) => {
              const next: ScoutPlayer = { ...player, updatedAt: Date.now() }
              if (photo) next.photo = photo
              else delete next.photo
              onChange(next)
            }}
          />
          <input className={`${inputClass} min-w-0 flex-1 text-lg font-semibold`} aria-label="Name" placeholder="Name des Spielers" value={player.name} maxLength={80} onChange={(e) => change({ name: e.target.value })} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <label className={field}>
            Geboren (Datum oder Jahrgang)
            <input
              className={`${inputClass} ${bornOk ? '' : 'border-red-500'}`}
              placeholder="14.03.2008 oder 2008"
              value={bornText}
              inputMode="numeric"
              onChange={(e) => {
                setBornText(e.target.value)
                const b = parseBorn(e.target.value)
                if (b || e.target.value.trim() === '') change({ born: b })
              }}
            />
            <span className={bornOk ? 'text-slate-300' : 'text-red-300'}>{bornOk ? ageText(player.born, today) : 'Datum so schreiben: 14.03.2008 oder 2008'}</span>
          </label>
          <label className={field}>
            Größe (cm)
            <input
              className={inputClass}
              type="number"
              min={100}
              max={230}
              inputMode="numeric"
              value={player.height ?? ''}
              onChange={(e) => {
                const v = Number.parseInt(e.target.value, 10)
                change({ height: Number.isInteger(v) && v >= 100 && v <= 230 ? v : null })
              }}
            />
          </label>
          <label className={field}>
            Verein
            <input className={inputClass} value={player.club} maxLength={80} onChange={(e) => change({ club: e.target.value })} />
          </label>
          <label className={field}>
            Mannschaft (z. B. KM, U17)
            <input className={inputClass} value={player.squad} maxLength={40} onChange={(e) => change({ squad: e.target.value })} />
          </label>
          <label className={field}>
            Liga / Klasse
            <input className={inputClass} value={player.league} maxLength={80} onChange={(e) => change({ league: e.target.value })} />
          </label>
          <label className={field}>
            Höchste gespielte Liga
            <input className={inputClass} value={player.highestLeague ?? ''} maxLength={80} onChange={(e) => optional('highestLeague', e.target.value)} />
          </label>
          <label className={field}>
            Beim Verein seit
            <input
              className={`${inputClass} ${sinceOk ? '' : 'border-red-500'}`}
              placeholder="07.2021 oder 2021"
              value={sinceText}
              inputMode="numeric"
              onChange={(e) => {
                setSinceText(e.target.value)
                const v = parseClubSince(e.target.value)
                if (v || e.target.value.trim() === '') {
                  const next: ScoutPlayer = { ...player, updatedAt: Date.now() }
                  if (v) next.clubSince = v
                  else delete next.clubSince
                  onChange(next)
                }
              }}
            />
            {!sinceOk && <span className="text-red-300">So schreiben: 07.2021 oder 2021</span>}
          </label>
          <label className={field}>
            Nationalität
            <input className={inputClass} value={player.nationality ?? ''} maxLength={60} onChange={(e) => optional('nationality', e.target.value)} />
          </label>
          <label className={field}>
            Herkunftsort (Heimat/Wohnort; Entfernung zählt nicht negativ)
            <input className={inputClass} value={player.origin ?? ''} maxLength={80} onChange={(e) => optional('origin', e.target.value)} />
          </label>
        </div>
        <div className="flex flex-wrap gap-4">
          <div className={field}>
            Starker Fuß
            <div className="flex gap-1">
              {FEET.map((f) => (
                <button key={f.key} type="button" aria-pressed={player.foot === f.key} className={toggleButtonClass(player.foot === f.key)} onClick={() => change({ foot: player.foot === f.key ? null : f.key })}>
                  {f.name}
                </button>
              ))}
            </div>
          </div>
          <div className={field}>
            Körperbau
            <div className="flex flex-wrap gap-1">
              {BUILDS.map((b) => (
                <button key={b.key} type="button" aria-pressed={player.build === b.key} className={toggleButtonClass(player.build === b.key)} onClick={() => change({ build: player.build === b.key ? null : b.key })}>
                  {b.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <div className="grid gap-3 lg:grid-cols-2">
        <Section title="Positionen">
          <PositionPicker value={player.positions} onChange={(positions) => change({ positions })} />
          <p className="text-xs text-slate-500">Antippen wählt eine Position aus oder ab. Die zuerst gewählte ist die Hauptposition (★).</p>
          {roleOffers.map((g) => (
            <div key={g.group} className={field} role="group" aria-label={`Spielertyp ${g.group}`}>
              Spielertyp · {g.group}
              <div className="flex flex-wrap gap-1">
                {g.roles.map((r) => {
                  const on = roles.includes(r.key)
                  return (
                    <button
                      key={r.key}
                      type="button"
                      aria-pressed={on}
                      className={toggleButtonClass(on)}
                      onClick={() => {
                        const list = on ? roles.filter((x) => x !== r.key) : [...roles, r.key].slice(0, MAX_ROLES)
                        const next: ScoutPlayer = { ...player, updatedAt: Date.now() }
                        if (list.length) next.roles = list
                        else delete next.roles
                        onChange(next)
                      }}
                    >
                      {r.name}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          {roleOffers.length > 0 && <p className="text-xs text-slate-500">Mehrere Rollen sind möglich.</p>}
        </Section>
        <Section title="Status">
          <div role="radiogroup" aria-label="Status" className="flex flex-wrap gap-1">
            {STATUSES.map((s) => (
              <button key={s.key} type="button" role="radio" aria-checked={player.status === s.key} className={toggleButtonClass(player.status === s.key)} onClick={() => change({ status: s.key })}>
                {s.icon} {s.name}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="Priorität" className="flex flex-wrap gap-1">
            {PRIORITIES.map((p) => (
              <button key={p.key} type="button" role="radio" aria-checked={player.priority === p.key} className={toggleButtonClass(player.priority === p.key)} onClick={() => change({ priority: p.key })}>
                {p.name}
              </button>
            ))}
          </div>
          {player.status === 'signed' && <ScoutToSquad player={player} />}
          <label className={field}>
            Vertrag, Wechselbereitschaft, Kosten
            <textarea className={`${inputClass} min-h-16 py-2 text-sm`} maxLength={1000} value={player.availability} onChange={(e) => change({ availability: e.target.value })} />
          </label>
          <label className={field}>
            Ansprechpartner (nur das Nötigste)
            <input className={inputClass} maxLength={500} value={player.contact} placeholder="z. B. Trainer der U17, über den Sportlichen Leiter" onChange={(e) => change({ contact: e.target.value })} />
          </label>
        </Section>
      </div>

      <Section
        title="Einschätzung"
        extra={
          <span className="flex items-center gap-1 text-xs text-slate-400">
            Ø gesamt <MarkBadge value={overall} />
          </span>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={field}>
            Aktuelles Niveau
            <MarkButtons label="Aktuelles Niveau" value={player.level} onChange={(level) => change({ level })} />
          </div>
          <div className={field}>
            Potenzial
            <MarkButtons label="Potenzial" value={player.potential} onChange={(potential) => change({ potential })} />
          </div>
        </div>
        {fitProfiles.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300">
            {fitProfiles.map((k) => {
              const f = fitOf(player, weightsFor(k, weights))
              return (
                <span key={k} className="flex items-center gap-1" title="Gewichteter Schnitt der Merkmale für dieses Positionsprofil">
                  Eignung {profileName(k)} <MarkBadge value={f.score} /> <span className="text-xs text-slate-500">{f.coverage} % bewertet</span>
                </span>
              )
            })}
          </div>
        )}
        <div className="grid gap-3 lg:grid-cols-2">
          {AREAS.map((a) => (
            <div key={a.key} className="flex flex-col gap-1.5 rounded-lg bg-slate-950/50 p-2">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                <span className="flex-1">{a.name}</span>
                <MarkBadge value={areaAverage(player, a.key)} title={`Ø ${a.name}`} />
              </p>
              {a.criteria.map((c) => (
                <div key={c.key} className="grid grid-cols-[1fr_auto] items-center gap-2">
                  <span className="text-sm leading-tight text-slate-300">{c.name}</span>
                  <MarkButtons
                    label={c.name}
                    value={player.ratings[c.key] ?? 0}
                    onChange={(m) => {
                      const ratings = { ...player.ratings }
                      if (m) ratings[c.key] = m
                      else delete ratings[c.key]
                      change({ ratings })
                    }}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          {MARK_NAMES.slice(1)
            .map((n, i) => `${i + 1} = ${n}`)
            .join(' · ')}
          . Nochmal antippen löscht die Note. Der Schnitt zählt nur, was bewertet ist; jeder Bereich zählt gleich.
        </p>
      </Section>

      <ScoutTransfer player={player} onChange={onChange} />
      <ScoutDeal player={player} today={today} onChange={onChange} />
      <ScoutStats player={player} onChange={onChange} />
      <ScoutVisits player={player} today={today} onChange={onChange} />
      <ScoutReports player={player} today={today} onChange={onChange} />
      <ScoutTrialSection player={player} today={today} onChange={onChange} />
      <ScoutReferences player={player} today={today} onChange={onChange} />
      <ScoutDocs player={player} today={today} onChange={onChange} />
      <ScoutHistory player={player} onChange={onChange} />

      <div className="grid gap-3 lg:grid-cols-2">
        <Section title="Stärken und Schwächen">
          <LinesField key={`s-${player.id}`} label="💪 Stärken (eine pro Zeile)" placeholder={'Schneller Antritt\nStarker linker Fuß'} value={player.strengths} onChange={(strengths) => change({ strengths })} />
          <LinesField key={`w-${player.id}`} label="🔧 Schwächen (eine pro Zeile)" placeholder={'Kopfballspiel\nRückwärtsbewegung'} value={player.weaknesses} onChange={(weaknesses) => change({ weaknesses })} />
        </Section>
        <Section title="Charakter">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Eigenschaften">
            {TRAITS.map((t) => {
              const on = player.traits.includes(t)
              return (
                <button key={t} type="button" aria-pressed={on} className={toggleButtonClass(on)} onClick={() => change({ traits: on ? player.traits.filter((x) => x !== t) : [...player.traits, t] })}>
                  {t}
                </button>
              )
            })}
          </div>
          <label className={field}>
            Eindruck (Auftreten, Körpersprache, Umgang mit Mitspielern und Schiri)
            <textarea className={`${inputClass} min-h-20 py-2 text-sm`} maxLength={4000} value={player.character} onChange={(e) => change({ character: e.target.value })} />
          </label>
        </Section>
      </div>

      <Section title="Notizen und Links">
        <textarea className={`${inputClass} min-h-20 py-2 text-sm`} aria-label="Notizen" maxLength={4000} value={player.notes} onChange={(e) => change({ notes: e.target.value })} />
        <div className="grid gap-2 sm:grid-cols-3">
          {([
            ['oefbLink', 'ÖFB-Profil'],
            ['tmLink', 'Transfermarkt-Profil'],
            ['videoLink', 'Video-/Highlight-Link'],
          ] as const).map(([key, label]) => (
            <label key={key} className={field}>
              {label}
              <input className={inputClass} placeholder="https://…" maxLength={400} defaultValue={player[key] ?? ''} key={`${key}-${player.id}`} onBlur={(e) => link(key, e.target.value)} />
            </label>
          ))}
        </div>
        <LinesField key={`l-${player.id}`} label="🔗 Weitere Links (Video, Spielerprofil; eine pro Zeile, mit https://)" placeholder="https://…" value={player.links} onChange={(links) => change({ links: links.filter((l) => /^https?:\/\//i.test(l)) })} />
        {player.links.length > 0 && (
          <ul className="flex flex-col gap-0.5 text-sm">
            {player.links.map((l) => (
              <li key={l} className="truncate">
                <a href={l} target="_blank" rel="noopener noreferrer" className="text-emerald-300 underline">
                  {l}
                </a>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">{player.updatedAt ? `Zuletzt aktualisiert ${dateText(new Date(player.updatedAt).toISOString().slice(0, 10))}. ` : ''}Bleibt nur auf diesem Gerät (nicht im Google-Drive-Abgleich, aber in der Datensicherung). Bitte nur sportliche Eindrücke festhalten.</p>
        <button type="button" className={dangerButtonClass} onClick={onDelete}>
          🗑 Löschen
        </button>
      </div>
    </div>
  )
}
