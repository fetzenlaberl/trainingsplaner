import type { FormHeader } from './questionnaire'

// Wording of the sheet, taken over from the original "Teamentwicklung" sheet; club, league and last match come from the head data.

const league = (h: FormHeader) => h.league.trim() || 'der Liga'
const club = (h: FormHeader) => h.club.trim() || 'dein Verein'
const last = (h: FormHeader) => h.lastMatch.trim() || 'unserem letzten Spiel'

export const motivation = (h: FormHeader) => ({
  intro: `Mir ist klar, dass es nicht immer einfach ist, die hohen Anforderungen, die ich(wir) an euch stelle(n), zu erfüllen: Der Zeitaufwand (Trainingszeit..) dabei ist enorm… ABER WIR WOLLEN DEN ERFOLG! (ODER NICHT??) Und dafür müssen wir alles dazu tun und auch darum muss und werde ich alles von euch einfordern und abverlangen…`,
  question: `Daher meine Frage: Warum engagierst du dich für dieses Team? Was bewegt dich, hier für ${h.club.trim() ? `den ${h.club.trim()}` : club(h)}${h.league.trim() ? ` in der ${league(h)}` : ''} alles zu geben, bis zu 3x wöchentlich zu trainieren, Rückschläge zu meistern und dich jedes Wochenende voll reinzuhängen??`,
})

export const goalsIntro = (h: FormHeader) =>
  `Ausgangspunkt jeder Motivation ist das Ziel, zu dem sie führen soll. Wer nicht genau weiß, wofür er sich einsetzen – vielleicht auch quälen – soll, wird niemals das Letzte aus sich herausholen. Ich möchte daher, dass du dir einmal vorstellst, wie wir nach ${last(h)} auf die Tabelle schauen. Was möchtest du dort sehen?`

export const VALUES_INTRO = `Die stärksten Einzelspieler ergeben nicht unbedingt das stärkste TEAM. Die Stärke einer Mannschaft erwächst vielmehr aus der Gemeinschaft. Um als Gruppe zu funktionieren, müssen wir uns auf einige Werte einigen, die uns auszeichnen sollen, die wir mit Leidenschaft verteidigen und die wir nach innen wie außen kommunizieren. Dazu müssen Fragen beantwortet werden wie:`

export const VALUES_QUESTIONS = [
  'Was müssen wir tun, um erfolgreich zu sein ?',
  'Wie wollen wir miteinander umgehen ?',
  'Welchen Anspruch haben wir an uns selbst und an unsere Mitspieler ?',
  'Was für einen Fußball wollen wir spielen ?',
  'Unter welchen Voraussetzungen bin ich bereit, mich zu 100% für diese Mannschaft zu engagieren ?',
]

export const VALUES_TASK = 'Aufgabe: Kreuze die 5 Attribute an, die dir besonders wichtig sind und beschreibe, was sie für dich bedeuten?'

export const STRUCTURE_INTRO = 'Eine starke Gemeinschaft benötigt starke Individualisten, die ihre Fähigkeiten in den Dienst der Mannschaft stellen. Um diese Ziele zu erreichen, brauchen wir….'

export const STRUCTURE_ROLES = [
  'ANFÜHRER, die Verantwortung übernehmen, Zuversicht verbreiten und mit gutem Beispiel vorangehen…',
  'ZAUBERER (KÜNSTLER), die ihre Kreativität einbringen, Spiele für uns entscheiden und Spielfreude ausstrahlen..',
  'ARBEITER, die immer Vollgas geben, jeden Zweikampf annehmen und eine positive Einstellung mitbringen…',
]

export const STRUCTURE_ASK =
  'Damit du deine sportlichen und außersportlichen Fähigkeiten am besten einbringen kannst, muss ich wissen, mit welchen Rollen du dich am besten identifizierst. Beachte dass JEDE dieser Rollen einige wichtige Aufgaben mit sich bringt, die ich von dir einfordern werde.'

export const PERSONAL_INTRO =
  'Im Nachgang an diese Befragung werde ich für jeden Spieler eine Zielvereinbarung aufsetzen, die neben unseren gemeinsamen Mannschaftszielen und unseren Werten auch individuelle Ziele beinhalten soll. Nehme dir daher einen Moment Zeit und beantworte folgende Fragen:'

export const PERSONAL_QUESTIONS = [
  'Was möchtest du in dieser Saison erreichen (Tore, Einsätze, Vorlagen etc…)',
  'Wie kannst du der Mannschaft helfen, ihre Ziele zu erreichen (Einstellung, taktische Disziplin, Trainingsbeteiligung usw.)',
  'Welche Aspekte deines Spiels möchtest du verbessern (Technik, Taktik, Kondition, Persönlichkeit…usw)',
]

export const POSITION_INTRO =
  'Welche POSITION würdest Du in Deiner bevorzugten Grundordnung (System) am liebsten spielen? Zeichne die Grundordnung deiner ersten ELF, nenne deine Position und begründe Deine Antwort! (verwende die Anfangsbuchstaben von Vor- und Zunamen)'

export const SELFVIEW_QUESTIONS = [
  'Beschreibe deine technisch\\taktisch\\konditionellen Fähigkeiten, die Stärken und Schwächen aus deiner Sicht:',
  'Benote deinen Fitnesslevel von 1-10 aus deiner Sicht:',
  'Was speziell willst du in naher Zukunft verbessern?',
  'Welche Idee hast du noch betreffend TEAMENTWICKLUNG?',
]
