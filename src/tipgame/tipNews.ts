// News of the game master for fellow players: free text in which web addresses become links.

export type NewsPart = { text: string; href?: string }

const URL_RE = /((?:https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/)[^\s<>"]+)/gi
const TRAILING = /[.,;:!?)\]}»"']+$/

/** Splits a text into plain pieces and links (only http/https; "www." and WhatsApp addresses get https://). */
export function newsParts(source: string): NewsPart[] {
  const parts: NewsPart[] = []
  for (const piece of source.split(URL_RE)) {
    if (!piece) continue
    if (!new RegExp(`^${URL_RE.source}$`, 'i').test(piece)) {
      parts.push({ text: piece })
      continue
    }
    const tail = TRAILING.exec(piece)?.[0] ?? ''
    const url = tail ? piece.slice(0, -tail.length) : piece
    parts.push({ text: url, href: /^https?:\/\//i.test(url) ? url : `https://${url}` })
    if (tail) parts.push({ text: tail })
  }
  return parts
}

/** Short fingerprint of a text, to notice news the player has not read yet. */
export function newsStamp(text: string): string {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0
  return h.toString(36)
}
