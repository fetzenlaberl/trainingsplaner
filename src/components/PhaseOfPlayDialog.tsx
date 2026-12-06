import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { renderSceneToCanvas } from '../export/renderDrill'
import { PLAYER_COLORS } from '../items/palette'
import {
  ATTACK_TARGETS,
  BALL_SIDES,
  BALL_STARTS,
  BLOCK_HEIGHTS,
  clampPhases,
  COUNTER_TARGETS,
  defaultPhaseOptions,
  effectiveBuildUp,
  findFormation,
  JOKER_PLACES,
  PHASE_AREAS,
  PHASE_COUNTS,
  PLAYER_COUNTS,
  phaseOfPlayDrill,
  sequenceSteps,
  type BallSide,
  type BallStart,
  type BlockHeight,
  type JokerPlace,
  type PhaseArea,
  type PhaseLabels,
  type PhaseOptions,
  type PhaseTarget,
  type PhaseTeam,
} from '../model/phaseOfPlay'
import { buildUpsFor, type BuildUpShape } from '../model/phaseOfPlayShapes'
import { DEFAULT_RULES, PHASE_RULES, ZONE_MARKINGS, type PhaseRule, type ZoneMarking } from '../model/phaseOfPlayRules'
import { changePhaseArea, clampTargetCount, gameFormLine, MAX_TARGET_COUNT, MIN_TARGET_COUNT, targetHasCount } from '../model/phaseOfPlayForm'
import type { Drill } from '../model/types'
import { FORMATION_GROUPS, FORMATIONS } from '../teams/formations'
import type { NameStyle, Team } from '../teams/team'
import { listTeams } from '../teams/teamDb'
import { ColorSwatches } from './controls'
import { buttonClass, inputClass } from './ui'

/** Preview resolution in pixels per meter (full field ≈ 630 × 410 px). */
const PREVIEW_SCALE = 6
/** Waits this long after the last change before drawing the preview again. */
const PREVIEW_DELAY_MS = 150

const LABEL_CHOICES: { value: PhaseLabels; label: string }[] = [
  { value: 'positions', label: 'Positionen' },
  { value: 'numbers', label: 'Nummern' },
  { value: 'none', label: 'Keine' },
]

const NAME_CHOICES: { value: NameStyle; label: string }[] = [
  { value: 'none', label: 'Keine' },
  { value: 'initials', label: 'Initialen' },
  { value: 'full', label: 'Voll' },
]

const JOKER_COUNTS: { value: '0' | '1' | '2'; label: string }[] = [
  { value: '0', label: 'Keine' },
  { value: '1', label: '1' },
  { value: '2', label: '2' },
]

const primaryClass = buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600')

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-slate-800 p-3">
      <h3 className="text-sm font-medium text-slate-300">{title}</h3>
      {children}
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
      <span className="min-w-24">{label}</span>
      {children}
    </label>
  )
}

