// More ready-made fields: zone layouts of the big pitch, running drills, small-sided games and
// tactical structures. Only the set-up (sizes, goals, positions) is taken over from common
// coaching ideas; everything is drawn with the app's own items, lines and zones.
//
// The drawings live in ./extraTemplates/ (one file per group); this file holds the catalog and
// re-exports the helpers so existing imports keep working.

import {
  buildUpRedZone,
  buildUpToMidfield,
  buildUpTwoGoals,
  buildUpVsPress,
  centralBuildUp,
  centreBackGame,
  channels231,
  counterThreePhases,
  eightVsEight,
  fivePlusKeeperVsSix,
  fourRondos,
  halfSpaceEndZones,
  highPressFull,
  nineVsSix,
  overloadHalves,
  possessionThreeVsTwo,
  pressingThirds,
  runsInBehind,
  sixGoals,
  squareFive,
  squareOutside,
  squareTwoPlusTwo,
  tenVsSix,
  thirdManAttackDefence,
  twoHalves,
  waveTransitions,
} from './extraTemplates/games'
import {
  phaseBackToBack,
  phaseEndZoneGates,
  phaseEndZones,
  phaseFiveLanes,
  phaseRetreatLine,
  phaseThreeQuarterNarrow,
  phaseThreeTeams,
  phaseTwoThirds,
} from './extraTemplates/phases'
import {
  blockTheLine,
  closestPresses,
  counterPressEight,
  counterPressMiniGoals,
  decisionDistances,
} from './extraTemplates/pressing'
import {
  eightEightFourGoals,
  eightEightMidBlock,
  fiveFivePlusOne,
  fourFourFour,
  nineNinePlusFive,
  pentagonRondo,
  rondoEightTwo,
  rondoIntoAttack,
  rondoToFinish,
  rotationRondo,
  squareBeforeBox,
  switchRondo,
  wallPlayersRondo,
} from './extraTemplates/rondos'
import { boxToBoxRuns, boxToBoxSprints, shuttleRuns, wSprints } from './extraTemplates/running'
import {
  buildUpRole,
  connections325,
  halfSpaceRuns,
  lanes235,
  midBlock442,
  midBlock4231,
  oneUnitThirds,
  plusOne,
  rotation325,
  structure325,
  superiority3223,
  threeOneSix,
  widthAndDepth,
} from './extraTemplates/tactics'
import { compactSquare, finishingPerspective, pressureBeforeBox, preparationPerspective, wingOneVsOne } from './extraTemplates/perspective'
import { perspectiveEndZones, perspectiveKaroFull, perspectiveKaroGoal, perspectiveKaroStand, perspectiveKaroStripes, perspectiveSideZones, perspectiveFinishingField, perspectiveHalfField, perspectiveLongField, perspectiveRondoSquare, perspectiveSmallSided, perspectiveSquareField, perspectiveStadiumAttack, perspectiveArenaDark, perspectiveArenaGreen, boardRingGreen, perspectiveStadiumFull, perspectiveStadiumHalf, perspectiveTvThird } from './extraTemplates/perspectiveFields'
import { STADIUM_TURFS, stadiumTurfPitch } from './extraTemplates/stadiumTurfs'
import {
  funinoField,
  hallHandball,
  nineAside,
  sevenAside,
  twoVsTwoField,
  twoPitches,
  fourPitches,
} from './extraTemplates/youth'
import { diagonalZones, lanesWithBoxes, middleBlock, zonesGrid } from './extraTemplates/zoning'
import { TRAINER_ZONE_SETS, trainerZoneDrill } from './extraTemplates/trainerZones'
import type { Drill } from './types'
export * from './extraTemplates/helpers'
export * from './extraTemplates/zoning'
export * from './extraTemplates/trainerZones'
export * from './extraTemplates/running'
export * from './extraTemplates/games'
export * from './extraTemplates/tactics'
export * from './extraTemplates/rondos'
export * from './extraTemplates/pressing'
export * from './extraTemplates/phases'
export * from './extraTemplates/youth'
export * from './extraTemplates/perspective'
export * from './extraTemplates/perspectiveFields'
export * from './extraTemplates/stadiumTurfs'

export type ExtraGroup = 'stadiumTurfs' | 'zoning' | 'trainerZones' | 'phases' | 'youth' | 'running' | 'rondos' | 'games' | 'pressing' | 'tactics' | 'perspective' | 'perspectiveFields'

