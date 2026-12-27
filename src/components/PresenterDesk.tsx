import type { PresentationSettings } from '../presentation/devices'
import type { Slide } from '../presentation/slides'
import { BoardPagePicture } from './board/BoardPagePicture'
import { DrillPlayer, type PlayOrder } from './DrillPlayer'
import { SlideClock, SlideText } from './PresentationSlide'

interface PresenterDeskProps {
  slides: Slide[]
  index: number
  settings: PresentationSettings
  now: number
  planned: number
  left: number
  replay: number
  order: PlayOrder | null
  onOrder: (from: number, to: number) => void
  onPlaying: (playing: boolean) => void
  black: boolean
  onBlack: () => void
  onReplay: () => void
  onStep: (direction: 1 | -1) => void
  onJump: (index: number) => void
}

const deskButton = 'flex min-h-16 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-lg font-semibold text-slate-100 disabled:opacity-40'
const gray = 'bg-slate-800 hover:bg-slate-700'

/** The coach's side while the beamer window is open: this slide, the next one, clock, points and notes. */
export function PresenterDesk({ slides, index, settings, now, planned, left, replay, order, onOrder, onPlaying, black, onBlack, onReplay, onStep, onJump }: PresenterDeskProps) {
  const slide = slides[index]
  const next = slides[index + 1]
  if (!slide) return null
  return (
    <div className="flex min-h-0 flex-1 gap-3 p-3" style={{ fontSize: 16 }}>
      <ol className="flex w-52 shrink-0 flex-col gap-1 overflow-y-auto" aria-label="Folien">
        {slides.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              aria-current={i === index}
              className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm ${i === index ? 'bg-emerald-700 font-semibold text-white' : `${gray} text-slate-200`}`}
              onClick={() => onJump(i)}
            >
              <span className="w-5 shrink-0 text-right tabular-nums">{i + 1}</span>
              <span className="line-clamp-2 min-w-0">{s.title}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-700">
          {slide.drill ? (
            <DrillPlayer drill={slide.drill} still={!settings.animate} replay={replay} order={order} onOrder={onOrder} onPlaying={onPlaying} />
          ) : slide.page ? (
            <BoardPagePicture page={slide.page} />
          ) : (
            <SlideText slide={slide} note={slide.note} />
          )}
          {black && <div className="absolute inset-x-0 top-0 bg-red-700 py-1 text-center font-semibold text-white">Der Beamer ist schwarz</div>}
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" className={`${deskButton} ${gray}`} disabled={index === 0} onClick={() => onStep(-1)}>
            ◀ Zurück
          </button>
          <button type="button" className={`${deskButton} ${gray}`} disabled={!slide.drill} onClick={onReplay}>
            🎬 Nochmal
          </button>
          <button type="button" aria-pressed={black} className={`${deskButton} ${black ? 'bg-red-700 hover:bg-red-600' : gray}`} onClick={onBlack}>
            ◼ Schwarz
          </button>
          <button type="button" className={`${deskButton} bg-emerald-700 hover:bg-emerald-600`} disabled={!next} onClick={() => onStep(1)}>
            Weiter ▶
          </button>
        </div>
      </div>

      <div className="flex w-[26%] min-w-64 shrink-0 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2 tabular-nums">
          <span className="text-4xl font-bold">
            <SlideClock planned={planned} left={left} now={now} />
          </span>
          {planned > 0 && (
            <span className="text-xl text-slate-300">
              <SlideClock planned={0} left={0} now={now} />
            </span>
          )}
        </div>
        <section className="shrink-0">
          <h3 className="mb-1 truncate text-sm text-slate-400">{next ? `Danach: ${next.title}` : 'Das ist die letzte Folie'}</h3>
          {next && (
            <div key={next.id} className="pointer-events-none aspect-video overflow-hidden rounded-lg border border-slate-700" style={{ fontSize: 10 }}>
              {next.drill ? <DrillPlayer drill={next.drill} still bare /> : next.page ? <BoardPagePicture page={next.page} /> : <SlideText slide={next} note={next.note} />}
            </div>
          )}
        </section>
        <section className="min-h-0 flex-1 overflow-y-auto">
          <h2 className="text-lg font-bold">{slide.title}</h2>
          {slide.phase && (
            <div className="font-semibold" style={{ color: slide.phaseColor }}>
              {slide.phase}
            </div>
          )}
          {slide.note && <p className="mt-2 whitespace-pre-wrap text-slate-200">{slide.note}</p>}
          {slide.points.length > 0 && (
            <>
              <h3 className="mt-3 text-sm text-slate-400">Coaching-Punkte</h3>
              <ul className="list-disc space-y-1 pl-5">
                {slide.points.map((point, i) => (
                  <li key={i}>{point}</li>
                ))}
              </ul>
            </>
          )}
          {slide.list && (
            <>
              <h3 className="mt-3 text-sm text-slate-400">{slide.list.title}</h3>
              <ul>
                {slide.list.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
