// Catalogue of the actions that can be tagged during a live match. Pure data: buttons, labels
// and checks are built from it, so the set can change later without touching the views.

export type TagActionId =
  | 'pass'
  | 'duel'
  | 'shot'
  | 'recovery'
  | 'loss'
  | 'cross'
  | 'attack'
  | 'switch'
  | 'press'
  | 'chance'
  | 'rescue'
  | 'keeper'
  | 'error'

/** good = green, bad = red, neutral = no colour */
export type TagQuality = 'good' | 'bad' | 'neutral'

export interface TagResultDef {
  id: string
  label: string
  /** Short text on buttons and in lists, e.g. "+" */
  short: string
  quality: TagQuality
}

export interface TagActionDef {
  id: TagActionId
  label: string
  short: string
  results: TagResultDef[]
  /** A place on the pitch is useful for this action (used from phase Z2 on) */
  location: boolean
  /** Only for a whole team (asks "Wir / Gegner"), never for a single player */
  teamOnly: boolean
}

const plusMinus: TagResultDef[] = [
  { id: 'plus', label: 'gelungen', short: '+', quality: 'good' },
  { id: 'minus', label: 'misslungen', short: '−', quality: 'bad' },
]

const done = (quality: TagQuality): TagResultDef[] => [{ id: 'done', label: '', short: '', quality }]

/** Result id of a shot that is a goal: opens the goal steps and links tag and goal. */
export const GOAL_RESULT = 'goal'

/** Provisional starting set; to be settled later by changing only this list. */
export const TAG_ACTIONS: TagActionDef[] = [
  { id: 'pass', label: 'Pass', short: 'Pass', results: plusMinus, location: false, teamOnly: false },
  { id: 'duel', label: 'Zweikampf', short: 'Zwk', results: plusMinus, location: true, teamOnly: false },
  {
    id: 'shot',
    label: 'Schuss',
    short: 'Schuss',
    results: [
      { id: GOAL_RESULT, label: 'Tor', short: 'Tor', quality: 'good' },
      { id: 'onTarget', label: 'aufs Tor', short: 'aufs Tor', quality: 'good' },
      { id: 'wide', label: 'daneben', short: 'daneben', quality: 'bad' },
      { id: 'blocked', label: 'geblockt', short: 'geblockt', quality: 'bad' },
    ],
    location: true,
    teamOnly: false,
  },
  { id: 'recovery', label: 'Ballgewinn', short: 'Ballgewinn', results: done('good'), location: true, teamOnly: false },
  { id: 'loss', label: 'Ballverlust', short: 'Ballverlust', results: done('bad'), location: true, teamOnly: false },
  { id: 'cross', label: 'Flanke', short: 'Flanke', results: plusMinus, location: true, teamOnly: false },
  {
    id: 'attack',
    label: 'Angriff',
    short: 'Angriff',
    results: [
      { id: 'combination', label: 'Kombination', short: 'Kombination', quality: 'neutral' },
      { id: 'longBall', label: 'langer Ball', short: 'langer Ball', quality: 'neutral' },
      { id: 'counter', label: 'Konter', short: 'Konter', quality: 'neutral' },
    ],
    location: true,
    teamOnly: true,
  },
  { id: 'switch', label: 'Spielverlagerung', short: 'Verlagerung', results: done('neutral'), location: false, teamOnly: true },
  {
    id: 'press',
    label: 'Pressing',
    short: 'Pressing',
    results: [
      { id: 'won', label: 'erfolgreich', short: 'erfolgreich', quality: 'good' },
      { id: 'beaten', label: 'überspielt', short: 'überspielt', quality: 'bad' },
    ],
    location: true,
    teamOnly: true,
  },
  // Key moments for the calculated rating (src/teams/matchRating.ts)
  {
    id: 'chance',
    label: 'Großchance',
    short: 'Großchance',
    results: [
      { id: 'created', label: 'herausgespielt', short: 'herausgespielt', quality: 'good' },
      { id: 'missed', label: 'vergeben', short: 'vergeben', quality: 'bad' },
    ],
    location: true,
    teamOnly: false,
  },
  { id: 'rescue', label: 'Rettungstat', short: 'Rettung', results: done('good'), location: true, teamOnly: false },
  {
    id: 'keeper',
    label: 'Parade',
    short: 'Parade',
    results: [
      { id: 'save', label: 'gehalten', short: 'gehalten', quality: 'good' },
      { id: 'bigSave', label: 'Elfer/Großchance gehalten', short: 'Großchance', quality: 'good' },
    ],
    location: false,
    teamOnly: false,
  },
  {
    id: 'error',
    label: 'Fehler',
    short: 'Fehler',
    results: [
      { id: 'toGoal', label: 'vor Gegentor', short: 'vor Gegentor', quality: 'bad' },
      { id: 'penalty', label: 'Elfmeter verursacht', short: 'Elfmeter', quality: 'bad' },
    ],
    location: true,
    teamOnly: false,
  },
]

export function tagAction(id: string): TagActionDef | undefined {
  return TAG_ACTIONS.find((a) => a.id === id)
}

export function tagResult(action: TagActionDef, id: string): TagResultDef | undefined {
  return action.results.find((r) => r.id === id)
}

/** "Pass +", "Schuss daneben", "Ballgewinn" */
export function tagLabel(actionId: string, resultId: string): string {
  const action = tagAction(actionId)
  if (!action) return ''
  const result = tagResult(action, resultId)
  return result?.short ? `${action.label} ${result.short}` : action.label
}

/** Up to two results get one button each ("Pass +", "Pass −"); more results get one button and a choice. */
export function splitButtons(action: TagActionDef): boolean {
  return action.results.length <= 2
}