/** Buttons for a few choices (one is pressed). */
function Choice<T extends string>({ label, options, value, onChange, disabled = false }: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  disabled?: boolean
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
      <span className="min-w-24">{label}</span>
      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-800 p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`min-h-8 rounded-md px-2 text-sm disabled:opacity-40 ${
              value === o.value ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function FormationSelect({ label, value, onChange }: { label: string; value: string; onChange: (key: string) => void }) {
  return (
    <Field label="Formation">
      <select className={inputClass} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {FORMATION_GROUPS.map((group) => (
          <optgroup key={group.key} label={group.label}>
            {FORMATIONS.filter((f) => f.group === group.key).map((f) => (
              <option key={f.key} value={f.key}>
                {f.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </Field>
  )
}

/** Formation, squad (or neutral players) and color of one team. */
function TeamFields({ label, team, teams, onChange }: { label: string; team: PhaseTeam; teams: Team[]; onChange: (team: PhaseTeam) => void }) {
  return (
    <>
      <FormationSelect label={`${label}: Formation`} value={team.formation} onChange={(formation) => onChange({ ...team, formation })} />
      <Field label="Mannschaft">
        <select
          className={inputClass}
          aria-label={`${label}: Mannschaft`}
          value={team.team?.id ?? ''}
          onChange={(e) => {
            const chosen = teams.find((t) => t.id === e.target.value) ?? null
            // A squad brings its own team color; it can be changed afterwards.
            onChange({ ...team, team: chosen, color: chosen?.color ?? team.color })
          }}
        >
          <option value="">Neutral (ohne Namen)</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Spieler">
        <select
          className={inputClass}
          aria-label={`${label}: Spieler`}
          title="Feldspieler ohne Torwart"
          value={team.players ?? ''}
          onChange={(e) => onChange({ ...team, players: e.target.value === '' ? null : Number(e.target.value) })}
        >
          {PLAYER_COUNTS.map((n) => (
            <option key={n ?? 'all'} value={n ?? ''}>
              {n === null ? 'Alle der Formation' : `${n} Feldspieler`}
            </option>
          ))}
        </select>
      </Field>
      <ColorSwatches label="Farbe" colors={PLAYER_COLORS} value={team.color} onSelect={(color) => onChange({ ...team, color })} />
    </>
  )
}

/** Target choice with the number of goals (only for mini goals and cone goals). */
function TargetFields({ label, options, target, count, onTarget, onCount }: {
  label: string
  options: { value: PhaseTarget; label: string }[]
  target: PhaseTarget
  count: number
  onTarget: (target: PhaseTarget) => void
  onCount: (count: number) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Field label={label}>
        <select className={inputClass} aria-label={label} value={target} onChange={(e) => onTarget(e.target.value as PhaseTarget)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
      {targetHasCount(target) && (
        <div role="group" aria-label={`${label}: Anzahl`} className="flex items-center gap-1">
          <button type="button" className={buttonClass} aria-label="Ein Tor weniger" disabled={count <= MIN_TARGET_COUNT} onClick={() => onCount(clampTargetCount(count - 1))}>
            −
          </button>
          <span className="w-12 text-center text-sm text-slate-200 tabular-nums">{count} Tore</span>
          <button type="button" className={buttonClass} aria-label="Ein Tor mehr" disabled={count >= MAX_TARGET_COUNT} onClick={() => onCount(clampTargetCount(count + 1))}>
            +
          </button>
        </div>
      )}
    </div>
  )
}

/** Small picture of the drill, drawn again shortly after every change. */
function Preview({ drill }: { drill: Drill }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let current = true
    const timer = window.setTimeout(() => {
      renderSceneToCanvas(drill.fieldType, drill.pitch, drill.scenes[0], PREVIEW_SCALE, drill.images)
        .then((canvas) => {
          // An older picture never replaces a newer one.
          if (current) setSrc(canvas.toDataURL('image/jpeg', 0.85))
        })
        .catch(() => {
          if (current) setSrc(null)
        })
    }, PREVIEW_DELAY_MS)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [drill])
  const gameForm = gameFormLine(drill.description)
  return (
    <figure className="flex flex-col gap-1.5">
      <div className="flex aspect-[105/68] w-full items-center justify-center overflow-hidden rounded-lg bg-slate-950">
        {src ? <img src={src} alt="Vorschau der Übung" className="h-full w-full object-contain" /> : <span className="text-sm text-slate-500">Vorschau …</span>}
      </div>
      <figcaption className="flex flex-col gap-0.5">
        {gameForm && <span className="text-sm font-medium text-slate-100">{gameForm}</span>}
        <span className="text-xs text-slate-400">Alles lässt sich nach dem Erstellen verschieben und ändern.</span>
      </figcaption>
    </figure>
  )
}

/**
 * Phase-of-Play builder: part of the pitch, both teams with formation, block height of the
 * opponent, ball start and targets; shows a preview and opens the drill.
 */
export function PhaseOfPlayDialog({ onChoose, onClose }: { onChoose: (drill: Drill) => void; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const [options, setOptions] = useState<PhaseOptions>(() => defaultPhaseOptions())
  const [teams, setTeams] = useState<Team[]>([])
  useEffect(() => {
    let current = true
    listTeams().then(
      (list) => current && setTeams(list),
      () => {}, // Without saved squads only neutral players are offered.
    )
    return () => {
      current = false
    }
  }, [])

  const drill = useMemo(() => phaseOfPlayDrill(options), [options])
  const change = (c: Partial<PhaseOptions>) => setOptions((o) => ({ ...o, ...c }))
  const anySquad = !!options.attack.team || !!options.defence.team

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="phase-of-play-title"
        className="outline-none flex max-h-full w-full max-w-5xl flex-col gap-4 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
      >
        <div>
          <h2 id="phase-of-play-title" className="text-base font-semibold text-white">
            Phase of Play
          </h2>
          <p className="text-xs text-slate-400">Beide Teams stehen in ihrer Grundordnung im gewählten Feldteil, der Aufbau ist fixiert.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          {/* Below 1024 px the preview comes first, the choices below it. */}
          <div className="lg:order-2">
            <div className="flex flex-col gap-3 lg:sticky lg:top-0">
              <Preview drill={drill} />
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" className={buttonClass} onClick={onClose}>
                  Abbrechen
                </button>
                <button type="button" className={primaryClass} onClick={() => onChoose(drill)}>
                  Übung erstellen
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:order-1">
            <Section title="Feldteil">
              <select
                className={inputClass}
                aria-label="Feldteil"
                value={options.sequence ? 'full' : options.area}
                disabled={options.sequence === true}
                onChange={(e) => setOptions((o) => changePhaseArea(o, e.target.value as PhaseArea))}
              >
                {PHASE_AREAS.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-sm text-slate-400">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={options.sequence === true}
                  onChange={(e) => change({ sequence: e.target.checked })}
                />
                Als Szenenfolge auf dem ganzen Feld (Phase für Phase nach vorne)
              </label>
              {options.sequence && (
                <>
                  <Field label="Phasen">
                    <select
                      className={inputClass}
                      aria-label="Anzahl der Phasen"
                      value={clampPhases(options.phases)}
                      onChange={(e) => change({ phases: Number(e.target.value) })}
                    >
                      {PHASE_COUNTS.map((n) => (
                        <option key={n} value={n}>
                          {PHASE_COUNT_LABELS[n]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <p className="text-xs text-slate-500">
                    {sequenceSteps(options.ballStart, options.phases).map((step) => step.caption).join(' → ')}. Der Gegner fällt von hoch nach tief zurück. Die Vorschau zeigt Szene 1, die Animation alle.
                  </p>
                </>
              )}
            </Section>

            <Section title="Team in Ballbesitz">
              <TeamFields label="Team in Ballbesitz" team={options.attack} teams={teams} onChange={(attack) => change({ attack })} />
              <Field label="Aufbau-Struktur">
                <select
                  className={inputClass}
                  aria-label="Aufbau-Struktur"
                  value={effectiveBuildUp(options)}
                  onChange={(e) => change({ buildUp: e.target.value as BuildUpShape })}
                >
                  {buildUpsFor(findFormation(options.attack.formation).slots).map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </Field>
            </Section>

            <Section title="Gegner">
              <TeamFields label="Gegner" team={options.defence} teams={teams} onChange={(defence) => change({ defence })} />
              <Choice<BlockHeight>
                label="Blockhöhe"
                options={BLOCK_HEIGHTS}
                value={options.block}
                onChange={(block) => change({ block })}
                disabled={options.sequence === true}
              />
            </Section>

            <Section title="Joker (spielen mit dem Team in Ballbesitz)">
              <Choice<'0' | '1' | '2'>
                label="Joker"
                options={JOKER_COUNTS}
                value={String(options.jokers ?? 0) as '0' | '1' | '2'}
                onChange={(n) => change({ jokers: Number(n) })}
              />
              {(options.jokers ?? 0) > 0 && (
                <Choice<JokerPlace> label="Platz" options={JOKER_PLACES} value={options.jokerPlace ?? 'centre'} onChange={(jokerPlace) => change({ jokerPlace })} />
              )}
            </Section>

            <Section title="Regeln und Zonen">
              <Choice<ZoneMarking> label="Zonen" options={ZONE_MARKINGS} value={options.zones ?? 'none'} onChange={(zones) => change({ zones })} />
              <div role="group" aria-label="Regeln" className="grid grid-cols-1 gap-1 text-sm text-slate-400 sm:grid-cols-2">
                {PHASE_RULES.map((rule) => {
                  const rules = options.rules ?? DEFAULT_RULES
                  return (
                    <label key={rule.value} className="flex items-center gap-2" title={rule.text}>
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={rules.includes(rule.value)}
                        onChange={(e) =>
                          change({
                            rules: e.target.checked
                              ? PHASE_RULES.map((r) => r.value).filter((v): v is PhaseRule => v === rule.value || rules.includes(v))
                              : rules.filter((v) => v !== rule.value),
                          })
                        }
                      />
                      {rule.label}
                    </label>
                  )
                })}
              </div>
            </Section>

            <Section title="Spielidee">
              <Field label="Ball beginnt bei">
                <select className={inputClass} aria-label="Ball beginnt bei" value={options.ballStart} onChange={(e) => change({ ballStart: e.target.value as BallStart })}>
                  {BALL_STARTS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Choice<BallSide> label="Ballseite" options={BALL_SIDES} value={options.ballSide ?? 'centre'} onChange={(ballSide) => change({ ballSide })} />
              <TargetFields
                label="Ziel"
                options={ATTACK_TARGETS}
                target={options.target}
                count={options.targetCount}
                onTarget={(target) => change({ target })}
                onCount={(targetCount) => change({ targetCount })}
              />
              <TargetFields
                label="Konterziel"
                options={COUNTER_TARGETS}
                target={options.counter}
                count={options.counterCount}
                onTarget={(counter) => change({ counter })}
                onCount={(counterCount) => change({ counterCount })}
              />
            </Section>

            <Section title="Beschriftung">
              <Choice<PhaseLabels> label="Spieler" options={LABEL_CHOICES} value={options.labels} onChange={(labels) => change({ labels })} />
              <Choice<NameStyle> label="Namen" options={NAME_CHOICES} value={options.nameStyle} onChange={(nameStyle) => change({ nameStyle })} disabled={!anySquad} />
              {!anySquad && <p className="text-xs text-slate-500">Namen gibt es, wenn oben eine Mannschaft gewählt ist.</p>}
            </Section>

            <Section title="Titel (optional)">
              <input
                className={inputClass}
                aria-label="Titel"
                maxLength={120}
                placeholder={`Phase of Play – ${findFormation(options.attack.formation).name} gegen ${findFormation(options.defence.formation).name}`}
                value={options.title ?? ''}
                onChange={(e) => change({ title: e.target.value })}
              />
            </Section>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Short description of each choice in the "Phasen" list. */
const PHASE_COUNT_LABELS: Record<number, string> = {
  3: '3 Phasen – Aufbau, Vorwärtsspiel, letztes Drittel',
  4: '4 Phasen – mit Spieleröffnung in die 2. Linie',
  5: '5 Phasen – dazu Abschluss',
  6: '6 Phasen – dazu Umschalten nach Ballverlust',
}
