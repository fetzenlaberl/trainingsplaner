import type { TipGame } from '../../tipgame/tipGame'
import type { OnlineStatus } from './useTipOnlineSync'

export function inviteMessage(game: TipGame, code: string, link: string): string {
  return [
    `🎯 ${game.name}${game.season ? ` ${game.season}` : ''} – tipp mit!`,
    'Namen und eine eigene 4-stellige PIN eingeben, fertig. Getippt wird bis zum Anstoß.',
    `⚽ ${link}`,
    `(Code: ${code})`,
  ].join('\n')
}

/** Status in a few words: "abgeglichen 10:42 · Bertl neu dabei · 3 neue Tipps" */
export function statusText(status: OnlineStatus): string {
  if (status.error) return status.error
  if (status.busy && !status.at) return 'Wird abgeglichen …'
  const parts: string[] = []
  if (status.at) parts.push(`abgeglichen ${new Date(status.at).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })}`)
  if (status.last?.newPlayers.length) parts.push(`${status.last.newPlayers.join(', ')} neu dabei`)
  if (status.last?.tips) parts.push(`${status.last.tips} neue Tipp${status.last.tips === 1 ? '' : 's'}`)
  if (status.last?.expertTips) parts.push(`🎓 ${status.last.expertName ?? 'Experte'}: ${status.last.expertTips} neue Expertentipp${status.last.expertTips === 1 ? '' : 's'}`)
  if (status.expertError) parts.push(`⚠ 🎓 ${status.expertError}`)
  return parts.join(' · ')
}