export const EXTRA_GROUPS: { group: ExtraGroup; title: string }[] = [
  { group: 'stadiumTurfs', title: 'Stadionrasen (leere Spielfelder)' },
  { group: 'zoning', title: 'Raumaufteilung Großfeld' },
  { group: 'trainerZones', title: 'Raumaufteilung der Trainer (Kreise)' },
  { group: 'phases', title: 'Phase of Play – Spielfelder' },
  { group: 'youth', title: 'Halle, Kinder- und Jugendfelder' },
  { group: 'running', title: 'Laufübungen' },
  { group: 'rondos', title: 'Rondos und Positionsspiel' },
  { group: 'games', title: 'Spielformen' },
  { group: 'pressing', title: 'Pressing und Gegenpressing' },
  { group: 'tactics', title: 'Taktik und Aufstellung' },
  { group: 'perspective', title: 'Perspektive (3D)' },
  { group: 'perspectiveFields', title: 'Spielfelder in Perspektive (3D)' },
]

export interface ExtraTemplate {
  key: string
  group: ExtraGroup
  name: string
  hint: string
  build: (name: string) => Drill
}

export const EXTRA_TEMPLATES: ExtraTemplate[] = [
  ...[false, true].flatMap((half) =>
    STADIUM_TURFS.map((t) => ({
      key: `turf-${t.color}-${half ? 'half' : 'full'}`,
      group: 'stadiumTurfs' as const,
      name: `${half ? 'Halbfeld' : 'Ganzes Feld'}: Stadionrasen ${t.name}`,
      hint: half ? `${t.look}, Tor oben` : t.look,
      build: (name: string) => stadiumTurfPitch(name, t.color, half),
    })),
  ),
  { key: 'zonesGrid', group: 'zoning', name: 'Zonen 3 × 5 (gestrichelt)', hint: 'Querlinien an Strafräumen und Dritteln', build: zonesGrid },
  { key: 'lanesBoxes', group: 'zoning', name: 'Korridore mit Flügelkästen', hint: '5 Korridore zwischen den Strafräumen', build: lanesWithBoxes },
  { key: 'diagonal', group: 'zoning', name: 'Zonen mit Schräglinien zum Tor', hint: 'Gefährliche Räume vor dem Tor', build: diagonalZones },
  { key: 'middleBlock', group: 'zoning', name: 'Mittlerer Block', hint: 'Kompakt verteidigen, verschieben', build: middleBlock },
  ...TRAINER_ZONE_SETS.map((set) => ({
    key: `trainerZones-${set.key}`,
    group: 'trainerZones' as const,
    name: `${set.name}: Räume als Kreise`,
    hint: `${set.circles.length} Kreise, frei verschiebbar (Rekonstruktion)`,
    build: (name: string) => trainerZoneDrill(set.key, name),
  })),
  { key: 'phaseTwoThirds', group: 'phases', name: '2/3-Feld: Tor gegen 3 Minitore', hint: 'Aufbau vom Torwart, 70 m', build: phaseTwoThirds },
  { key: 'phaseFiveLanes', group: 'phases', name: 'Tor gegen 3 Minitore, 5 Korridore', hint: '60 m, Flügel, Halbräume, Zentrum', build: phaseFiveLanes },
  { key: 'phaseEndZones', group: 'phases', name: 'Endzonen mit je 3 Minitoren', hint: '60 m, Torwart in jeder Endzone', build: phaseEndZones },
  { key: 'phaseThreeQuarter', group: 'phases', name: '3/4-Feld, Strafraumbreite', hint: 'Zonen 20 / 25 / 20 m, zwei Tore', build: phaseThreeQuarterNarrow },
  { key: 'phaseGates', group: 'phases', name: 'Endzonen mit Hütchentoren', hint: 'Zwei kleine Tore außen, ein großes zentral', build: phaseEndZoneGates },
  { key: 'phaseBackToBack', group: 'phases', name: 'Tore Rücken an Rücken', hint: 'Verlagern über den Mittelkorridor', build: phaseBackToBack },
  { key: 'phaseThreeTeams', group: 'phases', name: 'Durchspielen in die dritte Mannschaft', hint: '6 gegen 6 + 6 auf dem Großfeld', build: phaseThreeTeams },
  { key: 'phaseRetreat', group: 'phases', name: 'Halbfeld mit Rückzugslinie', hint: '2 Minitore an der Mittellinie', build: phaseRetreatLine },
  { key: 'hallHandball', group: 'youth', name: 'Sporthalle mit Handball-Linien', hint: '40 × 20 m, 6-m-Raum, 9-m-Linie', build: hallHandball },
  { key: 'funino', group: 'youth', name: 'Funino 3 gegen 3', hint: 'ca. 25 × 20 m, 4 Minitore, Schusszonen', build: funinoField },
  { key: 'twoVsTwo', group: 'youth', name: '2 gegen 2 (G-Jugend)', hint: 'ca. 16 × 20 m, 4 Minitore', build: twoVsTwoField },
  { key: 'sevenAside', group: 'youth', name: 'Kleinfeld 7 gegen 7', hint: 'ca. 55 × 35 m, Jugendtore 5 × 2 m', build: sevenAside },
  { key: 'nineAside', group: 'youth', name: 'Feld 9 gegen 9 (D-Jugend)', hint: 'ca. 70 × 50 m, Strafraum 12 m', build: nineAside },
  { key: 'twoPitches', group: 'youth', name: '2 Spielfelder nebeneinander', hint: 'je ca. 70 × 50 m, alle Linien', build: twoPitches },
  { key: 'fourPitches', group: 'youth', name: '4 Spielfelder', hint: 'je ca. 55 × 40 m, zwei Reihen', build: fourPitches },
  { key: 'shuttle', group: 'running', name: 'Pendelläufe Halbfeld', hint: '3 × 135 m hohe Intensität', build: shuttleRuns },
  { key: 'boxRuns', group: 'running', name: 'Strafraum zu Strafraum (Runden)', hint: 'Sprint lang, traben kurz – 8 Runden', build: boxToBoxRuns },
  { key: 'boxSprints', group: 'running', name: 'Box-to-Box-Sprints', hint: '6 Sprints hin und zurück', build: boxToBoxSprints },
  { key: 'wSprints', group: 'running', name: 'W-Sprints', hint: '3 Hütchen an der Mittellinie', build: wSprints },
  { key: 'square4', group: 'games', name: 'Quadrat 4:4 + 4 Außenspieler', hint: 'Ballbesitz, 20 × 20 m', build: squareOutside },
  { key: 'square5', group: 'games', name: 'Quadrat 5:5', hint: 'Ballbesitz ohne Tore, 22 × 22 m', build: squareFive },
  { key: 'square2', group: 'games', name: 'Quadrat 2+2 gegen 2+2', hint: 'Durchspielen von Außen zu Außen', build: squareTwoPlusTwo },
  { key: 'halves', group: 'games', name: '2:1 in zwei Hälften', hint: 'Zusammen 4:2, 30 × 20 m', build: twoHalves },
  { key: 'sixGoals', group: 'games', name: '6-Tore-Spiel 6:6 + 6', hint: 'Gerichteter Ballbesitz, 45 × 32 m', build: sixGoals },
  { key: 'nineSix', group: 'games', name: '9:6 auf dem Halbfeld', hint: 'Verlagern und abschließen, Konter auf 2 Minitore', build: nineVsSix },
  { key: 'rondos', group: 'games', name: '4 × Rondo 3:1', hint: 'Aufwärmen, 4 Felder 12 × 12 m', build: fourRondos },
  { key: 'tenSix', group: 'games', name: 'Ballbesitz 10:6', hint: 'In Grundordnung, 44 × 32 m', build: tenVsSix },
  { key: 'into3v2', group: 'games', name: 'Ballbesitz ins 3:2', hint: '6:4, dann 3:2 aufs Tor', build: possessionThreeVsTwo },
  { key: 'buildUp4231', group: 'games', name: 'Spielaufbau 4-2-3-1 auf 2 Minitore', hint: 'Halbfeld, 46 m tief', build: buildUpTwoGoals },
  { key: 'channels231', group: 'games', name: '2-3-1 gegen 2-3-1 in 3 Korridoren', hint: 'Verlagern, 50 × 40 m', build: channels231 },
  { key: 'overload', group: 'games', name: 'Überladen 5:3 + 2, 4 Minitore', hint: 'Eine Hälfte überladen, andere angreifen', build: overloadHalves },
  { key: 'fiveSix', group: 'games', name: '5 + TW gegen 6, 3 Minitore', hint: 'Kompakt verteidigen im 2-2-1', build: fivePlusKeeperVsSix },
  { key: 'eightEight', group: 'games', name: '8:8 im 3-2-3, je 3 Minitore', hint: 'Zentral gegen den Mittelfeldblock', build: eightVsEight },
  { key: 'centralBuildUp', group: 'games', name: 'Zentraler Aufbau 8 + TW gegen 8', hint: '4 Minitore, 55 × 40 m', build: centralBuildUp },
  { key: 'structure325', group: 'tactics', name: '3-2-5 mit Halbräumen', hint: 'Gegen tiefen Block 4-4-2', build: structure325 },
  { key: 'connections325', group: 'tactics', name: '3-2-5 mit Passverbindungen', hint: '3 gegen 2 im Aufbau', build: connections325 },
  { key: 'superiority', group: 'tactics', name: 'Positionsspiel 3-2-2-3', hint: 'Dreiecke, zwischen den Linien', build: superiority3223 },
  { key: 'plusOne', group: 'tactics', name: '+1-Konzept im Spielaufbau', hint: '4-3-3 gegen 4-3-3, Achter fallen ab', build: plusOne },
  { key: 'rotationRondo', group: 'rondos', name: 'Rotations-Rondo 3:3 + 4', hint: '20 × 15 m, vier Felder', build: rotationRondo },
  { key: 'rondo82', group: 'rondos', name: 'Rondo 8:2 (hohe Intensität)', hint: '14 × 14 m, Verteidiger wechseln', build: rondoEightTwo },
  { key: 'fourFourFour', group: 'rondos', name: '4:4:4 im Quadrat', hint: 'Drei Teams, inneres Quadrat', build: fourFourFour },
  { key: 'wallPlayers', group: 'rondos', name: 'Positionsrondo mit Wandspielern', hint: '4 + 4 gegen 4 + 4 + Joker', build: wallPlayersRondo },
  { key: 'pentagon', group: 'rondos', name: 'Rondo 5 + 2:3 im Fünfeck', hint: '7 m zwischen den Hütchen', build: pentagonRondo },
  { key: 'switchRondo', group: 'rondos', name: 'Verlagerungs-Rondo', hint: '25 × 25 m, von IV zu ST', build: switchRondo },
  { key: 'rondoFinish', group: 'rondos', name: 'Rondo zum Abschluss', hint: '4:2 im Mittelkreis, dann aufs Tor', build: rondoToFinish },
  { key: 'rondoAttack', group: 'rondos', name: 'Rondo in den Angriff', hint: 'Nach 8 Pässen Flanke', build: rondoIntoAttack },
  { key: 'fiveFiveOne', group: 'rondos', name: 'Positionsspiel 5:5 + 1', hint: '30 × 18 m, zwei Tore', build: fiveFivePlusOne },
  { key: 'squareBox', group: 'rondos', name: '4:4 + 1 vor dem Strafraum', hint: 'Quadrat 20 × 20 m, dann Abschluss', build: squareBeforeBox },
  { key: 'nineNineFive', group: 'rondos', name: '9:9 + 5 in Zonen (dritter Mann)', hint: '70 × 45 m, Abschlusszonen', build: nineNinePlusFive },
  { key: 'eightMidBlock', group: 'rondos', name: '8:8 + 2 gegen Mittelblock', hint: 'Aufbau im 2-4-4, 4 Minitore', build: eightEightMidBlock },
  { key: 'eightFourGoals', group: 'rondos', name: 'Ballbesitz 8:8 + 2, 4 Minitore', hint: '5 Pässe, dann Abschluss', build: eightEightFourGoals },
  { key: 'thirdMan', group: 'games', name: 'Dritter Mann: Angriff gegen Abwehr', hint: '8 gegen 6 + TW, 35 × 35 m', build: thirdManAttackDefence },
  { key: 'pressingThirds', group: 'games', name: 'Pressingspiel in Dritteln', hint: '4 + 4 gegen 4, 45 × 25 m', build: pressingThirds },
  { key: 'halfSpaceEnd', group: 'games', name: 'Halbraum-Endzonen-Spiel', hint: '6:6, 45 × 35 m', build: halfSpaceEndZones },
  { key: 'runsBehind', group: 'games', name: 'Läufe in die Tiefe', hint: '4:4 + 3, 30 × 20 m', build: runsInBehind },
  { key: 'redZone', group: 'games', name: 'Aufbauspiel mit Zone', hint: '9:7, 55 × 45 m', build: buildUpRedZone },
  { key: 'centreBacks', group: 'games', name: 'Spiel für Innenverteidiger', hint: '8:8 mit TW, 55 × 40 m', build: centreBackGame },
  { key: 'buildUpPress', group: 'games', name: 'Aufbau gegen Pressing', hint: 'Halbfeld, Seitenzonen', build: buildUpVsPress },
  { key: 'buildUpMidfield', group: 'games', name: 'Aufbau ins Mittelfeld', hint: 'Zone mit 2 Minitoren', build: buildUpToMidfield },
  { key: 'counter3', group: 'games', name: 'Konter in 3 Phasen', hint: '2:1, dann 3:2 zurück', build: counterThreePhases },
  { key: 'waves', group: 'games', name: 'Wellen 2:0 → 2:2 → 3:3', hint: '36 × 24 m, zwei Tore', build: waveTransitions },
  { key: 'highPress', group: 'games', name: 'Hohes Pressing (Großfeld)', hint: 'Gegen Aufbau, 3 Minitore', build: highPressFull },
  { key: 'pressMiniGoals', group: 'pressing', name: 'Gegenpressing mit 4 Minitoren', hint: '4:4 + Joker, Außenzonen, 25 × 35 m', build: counterPressMiniGoals },
  { key: 'closestPresses', group: 'pressing', name: 'Nächster Spieler presst', hint: 'Halbfeld, Mittelfeldraum, 2 Minitore', build: closestPresses },
  { key: 'decisionDistances', group: 'pressing', name: 'Entscheidung und Abstände', hint: 'Nach Ballgewinn kontern oder sichern', build: decisionDistances },
  { key: 'counterPress8', group: 'pressing', name: '8 gegen 8 Gegenpressing', hint: 'Innen 4:2, außen 8:4, 40 × 26 m', build: counterPressEight },
  { key: 'blockLine', group: 'pressing', name: 'Passlinie zustellen', hint: 'Anlaufen im Deckungsschatten', build: blockTheLine },
  { key: 'widthDepth', group: 'tactics', name: 'Breite und Tiefe (Rollen)', hint: 'Pinner, Floater, Anker', build: widthAndDepth },
  { key: 'lanes235', group: 'tactics', name: '2-3-5 in fünf Korridoren', hint: 'Flügel, Halbräume, Zentrum', build: lanes235 },
  { key: 'threeOneSix', group: 'tactics', name: '3-1-6 gegen tiefen Block', hint: 'Mit Restverteidigung', build: threeOneSix },
  { key: 'cdmBuildUp', group: 'tactics', name: 'Der Sechser im Spielaufbau', hint: 'Taschen gegen 4-4-2', build: (n) => buildUpRole(n, 'cdm') },
  { key: 'fullbackBuildUp', group: 'tactics', name: 'Außenverteidiger im Spielaufbau', hint: 'Position zieht den Gegner', build: (n) => buildUpRole(n, 'fullback') },
  { key: 'oneUnit', group: 'tactics', name: 'Eine Einheit durch die Drittel', hint: 'Kompakt aufrücken', build: oneUnitThirds },
  { key: 'rotation325', group: 'tactics', name: 'Rotation 4-3-3 → 3-2-5', hint: 'Ziel-Struktur im Angriff', build: rotation325 },
  { key: 'halfSpaceRuns', group: 'tactics', name: 'Läufe in den Halbraum', hint: 'Lücke zwischen AV und IV', build: halfSpaceRuns },
  { key: 'midBlock442', group: 'tactics', name: '4-4-2-Mittelfeldblock', hint: 'Kompakt um die Mittellinie', build: midBlock442 },
  { key: 'midBlock4231', group: 'tactics', name: '4-2-3-1-Mittelfeldblock', hint: 'Kompakter Block, 5 Korridore', build: midBlock4231 },
  { key: 'perspFinishing', group: 'perspective', name: 'Abschluss nach 1 gegen 1', hint: '35 × 20 m, Konter auf Minitore', build: finishingPerspective },
  { key: 'perspPreparation', group: 'perspective', name: 'Vorbereitung: Dribbel-Parcours', hint: '45 × 20 m, danach 3 gegen 3', build: preparationPerspective },
  { key: 'perspPressure', group: 'perspective', name: 'Gegnerdruck vor dem Strafraum', hint: 'Viererkette gegen 9 und 10, dunkles Feld', build: pressureBeforeBox },
  { key: 'perspCompact', group: 'perspective', name: 'Kompakt verteidigen', hint: 'Quadrat im Quadrat, 3 Verteidiger', build: compactSquare },
  { key: 'perspWing', group: 'perspective', name: 'Flügel ins 1 gegen 1', hint: 'Mit Titelkarte', build: wingOneVsOne },
  { key: 'pfHalf', group: 'perspectiveFields', name: 'Halbes Feld mit Strafraum', hint: '40 × 45 m, dunkel, orange Linien', build: perspectiveHalfField },
  { key: 'pfFinishing', group: 'perspectiveFields', name: 'Abschlussfeld mit Tor', hint: '20 × 35 m, 2 Minitore an der Mittellinie', build: perspectiveFinishingField },
  { key: 'pfLong', group: 'perspectiveFields', name: 'Langes Feld mit Spielzone', hint: '20 × 45 m, Hütchenfeld, leicht gedreht', build: perspectiveLongField },
  { key: 'pfSquare', group: 'perspectiveFields', name: 'Quadrat im Quadrat', hint: '35 × 40 m, innen 16 × 16 m', build: perspectiveSquareField },
  { key: 'pfTv', group: 'perspectiveFields', name: 'Angriffsdrittel (TV-Blick)', hint: '68 × 35 m, flach von hinten', build: perspectiveTvThird },
  { key: 'pfStadiumFull', group: 'perspectiveFields', name: 'Ganzes Feld im Stadion', hint: '105 × 68 m, Stadion-Rasen mit Bande', build: perspectiveStadiumFull },
  { key: 'pfStadiumHalf', group: 'perspectiveFields', name: 'Halbfeld im Stadion (eigenes Tor)', hint: 'Längsstreifen, Bande, Tor vorne', build: perspectiveStadiumHalf },
  { key: 'pfStadiumAttack', group: 'perspectiveFields', name: 'Halbfeld im Stadion (Angriff)', hint: 'Andere Seite, Tor oben, Karo-Rasen', build: perspectiveStadiumAttack },
  { key: 'pfSmallSided', group: 'perspectiveFields', name: 'Spielfeld mit zwei Toren', hint: '35 × 50 m, z. B. 7 gegen 7', build: perspectiveSmallSided },
  { key: 'pfKaroFull', group: 'perspectiveFields', name: 'Ganzes Feld mit großem Karo', hint: '105 × 68 m, Karo-Rasen, von hinten', build: perspectiveKaroFull },
  { key: 'pfKaroStripes', group: 'perspectiveFields', name: 'Halbfeld mit breiten Streifen', hint: 'Heller Rasen, Tor oben, Mittelkreis unten', build: perspectiveKaroStripes },
  { key: 'pfKaroGoal', group: 'perspectiveFields', name: 'Halbfeld Karo, flacher Blick', hint: 'Strafraum und Tor nah, Karo-Rasen', build: perspectiveKaroGoal },
  { key: 'pfEndZones', group: 'perspectiveFields', name: 'Feld mit Endzonen und vier Minitoren', hint: '35 × 45 m, Zonen oben und unten', build: perspectiveEndZones },
  { key: 'pfSideZones', group: 'perspectiveFields', name: 'Feld mit Seitenzonen und vier Minitoren', hint: '35 × 45 m, Zonen links und rechts', build: perspectiveSideZones },
  { key: 'pfArenaDark', group: 'perspectiveFields', name: 'Arena: dunkles Karo mit Tribüne', hint: 'Dunkles Feld, hohe Bande „Fetzenlaberl.com“, Tribüne', build: perspectiveArenaDark },
  { key: 'pfArenaGreen', group: 'perspectiveFields', name: 'Arena: grünes Feld mit Tribüne', hint: 'Stadion-Rasen, hohe Bande „Fetzenlaberl.com“, Tribüne', build: perspectiveArenaGreen },
  { key: 'pfBoardRing', group: 'tactics', name: 'Grünes Feld mit Banden-Ring', hint: 'Von oben, runde Ecken, Text „Fetzenlaberl.com“', build: boardRingGreen },
  { key: 'pfKaroStand', group: 'perspectiveFields', name: 'Ganzes Feld mit Bande (Karo)', hint: 'Karo-Rasen mit Bande, flacher Blick', build: perspectiveKaroStand },
  { key: 'pfRondo', group: 'perspectiveFields', name: 'Rondo-Quadrat', hint: '20 × 20 m, dunkler Stadion-Rasen', build: perspectiveRondoSquare },
]

export function extraTemplateDrill(key: string): Drill {
  const template = EXTRA_TEMPLATES.find((t) => t.key === key)
  if (!template) throw new Error(`Unknown template ${key}`)
  return template.build(template.name)
}
