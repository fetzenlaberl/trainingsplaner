import { create } from 'zustand'

export type View = 'editor' | 'library' | 'sessions' | 'teams' | 'journal' | 'board' | 'tipgame' | 'scouting' | 'schocken' | 'quiz' | 'darts' | 'teamform'

/** The games of the "Teambuilding" tab (own views, so links and the search keep working). */
export type TeamGame = 'schocken' | 'quiz' | 'darts' | 'teamform'
export const TEAM_GAMES: { view: TeamGame; label: string }[] = [
  { view: 'schocken', label: '🎲 Schocken' },
  { view: 'quiz', label: '🧠 Quiz' },
  { view: 'darts', label: '🏹 Darts' },
  { view: 'teamform', label: '📝 TPEX – Fragebogen' },
]
export const isTeamGame = (view: View): view is TeamGame => TEAM_GAMES.some((g) => g.view === view)

/** Order of the top tabs on PC and tablet. "teambuilding" stands for the games above. */
export const TAB_ORDER: ('editor' | 'library' | 'board' | 'journal' | 'teams' | 'scouting' | 'sessions' | 'tipgame' | 'teambuilding')[] = [
  'editor',
  'library',
  'board',
  'journal',
  'teams',
  'scouting',
  'sessions',
  'tipgame',
  'teambuilding',
]

const GAME_KEY = 'trainingsplaner.teamGame'

export function loadTeamGame(): TeamGame {
  try {
    const v = localStorage.getItem(GAME_KEY)
    return TEAM_GAMES.some((g) => g.view === v) ? (v as TeamGame) : 'schocken'
  } catch {
    return 'schocken'
  }
}

interface ViewState {
  view: View
  /** Game the "Teambuilding" tab opens (the one used last) */
  teamGame: TeamGame
  setView: (view: View) => void
}

export const useViewStore = create<ViewState>((set) => ({
  view: 'editor',
  teamGame: loadTeamGame(),
  setView: (view) => {
    if (isTeamGame(view)) {
      try {
        localStorage.setItem(GAME_KEY, view)
      } catch {
        // Only a convenience.
      }
      set({ view, teamGame: view })
    } else set({ view })
  },
}))
