import type { PresentationSettings } from '../presentation/devices'
import type { Slide } from '../presentation/slides'
import { countdownText } from '../sessions/liveTraining'
import { BoardPagePicture } from './board/BoardPagePicture'
import { DrillPlayer, type PlayOrder } from './DrillPlayer'

/** Rest of the block's time, or the time of day when no minutes are planned. */
export function SlideClock({ planned, left, now }: { planned: number; left: number; now: number }) {
  if (planned > 0) return <span className={left < 0 ? 'text-red-400' : 'text-emerald-400'}>{countdownText(left)}</span>
  return <>{new Date(now).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })}</>
}

interface PresentationSlideProps {
  slide: Slide
  settings: PresentationSettings
  now: number
  /** Planned and remaining time of the slide in ms */
  planned: number
  left: number
  replay: number
  order?: PlayOrder | null
  onPlaying?: (playing: boolean) => void
  /** Beamer window: nothing to press, and the coach's notes stay hidden */
  audience?: boolean
}

/** One slide as everybody sees it: picture or animation, beside it what is switched on. */
export function PresentationSlide({ slide, settings, now, planned, left, replay, order, onPlaying, audience = false }: PresentationSlideProps) {
  const picture = slide.drill || slide.page
  const note = audience && !slide.publicNote ? '' : slide.note
  // A free block has its text in the middle; the side only comes for the clock then.
  const showSide = settings.clock || (picture && (note || slide.list || (settings.points && (slide.drill || slide.points.length > 0))))
  return (
    <div className="flex min-h-0 flex-1 flex-col landscape:flex-row">
      <div className="relative min-h-0 min-w-0 flex-1">
        {slide.drill ? (
          <DrillPlayer drill={slide.drill} still={!settings.animate} large bare={audience} replay={replay} order={order} onPlaying={onPlaying} />
        ) : slide.page ? (
          <BoardPagePicture page={slide.page} />
        ) : (
          <SlideText slide={slide} note={note} />
        )}
      </div>
      {showSide && (
        <aside className="flex shrink-0 flex-col gap-[0.6em] overflow-hidden border-slate-800 p-[1em] landscape:w-[32%] landscape:border-l portrait:max-h-[40%] portrait:border-t">
          {picture && (
            <h2 className="font-bold leading-tight" style={{ fontSize: '1.5em' }}>
              {slide.title}
            </h2>
          )}
          {picture && slide.phase && (
            <div className="font-semibold" style={{ color: slide.phaseColor }}>
              {slide.phase}
            </div>
          )}
          {settings.clock && (
            <div className="tabular-nums" style={{ fontSize: '2.2em' }}>
              <SlideClock planned={planned} left={left} now={now} />
            </div>
          )}
          {picture && note && <p className="text-slate-300">{note}</p>}
          {slide.list && (
            <div className="min-h-0">
              <h3 className="mb-[0.3em] font-semibold text-slate-400">{slide.list.title}</h3>
              <ul className="flex flex-col gap-[0.2em] portrait:flex-row portrait:flex-wrap portrait:gap-x-[1em]">
                {slide.list.items.map((item, i) => (
                  <li key={i} className="truncate">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {settings.points && slide.points.length > 0 && (
            <ul className="list-disc space-y-[0.3em] pl-[1.2em] text-slate-100">
              {slide.points.slice(0, 8).map((point, i) => (
                <li key={i}>{point}</li>
              ))}
            </ul>
          )}
        </aside>
      )}
    </div>
  )
}

/** Slide without a picture: title, phase and note in the middle. */
export function SlideText({ slide, note }: { slide: Slide; note: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-[0.8em] p-[5%] text-center">
      <h2 className="font-bold leading-tight" style={{ fontSize: '2.2em' }}>
        {slide.title}
      </h2>
      {slide.phase && (
        <div className="font-semibold" style={{ color: slide.phaseColor }}>
          {slide.phase}
        </div>
      )}
      {note && <p className="whitespace-pre-wrap text-slate-300">{note}</p>}
    </div>
  )
}
