import { createContext } from 'react'
import type { BadgeStyle } from '../../tipgame/badges'

/** Crest or ball next to team names (the tip game's `badges`), set once around a tip game view. */
export const BadgeStyleContext = createContext<BadgeStyle>('crest')
