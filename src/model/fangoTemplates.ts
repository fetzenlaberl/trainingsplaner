// "Fango Grafiken": templates made from the coach's own drawings (set pieces, team shapes,
// build-up patterns and training forms). Only the set-up is taken over – positions, zones,
// runs and short German notes. No names of players, clubs or opponents; everything is drawn
// with the app's own items, lines and zones.
//
// The drawings live in ./fangoTemplates/ (one file per group); this file holds the catalog and
// re-exports everything so existing imports keep working.

import {
  buildUp4231,
  buildUp433,
  buildUpVsMidPress,
  sidelineDiagonal,
  systemAction1,
  systemAction2,
  systemAction3,
  systemAction4,
  systemOutMidOut,
  yCircuit,
  yPassGoal6,
  yPassMini12,
  yPassMini3,
  yPassMini5,
} from './fangoTemplates/buildUp'
import {
  counterAttack,
  rondoSevenOutThreeIn,
  sevenVsSevenStepUp,
  sixfoldFinish,
  sixVsSixThreeGoals,
  transitionSevenVsSeven,
} from './fangoTemplates/games'
import {
  lanesAndZones,
  midfieldBlock,
  pressingLines,
  sevenOutThreeIn,
  shapeZones,
  squadPlan,
  teamShape,
  thirdsFreedom,
} from './fangoTemplates/shape'
import {
  cornerAttack,
  cornerCommand,
  cornerDefZone,
  freeKickBallLine,
  freeKickCross,
  freeKickOffside,
  freeKickTwo,
  kickOff,
  setPieceCounter,
  throwIn,
} from './fangoTemplates/standards'
import {
  doubleBox,
  eightPlusTwo,
  fieldSizes,
  footballFitness,
  hexagon,
  intervalRuns,
  multiFinish,
  murderball,
  murderball4141,
  parcours4x4,
  passCircuit3,
  passDummies,
  positionalFormats,
  rondo3v3v3,
  shortPassing,
  tabata,
  tenVsFour,
  transitionPressing,
  transitionRondo4v1,
  triangleRondo,
} from './fangoTemplates/training'
import type { Drill } from './types'
export * from './fangoTemplates/helpers'
export * from './fangoTemplates/standards'
export * from './fangoTemplates/shape'
export * from './fangoTemplates/buildUp'
export * from './fangoTemplates/training'
export * from './fangoTemplates/games'

export type FangoGroup = 'standards' | 'shape' | 'buildUp' | 'training'

export const FANGO_GROUPS: { group: FangoGroup; title: string }[] = [
  { group: 'standards', title: 'Standards' },
  { group: 'shape', title: 'Grundordnung und Matchplan' },
  { group: 'buildUp', title: 'Spieleröffnung und Systemübungen' },
  { group: 'training', title: 'Trainingsformen' },
]

export interface FangoTemplate {
  key: string
  group: FangoGroup
  name: string
  hint: string
  build: (name: string) => Drill
}

