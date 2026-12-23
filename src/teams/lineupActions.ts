import { fieldSize } from '../field/dimensions'
import { KEEPER_LABEL, REAL_START_SIZE, TEAM_COLORS, type NewItem } from '../items/palette'
import { startFigure } from '../realfigures/figureList'
import { currentScene, useDrillStore } from '../store/drillStore'
import { usePlaybackStore } from '../store/playbackStore'
import { useToolStore } from '../store/toolStore'
import { realignLineup, teamItemIds } from './realign'
import { assignLineup, slotPosition, type Formation, type Side } from './formations'
import { isKeeper, nameForStyle, type NameStyle, type SquadLook, type Team, type TeamPlayer } from './team'

/** Shape and arrow of squad players in the chosen look, or their realistic figure (`person` for field players) */
function lookOf(look: SquadLook, keeper: boolean, person?: string): Pick<NewItem, 'shape' | 'facing' | 'real' | 'size'> {
  if (look === 'real') return { shape: 'circle', size: REAL_START_SIZE, real: { id: startFigure(keeper, person).id } }
  return look === 'arrow' ? { shape: 'circle' } : { shape: look, facing: false }
}

/** Player item for a squad member (number, name tag and team color). */
export function itemForPlayer(team: Team, player: TeamPlayer, nameStyle: NameStyle = 'full', look: SquadLook = 'arrow', person?: string, keeper = isKeeper(player.position)): NewItem {
  return {
    type: 'player',
    color: keeper ? TEAM_COLORS.keeper : team.color,
    label: player.number || (keeper ? KEEPER_LABEL : undefined),
    name: nameForStyle(player.name, nameStyle) || undefined,
    ...lookOf(look, keeper, person),
    // Position icon: the player's position code (without a position the number shows)
    ...(look === 'badge' && player.position ? { position: player.position } : {}),
  }
}

/**
 * Puts a team in a formation onto the current scene (one undo step). Players of this team
 * already on the pitch are replaced, so a new formation never lies on top of the old one.
 */
export function placeLineup(
  team: Team,
  formation: Formation,
  side: Side,
  nameStyle: NameStyle = 'full',
  look: SquadLook = 'arrow',
  person?: string,
): void {
  const state = useDrillStore.getState()
  const size = fieldSize(state.fieldType, state.pitch.area)
  const lineup = assignLineup(team.players, formation)
  const entries = formation.slots.map((slot, i) => {
    const { x, y, rotation } = slotPosition(slot, side, size)
    const player = lineup[i]
    const inGoal = slot.position === 'TW'
    const item: NewItem = player
      ? // Realistic figures: whoever stands in goal is the goalkeeper, whatever the squad list says.
        itemForPlayer(team, player, nameStyle, look, person, look === 'real' ? inGoal : undefined)
      : inGoal
        ? { type: 'player', color: TEAM_COLORS.keeper, label: KEEPER_LABEL, ...lookOf(look, true), ...(look === 'badge' ? { position: 'TW' } : {}) }
        : { type: 'player', color: team.color, ...lookOf(look, false, person), ...(look === 'badge' ? { position: slot.position } : {}) }
    return { item: { ...item, rotation }, x, y }
  })
  usePlaybackStore.getState().stop()
  useToolStore.getState().setTool('select')
  state.select(null)
  state.addItems(entries, teamItemIds(team, side, size, currentScene(state).items))
}

/**
 * Moves the team's players on the pitch onto the places of another formation (one undo
 * step), optionally in a new scene. Returns how many players were moved.
 */
export function realignTeam(team: Team, formation: Formation, side: Side, newScene: boolean): number {
  const state = useDrillStore.getState()
  const moves = realignLineup(team, formation, side, fieldSize(state.fieldType, state.pitch.area), currentScene(state).items)
  if (moves.length === 0) return 0
  usePlaybackStore.getState().stop()
  useToolStore.getState().setTool('select')
  state.select(null)
  state.placeItems(moves, newScene)
  return moves.length
}
