import { createContext } from 'react'
import type { BadgeStyle } from '../../tipgame/badges'

export interface BadgeLook {
  style: BadgeStyle
  /** One colour for all badges, else each team's own */
  tint?: string
}

/** Crest, logo or ball next to team names (the tip game's `badges`/`badgeTint`), set once around a tip game view. */
export const BadgeStyleContext = createContext<BadgeLook>({ style: 'crest' })

export const badgeLookOf = (game: { badges?: BadgeStyle; badgeTint?: string }): BadgeLook => ({ style: game.badges ?? 'crest', ...(game.badgeTint ? { tint: game.badgeTint } : {}) })
