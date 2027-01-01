import { suitOf } from '@iturufu/engine'
import type { Card } from '@iturufu/engine'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SUIT_NAMES, cardName } from '../copy.ts'
import { COMPUTER, HUMAN } from '../game/frames.ts'
import type { Game } from '../game/useMatch.ts'
import type { Pattern } from '../storage.ts'
import { calm } from '../table/motion.ts'
import { placesFor } from '../table/places.ts'
import type { Size } from '../table/places.ts'
import { createTable } from '../table/table.ts'
import type { Table } from '../table/table.ts'
import { PlayingCard } from './PlayingCard.tsx'
import { Result } from './Result.tsx'
import { FlightsContext, TableCard, TwoSides } from './TableCard.tsx'
import type { Flights } from './TableCard.tsx'

const STACK_LAYERS = 4
const BEFORE_FIRST_MEASURE: Size = { width: 1280, height: 660 }

export function Board({ game, pattern }: { game: Game; pattern: Pattern }) {
  const { view, trick, revealing, canPlay, finishReveal } = game
  const stage = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const table = useRef<Table | null>(null)
  const [size, setSize] = useState(BEFORE_FIRST_MEASURE)
  const places = useMemo(() => placesFor(size), [size])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new game starts with no flights
  const flights = useMemo<Flights>(() => new Map(), [game.id])

  useLayoutEffect(() => {
    const element = stage.current as HTMLElement
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element
      if (width && height) {
        setSize((old) => (old.width === width && old.height === height ? old : { width, height }))
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    table.current = createTable(canvas.current as HTMLCanvasElement)
    return () => {
      table.current?.destroy()
      table.current = null
    }
  }, [])
  useEffect(() => table.current?.setPattern(pattern), [pattern])
  useEffect(() => table.current?.setHome([places.deck.x, places.deck.y]), [places])

  useEffect(() => {
    if (!revealing) return
    table.current?.setColoured(true)
    finishReveal()
  }, [revealing, finishReveal])

  // The pencil presses a little harder where a card lands.
  const landed = trick?.reply ?? trick?.led
  const landedAt = trick?.reply ? places.reply : places.led
  useEffect(() => {
    if (!landed || calm()) return
    const timer = setTimeout(() => table.current?.ripple([landedAt.x, landedAt.y], 'play'), 380)
    return () => clearTimeout(timer)
  }, [landed, landedAt])

  const hand = useRef<HTMLDivElement>(null)
  const focusNext = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (focusNext.current === null) return
    hand.current?.querySelectorAll('button')[focusNext.current]?.focus()
    focusNext.current = null
  })
  const play = (card: Card, index: number, button: HTMLElement) => {
    if (!canPlay) return
    if (document.activeElement === button) focusNext.current = Math.min(index, view.hand.length - 2)
    game.play(card)
  }

  const { cardWidth } = places
  const trump = SUIT_NAMES[suitOf(view.trumpCard)]
  const layers = Math.min(STACK_LAYERS, view.stockCount - 1)
  const collecting = trick !== null && trick.winner !== null
  const taken = trick?.winner === HUMAN ? places.taken.mine : places.taken.theirs
  const onTable = trick
    ? ([[trick.led, places.led], [trick.reply, places.reply]] as const).filter(([card]) => card)
    : []

  return (
    <main
      ref={stage}
      className="stage"
      style={{ '--card': `${cardWidth}px` } as React.CSSProperties}
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect()
        table.current?.setLight([event.clientX - box.left, event.clientY - box.top])
      }}
      onPointerLeave={() => table.current?.setLight(null)}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <FlightsContext value={flights}>
        <div aria-hidden="true">
          {Array.from({ length: view.opponentCount }, (_, i) => (
            <TableCard
              key={i}
              id={`opponent-${i}`}
              pose={places.opponent(i, view.opponentCount)}
              from={places.deck}
              cardWidth={cardWidth}
            >
              <PlayingCard card={null} pattern={pattern} />
            </TableCard>
          ))}
        </div>

        {view.stockCount > 0 && (
          <TableCard id="trump" className="trump" pose={places.trump} cardWidth={cardWidth}>
            <span role="img" aria-label={`Trump card: ${cardName(view.trumpCard)}`}>
              <TwoSides card={view.trumpCard} pattern={pattern} />
            </span>
          </TableCard>
        )}
        {layers > 0 && (
          <TableCard id="deck" className="deck" pose={places.deck} cardWidth={cardWidth}>
            {Array.from({ length: layers }, (_, i) => (
              <span key={i} className="layer" style={{ transform: `translateY(${-2.5 * i}px)` }}>
                <PlayingCard card={null} pattern={pattern} />
              </span>
            ))}
          </TableCard>
        )}

        {onTable.map(([card, pose]) => (
          <TableCard
            key={card}
            id={card as Card}
            pose={collecting ? taken : pose}
            from={places.opponent(1, 3)}
            turns
            leaving={collecting}
            cardWidth={cardWidth}
          >
            <span role="img" aria-label={`On the table: ${cardName(card as Card)}`}>
              <TwoSides card={card as Card} pattern={pattern} />
            </span>
          </TableCard>
        ))}

        <div ref={hand} role="group" aria-label="Your hand">
          {view.hand.map((card, i) => (
            <TableCard
              key={card}
              id={card}
              pose={places.hand(i, view.hand.length)}
              from={card === view.trumpCard ? places.trump : places.deck}
              turns={card !== view.trumpCard}
              cardWidth={cardWidth}
            >
              <button
                type="button"
                className="play"
                aria-label={`Play ${cardName(card)}`}
                aria-disabled={!canPlay}
                onClick={(event) => play(card, i, event.currentTarget)}
              >
                <TwoSides card={card} pattern={pattern} />
              </button>
            </TableCard>
          ))}
        </div>
      </FlightsContext>

      <p className="tag theirs">
        Computer <b>{view.scores[COMPUTER]}</b>
      </p>
      <p className="tag mine">
        You <b>{view.scores[HUMAN]}</b>
      </p>
      <p
        className="tag stock"
        style={{ left: places.deck.x, top: places.deck.y + cardWidth * 0.7 + 14 }}
      >
        {view.stockCount > 0 ? `${view.stockCount} left` : `Trump: ${trump}`}
      </p>
      <p role="status" className="unseen">
        {game.message}
      </p>
      {game.result && <Result result={game.result} onPlayAgain={game.newGame} />}
    </main>
  )
}
