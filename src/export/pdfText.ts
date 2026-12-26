// The built-in PDF fonts only know Western European letters (WinAnsi). One other letter, e.g. "ć",
// makes jsPDF print the whole text unreadably, so such letters lose their accent.

const OUTSIDE = /[^\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu
/** Letters that do not split into a base letter and an accent */
const PLAIN: Record<string, string> = { đ: 'd', Đ: 'D', ł: 'l', Ł: 'L', ı: 'i', ħ: 'h', Ħ: 'H', ș: 's', ț: 't' }

/** "Petrović" → "Petrovic"; umlauts, ß, š and ž stay. Letters of other alphabets become "?". */
export function pdfText(text: string): string {
  return text.normalize('NFC').replace(OUTSIDE, (c) => {
    const base = PLAIN[c] ?? c.normalize('NFD').charAt(0)
    return /[\x20-\x7e]/.test(base) ? base : '?'
  })
}
