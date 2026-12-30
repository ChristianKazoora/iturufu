import { DECK, shuffle } from '@iturufu/engine'
import type { Card, PlayerView, Rng } from '@iturufu/engine'

/** One guess at the hidden cards. */
export interface World {
  opponent: Card[]
  /** [0] is drawn next. */
  stock: Card[]
}

/**
 * Deals the unseen cards at random. Each played card is remembered with
 * chance `memory`; a forgotten one may turn up again.
 */
export function sampleWorld(view: PlayerView, memory: number, rng: Rng): World {
  const latestTrick = view.played.length - 2
  const known = new Set<Card>([
    ...view.hand,
    view.trumpCard,
    ...view.played.filter((_, i) => i >= latestTrick || rng() < memory),
  ])
  if (view.led !== null) known.add(view.led)
  const pool = shuffle(DECK.filter((card) => !known.has(card)), rng)

  if (view.stockCount > 0) {
    const stock = pool.slice(view.opponentCount, view.opponentCount + view.stockCount - 1)
    return { opponent: pool.slice(0, view.opponentCount), stock: [...stock, view.trumpCard] }
  }
  const trumpSeen =
    view.led === view.trumpCard ||
    view.hand.includes(view.trumpCard) ||
    view.played.includes(view.trumpCard)
  if (trumpSeen) return { opponent: pool.slice(0, view.opponentCount), stock: [] }
  return { opponent: [view.trumpCard, ...pool.slice(0, view.opponentCount - 1)], stock: [] }
}
