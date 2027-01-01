import type { Pose } from './motion.ts'

export interface Size {
  width: number
  height: number
}

export interface Places {
  cardWidth: number
  hand(index: number, count: number): Pose
  opponent(index: number, count: number): Pose
  /** Resting place of the stack, on top of the trump. */
  deck: Pose
  /** Where the stack waits while the trump is turned up. */
  deckAside: Pose
  trump: Pose
  led: Pose
  reply: Pose
  /** Where a taken trick goes. */
  taken: { mine: Pose; theirs: Pose }
}

const CARD_RATIO = 1.4

/** Every position comes from the table's size, so one layout fits phones and desktops. */
export function placesFor({ width, height }: Size): Places {
  const cardWidth = Math.min(122, Math.max(58, Math.min(width * 0.185, height * 0.16)))
  const cardHeight = cardWidth * CARD_RATIO
  const [x, y] = [width / 2, height / 2]
  const at = (cards: number, r: number): Pose => ({ x: x + cards * cardWidth, y, r })
  return {
    cardWidth,
    hand: (index, count) => ({
      x: x + (index - (count - 1) / 2) * 1.1 * cardWidth,
      y: height - 18 - cardHeight / 2,
      r: 0,
    }),
    opponent: (index, count) => {
      const fromMiddle = index - (count - 1) / 2
      return { x: x + fromMiddle * 0.62 * cardWidth, y: 0.08 * cardHeight, r: -fromMiddle * 5 }
    },
    deck: at(-1.65, 0),
    deckAside: at(-2.15, -5),
    trump: at(-0.95, 90),
    led: at(0.42, -4),
    reply: at(1.5, 5),
    taken: {
      mine: { x: width * 0.85, y: height + cardHeight, r: 20 },
      theirs: { x: width * 0.85, y: -cardHeight, r: -20 },
    },
  }
}
