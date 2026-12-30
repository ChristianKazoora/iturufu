import { DECK, deal, isOver, play, seededRng, shuffle } from '@iturufu/engine'
import type { Card, GameState } from '@iturufu/engine'

export function mustPlay(state: GameState, card: Card): GameState {
  const result = play(state, state.toPlay, card)
  if (!result.ok) throw new Error(result.error)
  return result.state
}

/** Every unfinished state of one random game. */
export function* randomGame(seed: number): Generator<GameState> {
  const rng = seededRng(seed)
  let state = deal(shuffle(DECK, rng), rng() < 0.5 ? 0 : 1)
  while (!isOver(state)) {
    yield state
    const hand = state.hands[state.toPlay]
    state = mustPlay(state, hand[Math.floor(rng() * hand.length)] as Card)
  }
}

/** Best future points for `seat` minus the opponent's, by trying everything. */
export function bruteForce(state: GameState, seat: 0 | 1): number {
  if (isOver(state)) return 0
  const values = state.hands[state.toPlay].map((card) => valueOf(state, card, seat))
  return state.toPlay === seat ? Math.max(...values) : Math.min(...values)
}

/** The same value once `card` has been played. */
export function valueOf(state: GameState, card: Card, seat: 0 | 1): number {
  const next = mustPlay(state, card)
  const lead = (s: GameState) => (seat === 0 ? s.scores[0] - s.scores[1] : s.scores[1] - s.scores[0])
  return lead(next) - lead(state) + bruteForce(next, seat)
}
