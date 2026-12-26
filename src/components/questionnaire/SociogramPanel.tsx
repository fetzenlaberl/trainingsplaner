import { useState } from 'react'
import { buildSociogram, circleLayout, type EdgeKind } from '../../questionnaire/sociogram'
import type { FormData } from '../../questionnaire/questionnaire'
import { buttonClass, toggleButtonClass } from '../ui'

const KINDS: { kind: EdgeKind; name: string; color: string }[] = [
  { kind: 'room', name: 'Zimmer', color: '#38bdf8' },
  { kind: 'command', name: 'Kommando', color: '#f59e0b' },
  { kind: 'captain', name: 'Kapitän', color: '#f43f5e' },
]

/** Sociogram for the trainer team: who chose whom. Hidden until the trainer opens it, and again when he leaves the tab. */
export function SociogramPanel({ form }: { form: FormData }) {
  const [open, setOpen] = useState(false)
  const [layers, setLayers] = useState<Record<EdgeKind, boolean>>({ room: true, command: false, captain: false })
  const [focus, setFocus] = useState('')

  if (!open) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-amber-700 bg-amber-950/40 p-4">
        <p className="text-sm text-amber-100">
          Das Soziogramm zeigt, welcher Spieler wen für Zimmer, Kommando und Kapitän gewählt hat. Es ist nur für das Trainerteam gedacht: nicht zeigen, nicht ausdrucken, nicht weitergeben. Die Auswahl steht nur auf diesem Gerät.
        </p>
        <button type="button" className={buttonClass} onClick={() => setOpen(true)}>
          👁 Soziogramm anzeigen
        </button>
      </div>
    )
  }

  const s = buildSociogram(form)
  if (s.nodes.length < 2) return <p className="text-sm text-slate-400">Noch zu wenige Namen: es braucht mindestens zwei Spieler im Kader oder Bögen.</p>
  const pos = circleLayout(s.nodes.length)
  const at = (name: string) => pos[s.nodes.indexOf(name)]
  const maxVotes = Math.max(1, ...s.votes.map((v) => v.total))
  const shown = s.edges.filter((e) => layers[e.kind] && (!focus || e.from === focus || e.to === focus))
  const isMutual = (a: string, b: string) => s.mutualRoom.some(([x, y]) => (x === a && y === b) || (x === b && y === a))

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {KINDS.map((k) => (
          <button key={k.kind} type="button" aria-pressed={layers[k.kind]} className={toggleButtonClass(layers[k.kind])} onClick={() => setLayers({ ...layers, [k.kind]: !layers[k.kind] })}>
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: k.color }} /> {k.name}
          </button>
        ))}
        <button type="button" className={buttonClass} onClick={() => setOpen(false)}>
          🙈 Ausblenden
        </button>
      </div>
      <svg viewBox="0 0 100 100" className="w-full max-w-xl self-center rounded-lg bg-slate-900" role="img" aria-label="Soziogramm">
        <defs>
          {KINDS.map((k) => (
            <marker key={k.kind} id={`arrow-${k.kind}`} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="3.5" markerHeight="3.5" orient="auto">
              <path d="M0 0 L6 3 L0 6 z" fill={k.color} />
            </marker>
          ))}
        </defs>
        {shown.map((e, i) => {
          const a = at(e.from)
          const b = at(e.to)
          if (!a || !b) return null
          const k = KINDS.find((x) => x.kind === e.kind)!
          const dx = b.x - a.x
          const dy = b.y - a.y
          const len = Math.hypot(dx, dy) || 1
          const r = 4.5
          const mutual = e.kind === 'room' && isMutual(e.from, e.to)
          return (
            <line key={i} x1={a.x * 100 + (dx / len) * r} y1={a.y * 100 + (dy / len) * r} x2={b.x * 100 - (dx / len) * (r + 1)} y2={b.y * 100 - (dy / len) * (r + 1)} stroke={k.color} strokeWidth={mutual ? 1.2 : 0.5} strokeOpacity={mutual ? 1 : 0.7} markerEnd={`url(#arrow-${e.kind})`} />
          )
        })}
        {s.votes.map((v) => {
          const p = at(v.name)
          const radius = 3 + (v.total / maxVotes) * 3
          return (
            <g key={v.name} onClick={() => setFocus(focus === v.name ? '' : v.name)} className="cursor-pointer">
              <circle cx={p.x * 100} cy={p.y * 100} r={radius} fill={v.known ? (v.total === 0 ? '#475569' : '#10b981') : '#a78bfa'} stroke={focus === v.name ? '#fff' : '#0f172a'} strokeWidth={0.6} />
              <text x={p.x * 100} y={p.y * 100 + radius + 3.4} textAnchor="middle" fontSize={2.6} fill="#e2e8f0">
                {v.name.length > 14 ? `${v.name.slice(0, 13)}…` : v.name}
              </text>
            </g>
          )
        })}
      </svg>
      <p className="text-xs text-slate-400">Pfeil: „wählt“. Größe = erhaltene Stimmen. Grau = von niemandem gewählt, violett = Name nicht im Kader. Tippe einen Spieler an, um nur seine Pfeile zu sehen. Dicke Linie = gegenseitig als Zimmerpartner gewählt.</p>

      <section className="overflow-x-auto rounded-lg border border-slate-700 bg-slate-900 p-3">
        <h3 className="mb-2 font-semibold text-white">Stimmen je Spieler</h3>
        <table className="w-full text-sm text-slate-200">
          <thead className="text-left text-xs text-slate-400">
            <tr>
              <th>Spieler</th>
              <th>Zimmer</th>
              <th>Kommando</th>
              <th>Kapitän</th>
              <th>Gesamt</th>
            </tr>
          </thead>
          <tbody>
            {s.votes.map((v) => (
              <tr key={v.name} className={v.known ? '' : 'text-violet-300'}>
                <td>{v.name}</td>
                <td>{v.room}</td>
                <td>{v.command}</td>
                <td>{v.captain}</td>
                <td className="font-semibold">{v.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-slate-200">
        <p>
          <b className="text-white">Gegenseitige Zimmerpartner:</b> {s.mutualRoom.length ? s.mutualRoom.map(([a, b]) => `${a} + ${b}`).join(', ') : 'keine'}
        </p>
        <p className="mt-1">
          <b className="text-white">Von niemandem gewählt:</b> {s.unchosen.length ? s.unchosen.join(', ') : 'niemand'}
          {s.unchosen.length > 0 && <span className="text-slate-400"> (ein Hinweis für ein Gespräch, kein Urteil; vielleicht fehlt noch ihr Bogen oder sie sind neu)</span>}
        </p>
        {s.unknown.length > 0 && (
          <p className="mt-1 text-violet-300">
            <b>Namen ohne Treffer im Kader:</b> {s.unknown.join(', ')} (Tippfehler? Kader unter „Vorlage“ ergänzen.)
          </p>
        )}
      </section>
    </div>
  )
}