export const FANGO_TEMPLATES: FangoTemplate[] = [
  { key: 'kickOff', group: 'standards', name: 'Anstoß-Variante', hint: 'Zurück, dann lang hinter die Kette', build: kickOff },
  { key: 'cornerDefZone', group: 'standards', name: 'Ecke defensiv: Raum mit Manndeckern', hint: 'Fünf in der Zone, zwei Manndecker', build: cornerDefZone },
  { key: 'cornerAttack', group: 'standards', name: 'Ecke offensiv: kurz oder lang', hint: 'Zwei Varianten auf Handzeichen', build: cornerAttack },
  { key: 'cornerCommand', group: 'standards', name: 'Ecke mit Kommando', hint: 'Auseinanderlaufen vom Elfmeterpunkt', build: cornerCommand },
  { key: 'fkBallLine', group: 'standards', name: 'Freistoß Halbfeld: in die Ballinie', hint: 'Gruppe läuft durch', build: freeKickBallLine },
  { key: 'fkCross', group: 'standards', name: 'Freistoß Halbfeld: Laufwege kreuzen', hint: 'Außen zum ersten, innen zum zweiten Pfosten', build: freeKickCross },
  { key: 'fkTwo', group: 'standards', name: 'Freistoß zentral „Zwei“', hint: 'Antippen, Schuss an der Mauer vorbei', build: freeKickTwo },
  { key: 'fkOffside', group: 'standards', name: 'Freistoß defensiv: auf Abseits stellen', hint: 'Kette auf einer Linie, gemeinsam raus', build: freeKickOffside },
  { key: 'throwIn', group: 'standards', name: 'Einwurf-Variante', hint: 'Kurz, Prallen, in den Rücken', build: throwIn },
  { key: 'setPieceCounter', group: 'standards', name: 'Standards: Konterposition', hint: 'Zwei bleiben vorne', build: setPieceCounter },
  { key: 'shape4231', group: 'shape', name: 'Grundordnung 4-2-3-1', hint: 'Trichter, vorrücken, Warteposition', build: teamShape('4231') },
  { key: 'shape442', group: 'shape', name: 'Grundordnung 4-4-2', hint: 'Trichter, vorrücken, Warteposition', build: teamShape('442') },
  { key: 'shape4141', group: 'shape', name: 'Grundordnung 4-1-4-1', hint: 'Trichter, vorrücken, Warteposition', build: teamShape('4141') },
  { key: 'shape433', group: 'shape', name: 'Grundordnung 4-3-3', hint: 'Trichter, vorrücken, Warteposition', build: teamShape('433') },
  { key: 'shape343', group: 'shape', name: 'Grundordnung 3-4-3', hint: 'Trichter, vorrücken, Warteposition', build: teamShape('343') },
  { key: 'shape3412', group: 'shape', name: 'Grundordnung 3-4-1-2', hint: 'Trichter, vorrücken, Warteposition', build: teamShape('3412') },
  { key: 'shape442d', group: 'shape', name: 'Grundordnung 4-4-2 Raute', hint: 'Trichter, vorrücken, Warteposition', build: teamShape('442d') },
  { key: 'midfieldBlock', group: 'shape', name: 'Mittelfeld-Pressing-Block', hint: '4-4-2 kompakt, Pressinglinie', build: midfieldBlock },
  { key: 'shapeZones', group: 'shape', name: 'Zonen der Grundordnung', hint: 'Box, Zentrum, Halbfelder, Außenzonen', build: shapeZones },
  { key: 'pressingLines', group: 'shape', name: 'Pressinglinien', hint: '4-3-3 → 4-2-3-1 → 4-5-1 als Szenenfolge', build: pressingLines },
  { key: 'thirdsFreedom', group: 'shape', name: 'Drittel: positionstreu und „Freedom“', hint: 'Kalkposition, 5 Korridore', build: thirdsFreedom },
  { key: 'lanesZones', group: 'shape', name: '5 Längs- und 6 Querzonen', hint: 'Spielfeldeinteilung mit Pressingbereich', build: lanesAndZones },
  { key: 'squadPlan', group: 'shape', name: 'Kaderplanung 4-3-3', hint: 'Positionen 1–11 mit Namensschildern', build: squadPlan },
  { key: 'sevenOut', group: 'shape', name: '„7 außen, 3 innen“ (3-4-1-2)', hint: 'Rotation 6-8-10 im Zentrum', build: sevenOutThreeIn },
  { key: 'system1', group: 'buildUp', name: 'Systemübung Offensive: Aktion 1', hint: 'Über links zur Grundlinie', build: systemAction1 },
  { key: 'system2', group: 'buildUp', name: 'Systemübung Offensive: Aktion 2', hint: 'Wandspiel, Steilpass rechts', build: systemAction2 },
  { key: 'system3', group: 'buildUp', name: 'Systemübung Offensive: Aktion 3', hint: 'Hinterlaufen rechts', build: systemAction3 },
  { key: 'system4', group: 'buildUp', name: 'Systemübung Offensive: Aktion 4', hint: 'Seitenwechsel und Flanke', build: systemAction4 },
  { key: 'buildUp433', group: 'buildUp', name: 'Spieleröffnung 4-3-3', hint: 'TW → IV → AV → Achter', build: buildUp433 },
  { key: 'fangoBuildUp4231', group: 'buildUp', name: 'Spieleröffnung 4-2-3-1 gegen 4-4-2', hint: 'Laufweg, Passweg, neue Situation', build: buildUp4231 },
  { key: 'fangoBuildUpPress', group: 'buildUp', name: 'Spielaufbau 6:6 gegen Mittelfeldpressing', hint: 'Punkte über die Trainer', build: buildUpVsMidPress },
  { key: 'yCircuit', group: 'buildUp', name: 'Kreisel aus der Y-Passform', hint: 'Linienbrecher auf den Stürmer, 11 Aktionen, zwei Tore', build: yCircuit },
  { key: 'yPassMini12', group: 'buildUp', name: 'Y-Passform auf Minitore: Variante 1/2', hint: 'Ablage, Diagonalpass, Dribbling, Abschluss', build: yPassMini12 },
  { key: 'yPassMini3', group: 'buildUp', name: 'Y-Passform auf Minitore: Variante 3', hint: 'Mit dem Zehner im Mittelkreis', build: yPassMini3 },
  { key: 'yPassMini5', group: 'buildUp', name: 'Y-Passform auf Minitore: Variante 5', hint: 'Über rechts, Verlagerung, Abschluss links', build: yPassMini5 },
  { key: 'yPassGoal6', group: 'buildUp', name: 'Y-Passform: Variante 6 mit Torabschluss', hint: 'Über den Zehner, Variante mit Stürmer', build: yPassGoal6 },
  { key: 'systemOutMidOut', group: 'buildUp', name: 'Systemübung Außen – Mitte – Außen', hint: 'Zwei Gruppen gegengleich, 8 Aktionen', build: systemOutMidOut },
  { key: 'sideline', group: 'buildUp', name: '2:1 an der Seitenlinie', hint: 'Chipball oder Hinterlaufen', build: sidelineDiagonal },
  { key: 'tenFour', group: 'training', name: '10 gegen 4 durchs Zentrum', hint: 'Aus dem Ballbesitz angreifen, 40 × 30 m', build: tenVsFour },
  { key: 'parcours', group: 'training', name: '4×4-Parcours mit Stationen', hint: 'Slalom, Stangen, Hürden, Leiter', build: parcours4x4 },
  { key: 'tabata', group: 'training', name: 'Tabata-Stationen', hint: '8 × 20 s an vier Stationen', build: tabata },
  { key: 'murderball', group: 'training', name: '„Mörderball“ 4-3-3 gegen 4-2-3-1', hint: 'Großfeld, Vollgas ohne Pause', build: murderball },
  { key: 'hexagon', group: 'training', name: 'Hexagon-Passform', hint: 'Sechs Hütchen, Wandspieler in der Mitte', build: hexagon },
  { key: 'rondo4v1', group: 'training', name: 'Übergangsrondo 4 gegen 1 auf 4 Feldern', hint: '4 Pässe, dann Wechsel', build: transitionRondo4v1 },
  { key: 'eightTwo', group: 'training', name: 'Übergangsform 8 + 2 gegen 8', hint: 'Vier Felder, höchstens 4 gegen 4', build: eightPlusTwo },
  { key: 'formats', group: 'training', name: 'Positionsspiel-Formate', hint: '4:4+3, 5:5+1, 8:8+3', build: positionalFormats },
  { key: 'sixThreeGoals', group: 'training', name: '6 gegen 6 auf 3 Kleintore', hint: 'Seitenwechsel, Endzone', build: sixVsSixThreeGoals },
  { key: 'intervals', group: 'training', name: 'Intervallläufe', hint: '30 / 60 / 90 m auf drei Bahnen', build: intervalRuns },
  { key: 'passCircuit', group: 'training', name: 'Passrundlauf in 3er-Gruppen', hint: 'Dem Pass nachlaufen', build: passCircuit3 },
  { key: 'rondo333', group: 'training', name: 'Rondo 3 + 3 gegen 3', hint: 'Gegenpressing nach Ballverlust', build: rondo3v3v3 },
  { key: 'multiFinish', group: 'training', name: 'Mehrfachabschluss und Umschalten', hint: 'A–D, dann 4 gegen 4', build: multiFinish },
  { key: 'sevenSeven', group: 'training', name: 'Spielform 7 gegen 7 mit Aufrücken', hint: 'Tor zählt nur nach Aufrücken', build: sevenVsSevenStepUp },
  { key: 'doubleBox', group: 'training', name: 'Doppelbox: Strafraum und Feld davor', hint: 'Zwei Boxen, Tor gegen Tor', build: doubleBox },
  { key: 'murderball4141', group: 'training', name: '„Mörderball“ 4-3-3 gegen 4-1-4-1', hint: '8 Ballstationen, Varianten', build: murderball4141 },
  { key: 'counterAttack', group: 'training', name: 'Konter nach Ballgewinn', hint: '4 gegen 4 + 2 in der Mitte, dann aufs Tor', build: counterAttack },
  { key: 'fieldSizes', group: 'training', name: 'Feldgrößen fußballkonditionell', hint: '8:8, 7:7 und 4:4 im Großfeld', build: fieldSizes },
  { key: 'transitionPressing', group: 'training', name: 'Pressing im Übergangsspiel', hint: 'Gelb vertikal, Weiß horizontal', build: transitionPressing },
  { key: 'triangleRondo', group: 'training', name: 'Rondo 3 + 3 gegen 3: Pressing im Dreieck', hint: 'Ballnächster drückt, zwei sichern', build: triangleRondo },
  { key: 'footballFitness', group: 'training', name: 'Fußballspezifisches Konditionstraining', hint: '2 × 15 min: 80 %, 100 %, gehen, joggen', build: footballFitness },
  { key: 'passDummies', group: 'training', name: 'Passübung mit Dummys', hint: 'Tempodribbling, Spiel und Geh, Richtungswechsel', build: passDummies },
  { key: 'sixfoldFinish', group: 'training', name: '6-fach-Abschluss auf zwei Tore', hint: '8 Anspieler, 3 Abschlüsse je Tor', build: sixfoldFinish },
  { key: 'transition7v7', group: 'training', name: 'Umschaltspiel 7 gegen 7 auf 3 gegen 2', hint: 'Drei Tore, Ballgewinn – tiefer Pass, 3 Phasen als Szenenfolge', build: transitionSevenVsSeven },
  { key: 'rondo7out3in', group: 'training', name: 'Rondo „7 außen, 3 innen“', hint: 'Außen – innen – außen gegen 9', build: rondoSevenOutThreeIn },
  { key: 'shortPassing', group: 'training', name: 'Schnelle Kurzpasszirkulation', hint: 'Dreieckspiel, Teil vom Warm-up', build: shortPassing },
]

export function fangoTemplateDrill(key: string): Drill {
  const template = FANGO_TEMPLATES.find((t) => t.key === key)
  if (!template) throw new Error(`Unknown template ${key}`)
  const drill = template.build(template.name)
  // All players in solid color (no rim); the design or the selection bar can change it.
  for (const scene of drill.scenes)
    for (const item of scene.items) if (item.type === 'player' && !item.symbol) item.symbol = 'flat'
  return drill
}