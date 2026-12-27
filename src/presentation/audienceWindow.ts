// Second window of the presentation (for the beamer): an empty window of the app that the
// presentation draws into, so both windows share one state and no internet is needed.

/** Only on computers: phones and tablets show a new window as a tab over the presentation. */
export function canOpenAudienceWindow(): boolean {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

/** Opens the window with the app's styles, or null when the browser blocks it. Call it from a click. */
export function openAudienceWindow(): Window | null {
  const win = window.open('', '', 'popup,width=1280,height=720')
  if (!win) return null
  const doc = win.document
  doc.title = 'Präsentation – auf den Beamer ziehen'
  const root = document.documentElement
  for (const { name, value } of [...root.attributes]) doc.documentElement.setAttribute(name, value)
  for (const node of document.head.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel="stylesheet"], style')) {
    const copy = doc.importNode(node, true)
    // The empty window has no address of its own.
    if (node instanceof HTMLLinkElement) (copy as HTMLLinkElement).href = node.href
    doc.head.append(copy)
  }
  doc.body.style.margin = '0'
  doc.body.style.background = '#000'
  return win
}
