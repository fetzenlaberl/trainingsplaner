// Own, neutral emblems for competitions: a shape by kind of competition, a short abbreviation and a
// colour. Deliberately no logos of leagues or associations (protected trademarks) – only the name.

export type EmblemKind = 'league' | 'cup' | 'nation' | 'regional'

export interface Emblem {
  /** 1–4 characters */
  abbr: string
  kind: EmblemKind
  /** #rrggbb */
  color: string
}

/** Known competitions (names as in fixtureSources.ts): abbreviation, kind, colour */
const KNOWN: Record<string, Emblem> = {
  'Premier League': { abbr: 'PL', kind: 'league', color: '#4c1d95' },
  Bundesliga: { abbr: 'BL', kind: 'league', color: '#dc2626' },
  'La Liga': { abbr: 'LL', kind: 'league', color: '#ea580c' },
  'Serie A': { abbr: 'SA', kind: 'league', color: '#1d4ed8' },
  'Ligue 1': { abbr: 'L1', kind: 'league', color: '#0f766e' },
  'Österr. Bundesliga': { abbr: 'ÖBL', kind: 'league', color: '#b91c1c' },
  'Champions League': { abbr: 'CL', kind: 'cup', color: '#1e3a8a' },
  'Europa League': { abbr: 'EL', kind: 'cup', color: '#c2410c' },
  'Conference League': { abbr: 'ECL', kind: 'cup', color: '#15803d' },
  'Nations League': { abbr: 'NL', kind: 'nation', color: '#0e7490' },
  'EM-Qualifikation': { abbr: 'EMQ', kind: 'nation', color: '#1d4ed8' },
  '2. Bundesliga': { abbr: 'BL2', kind: 'league', color: '#991b1b' },
  Championship: { abbr: 'CH', kind: 'league', color: '#334155' },
  'Süper Lig': { abbr: 'SL', kind: 'league', color: '#dc2626' },
  Eredivisie: { abbr: 'ED', kind: 'league', color: '#ea580c' },
  'Liga Portugal': { abbr: 'LP', kind: 'league', color: '#166534' },
  'Copa Libertadores': { abbr: 'LIB', kind: 'cup', color: '#a16207' },
  'Copa Sudamericana': { abbr: 'SUD', kind: 'cup', color: '#1e40af' },
  'Testspiele (Klubs)': { abbr: 'TS', kind: 'cup', color: '#475569' },
  'Länderspiele (Test)': { abbr: 'LS', kind: 'nation', color: '#475569' },
  'MLS (USA)': { abbr: 'MLS', kind: 'league', color: '#1e3a8a' },
  'Liga MX': { abbr: 'MX', kind: 'league', color: '#166534' },
  'Brasileirão': { abbr: 'BR', kind: 'league', color: '#15803d' },
  'Saudi Pro League': { abbr: 'SPL', kind: 'league', color: '#166534' },
  'Scottish Premiership': { abbr: 'SP', kind: 'league', color: '#1e3a8a' },
}

const PALETTE = ['#1d4ed8', '#b91c1c', '#15803d', '#7c3aed', '#c2410c', '#0f766e', '#a16207', '#be185d', '#334155']

const REGIONAL = /(nöfv|noefv|landesliga|gebietsliga|klasse|regionalliga|unterhaus|reserve|nachwuchs|u\d{2}|wfv|ofv|stfv|kfv|sfv|tfv|vfv|bfv)/i
const NATION = /(länderspiel|nations|em-|wm-|euro|world cup|weltmeister|europameister|nationalteam)/i
const CUP = /(cup|pokal|champions|europa|conference|copa|supercup|trophy)/i

/** "1. Klasse Nordwest" → "1KN", "Gebietsliga West" → "GW", "Bundesliga" → "B" (letters of the words, up to 3) */
export function abbreviate(name: string): string {
  const words = name.replace(/[()]/g, ' ').split(/[\s\-/]+/).filter((w) => w && !/^(der|die|das|des|de|la|le|of|und|&)$/i.test(w))
  const parts = words.map((w) => (/^\d/.test(w) ? w.replace(/\D.*$/, '') : w[0].toUpperCase()))
  const out = parts.join('').slice(0, 3)
  return out || '?'
}

function hashColor(name: string): string {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

/** The emblem of a competition; `color` (from "Farben der Wettbewerbe") wins over the default. */
export function emblemOf(name: string, color?: string): Emblem {
  const known = KNOWN[name]
  const kind: EmblemKind = known?.kind ?? (REGIONAL.test(name) ? 'regional' : NATION.test(name) ? 'nation' : CUP.test(name) ? 'cup' : 'league')
  return { abbr: known?.abbr ?? abbreviate(name), kind, color: color ?? known?.color ?? hashColor(name) }
}
