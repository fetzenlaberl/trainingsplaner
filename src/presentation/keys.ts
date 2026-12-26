// Keys of keyboards and remote controls (Fire TV and Apple TV send arrows, Enter/Select, Back and
// the media keys) mapped to what the presentation does.

export type PresentationAction = 'next' | 'previous' | 'toggle' | 'black' | 'fullscreen' | 'exit' | 'first' | 'last'

export function presentationAction(key: string): PresentationAction | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
    case 'PageDown':
    case 'MediaTrackNext':
    case 'MediaFastForward':
      return 'next'
    case 'ArrowLeft':
    case 'ArrowUp':
    case 'PageUp':
    case 'MediaTrackPrevious':
    case 'MediaRewind':
      return 'previous'
    case ' ':
    case 'Enter':
    case 'MediaPlayPause':
    case 'MediaPlay':
    case 'MediaPause':
      return 'toggle'
    case 'b':
    case 'B':
    case '.':
      return 'black'
    case 'f':
    case 'F':
      return 'fullscreen'
    case 'Home':
      return 'first'
    case 'End':
      return 'last'
    case 'Escape':
    case 'Backspace':
    case 'GoBack':
    case 'BrowserBack':
      return 'exit'
    default:
      return null
  }
}
