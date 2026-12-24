// Empty pitches for every stadium turf (whole and half pitch). They open from above; the button
// "3D-Ansicht" shows them with a camera from the stand. Own drawings.

import type { PitchColor } from '../../field/pitchStyle'
import { builder } from '../fieldTemplates'
import type { Drill } from '../types'
import { inPerspective, measuredCamera, pitchDrill } from './helpers'

export const STADIUM_TURFS: { color: PitchColor; name: string; look: string }[] = [
  { color: 'grassPro', name: 'Querstreifen', look: 'Klassisch gemäht, Streifen quer' },
  { color: 'grassProAlong', name: 'Längsstreifen', look: 'Streifen von Tor zu Tor' },
  { color: 'grassProCheck', name: 'Karo', look: 'Karo-Muster' },
  { color: 'grassProPlain', name: 'ohne Streifen', look: 'Gleichmäßig grün' },
  { color: 'grassProLight', name: 'hell', look: 'Helles Grün mit Streifen' },
  { color: 'grassProDark', name: 'dunkel', look: 'Dunkles Grün mit Streifen' },
  { color: 'grassProEmerald', name: 'smaragd', look: 'Blaugrün mit Streifen' },
  { color: 'grassProOlive', name: 'oliv', look: 'Gelbgrün mit Streifen' },
]

/** Empty whole pitch, or the half with the goal at the top, with a stadium turf. */
export function stadiumTurfPitch(name: string, color: PitchColor, half: boolean): Drill {
  const drill = pitchDrill(name, half ? 'halfRight' : 'full', builder({ length: 105, width: 68 }), {
    description: `Leeres ${half ? 'Halbfeld (Tor oben)' : 'Spielfeld 105 × 68 m'} mit Stadion-Rasen. Mit „3D-Ansicht“ von der Tribüne gesehen; Rasen, Linien und Bande lassen sich im Feld-Fenster ändern.`,
    players: null,
    area: 'tactic',
    category: null,
    pitch: { color },
  })
  return inPerspective(drill, { ...(half ? measuredCamera(55, 1.6) : measuredCamera(56, 2)), on: false })
}
