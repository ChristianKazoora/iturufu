import { suitOf } from '@iturufu/engine'
import type { Card, GameEvent, Rank, Suit } from '@iturufu/engine'
import { HUMAN } from './game/frames.ts'
import type { GameResult } from './game/useMatch.ts'
import type { Pattern } from './storage.ts'

/** All words the player sees. Kinyarwanda waits for a proofread by a native speaker. */
export const SUIT_NAMES: Record<Suit, string> = {
  S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs',
}

const RANK_NAMES: Partial<Record<Rank, string>> = { A: 'ace', K: 'king', Q: 'queen', J: 'jack' }

export const cardName = (card: Card): string =>
  `${RANK_NAMES[card[0] as Rank] ?? card[0]} of ${SUIT_NAMES[suitOf(card)]}`

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export const trumpMessage = (trumpCard: Card): string =>
  `${capital(SUIT_NAMES[suitOf(trumpCard)])} are trump.`

/** Read out to people who cannot see the cards move. */
export function playMessage(events: readonly GameEvent[]): string {
  return events
    .flatMap((event) => {
      if (event.type === 'played') {
        return `${event.seat === HUMAN ? 'You' : 'Computer'} played ${cardName(event.card)}.`
      }
      if (event.type === 'trick') {
        const taker = event.winner === HUMAN ? 'You take' : 'Computer takes'
        return `${taker} the trick: ${event.points} points.`
      }
      return []
    })
    .join(' ')
}

export function resultText({ scores, winner }: GameResult): string {
  const [mine, theirs] = scores
  if (winner === null) return `Tie, ${mine} each`
  return winner === HUMAN ? `You win, ${mine} to ${theirs}` : `Computer wins, ${theirs} to ${mine}`
}

export const PATTERN_NAMES: Record<Pattern, string> = {
  diamonds: 'Diamonds', spiral: 'Spiral', zigzag: 'Zigzag bands',
}
