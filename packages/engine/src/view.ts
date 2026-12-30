import type { Card } from './cards.ts'
import type { GameState, Seat } from './game.ts'

/** Everything one player may know. */
export interface PlayerView {
  seat: Seat
  hand: readonly Card[]
  opponentCount: number
  stockCount: number
  trumpCard: Card
  led: Card | null
  leader: Seat
  toPlay: Seat
  played: readonly Card[]
  scores: readonly [number, number]
  turn: number
}

/** Fields are listed one by one so a new secret in GameState cannot leak here. */
export function viewFor(state: GameState, seat: Seat): PlayerView {
  return {
    seat,
    hand: state.hands[seat],
    opponentCount: state.hands[seat === 0 ? 1 : 0].length,
    stockCount: state.stock.length,
    trumpCard: state.trumpCard,
    led: state.led,
    leader: state.leader,
    toPlay: state.toPlay,
    played: state.played,
    scores: state.scores,
    turn: state.turn,
  }
}
