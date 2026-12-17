import type { CSSProperties } from 'react'
import type { LogoKey } from '../../tipgame/badges'
import ink01 from '../../assets/tipgame/fetzenlaberl-01-ink.png'
import shape01 from '../../assets/tipgame/fetzenlaberl-01-shape.png'
import ink02 from '../../assets/tipgame/fetzenlaberl-02-ink.png'
import shape02 from '../../assets/tipgame/fetzenlaberl-02-shape.png'
import ink04 from '../../assets/tipgame/fetzenlaberl-04-ink.png'
import shape04 from '../../assets/tipgame/fetzenlaberl-04-shape.png'
import ink08 from '../../assets/tipgame/fetzenlaberl-08-ink.png'
import shape08 from '../../assets/tipgame/fetzenlaberl-08-shape.png'
import ink14 from '../../assets/tipgame/fetzenlaberl-14-ink.png'
import shape14 from '../../assets/tipgame/fetzenlaberl-14-shape.png'
import ink15 from '../../assets/tipgame/fetzenlaberl-15-ink.png'
import shape15 from '../../assets/tipgame/fetzenlaberl-15-shape.png'

// Fango's Fetzenlaberl logos as two masks each (lines, and the whole outline): the outline is
// filled white, the lines in the team colour – so every logo can take any colour.
const MASKS: Record<LogoKey, [string, string]> = {
  logo01: [ink01, shape01],
  logo02: [ink02, shape02],
  logo04: [ink04, shape04],
  logo08: [ink08, shape08],
  logo14: [ink14, shape14],
  logo15: [ink15, shape15],
}

const layer = (url: string, background: string): CSSProperties => ({
  position: 'absolute',
  inset: 0,
  background,
  maskImage: `url(${url})`,
  WebkitMaskImage: `url(${url})`,
  maskSize: 'contain',
  WebkitMaskSize: 'contain',
  maskRepeat: 'no-repeat',
  WebkitMaskRepeat: 'no-repeat',
  maskPosition: 'center',
  WebkitMaskPosition: 'center',
})

/** A Fetzenlaberl logo in `color`, as big as the crest (size × 1.15 high). */
export function LogoBadge({ logo, color, size = 28 }: { logo: LogoKey; color: string; size?: number }) {
  const [ink, shape] = MASKS[logo]
  return (
    <span aria-hidden="true" className="shrink-0" style={{ position: 'relative', display: 'inline-block', flexShrink: 0, width: size, height: size * 1.15 }}>
      <span style={{ position: 'absolute', left: 0, right: 0, top: size * 0.075, height: size }}>
        <span style={layer(shape, '#ffffff')} />
        <span style={layer(ink, color)} />
      </span>
    </span>
  )
}
