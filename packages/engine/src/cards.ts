import type { Rng } from './rng.ts'

export type Suit = 'S' | 'H' | 'D' | 'C'
export type Rank = 'A' | '7' | 'K' | 'J' | 'Q' | '6' | '5' | '4' | '3'
export type Card = `${Rank}${Suit}`

const SUITS: readonly Suit[] = ['S', 'H', 'D', 'C']

const STRENGTH: Record<Rank, number> = {
  3: 0, 4: 1, 5: 2, 6: 3, Q: 4, J: 5, K: 6, 7: 7, A: 8,
}

const POINTS: Record<Rank, number> = {
  3: 0, 4: 0, 5: 0, 6: 0, Q: 2, J: 3, K: 4, 7: 10, A: 11,
}

const RANKS = Object.keys(STRENGTH) as Rank[]

export const DECK: readonly Card[] = SUITS.flatMap((suit) =>
  RANKS.map((rank): Card => `${rank}${suit}`),
)

const rankOf = (card: Card) => card[0] as Rank

export const suitOf = (card: Card) => card[1] as Suit

/** Decides tricks. Never compare points instead: 3 and 6 both score 0. */
export const strength = (card: Card): number => STRENGTH[rankOf(card)]

export const points = (card: Card): number => POINTS[rankOf(card)]

/** Fisher-Yates on a copy. */
export function shuffle(cards: readonly Card[], rng: Rng): Card[] {
  const out = [...cards]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const a = out[i] as Card
    out[i] = out[j] as Card
    out[j] = a
  }
  return out
}
