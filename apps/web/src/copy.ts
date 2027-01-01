import { suitOf } from '@iturufu/engine'
import type { Card, Rank, Suit } from '@iturufu/engine'

/** All words the player sees. Kinyarwanda waits for a proofread by a native speaker. */
export const SUIT_NAMES: Record<Suit, string> = {
  S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs',
}

const RANK_NAMES: Partial<Record<Rank, string>> = { A: 'ace', K: 'king', Q: 'queen', J: 'jack' }

export const cardName = (card: Card): string =>
  `${RANK_NAMES[card[0] as Rank] ?? card[0]} of ${SUIT_NAMES[suitOf(card)]}`
