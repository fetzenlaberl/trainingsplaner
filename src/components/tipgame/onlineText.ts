import type { TipGame } from '../../tipgame/tipGame'
import type { OnlineStatus } from './useTipOnlineSync'

export function inviteMessage(game: TipGame, code: string, link: string): string {
  return [
    `🎯 ${game.name}${game.season ? ` ${game.season}` : ''} – tipp mit!`,
    '',
    `👉 ${link}`,
    '',
    `Link öffnen, Namen eingeben und eine eigene 4-stellige PIN ausdenken – fertig. Getippt wird direkt in der App, bis zum Anstoß jedes Spiels. Neues Handy? Gleicher Name, gleiche PIN.`,
    `(Code zum Eintippen: ${code})`,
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
  return parts.join(' · ')
}
