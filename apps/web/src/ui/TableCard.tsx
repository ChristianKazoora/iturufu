import type { Card } from '@iturufu/engine'
import { createContext, useContext, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { cardShadow } from '../pencil/cards.ts'
import type { Pattern } from '../storage.ts'
import { calm, fly, shadowOf, transformOf, turnOver } from '../table/motion.ts'
import type { Pose } from '../table/motion.ts'
import { PlayingCard } from './PlayingCard.tsx'

/**
 * Where each card was last seen. A card that leaves the hand for the table is a new
 * element there, and this lets it fly from its old place.
 */
export type Flights = Map<string, { pose: Pose; cardWidth: number }>
export const FlightsContext = createContext<Flights>(new Map())

interface Props {
  id: string
  pose: Pose
  cardWidth: number
  /** Where it comes from the first time it is seen. */
  from?: Pose
  /** Arrives face down and turns over on the way. */
  turns?: boolean
  delay?: number
  /** Fades on the way, for a trick being taken. */
  leaving?: boolean
  /** For places rather than cards: whoever takes this place next is a different card. */
  forget?: boolean
  className?: string
  children: ReactNode
}

const samePlace = (a: Pose, b: Pose) => a.x === b.x && a.y === b.y && a.r === b.r

export function TableCard(props: Props) {
  const { id, pose, cardWidth, from, turns, delay = 0, leaving, forget, className = '', children } = props
  const flights = useContext(FlightsContext)
  const inner = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const last = flights.get(id)
    flights.set(id, { pose, cardWidth })
    const start = last ? last.pose : from
    const element = inner.current
    // After a resize everything moves at once; flying then would look like a mess.
    if (!element || !start || samePlace(start, pose) || calm()) return
    if (last && last.cardWidth !== cardWidth) return
    const duration = 420
    const middle = { x: (start.x + pose.x) / 2, y: (start.y + pose.y) / 2, r: (start.r + pose.r) / 2 }
    const steps = [
      start,
      { ...middle, h: 18, scale: 1.05, shadowWidth: turns ? 0.15 : 1 },
      { ...pose, opacity: leaving ? 0 : 1 },
    ]
    const easing = 'cubic-bezier(.3,.1,.3,1)'
    void fly(element, steps, { duration, delay, easing, fill: 'backwards' })
    if (turns && !last) turnOver(element, { duration, delay })
  }, [flights, id, pose, cardWidth, from, turns, delay, leaving])

  useLayoutEffect(() => {
    if (forget) return () => void flights.delete(id)
  }, [flights, id, forget])

  return (
    <div
      ref={inner}
      className={`card ${className}`}
      style={{ transform: transformOf(pose), opacity: leaving ? 0 : undefined }}
    >
      <span
        className="shadow"
        style={{ backgroundImage: `url(${cardShadow()})`, ...shadowOf(pose) }}
      />
      {children}
    </div>
  )
}

/** Both sides of a card, so it can turn over. */
export function TwoSides({ card, pattern }: { card: Card; pattern: Pattern }) {
  return (
    <span className="flip">
      <PlayingCard card={null} pattern={pattern} />
      <PlayingCard card={card} pattern={pattern} />
    </span>
  )
}
