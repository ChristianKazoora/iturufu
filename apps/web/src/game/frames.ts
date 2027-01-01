import { suitOf, replyWins, viewFor } from '@iturufu/engine'
import type { Card, GameState, PlayResult, PlayerView, Seat } from '@iturufu/engine'

export const HUMAN: Seat = 0
export const COMPUTER: Seat = 1

export interface Trick {
  led: Card
  reply: Card | null
  leader: Seat
  /** Set once the trick is being collected. */
  winner: Seat | null
}

/** One thing for the eye to see, and how long to leave it there. */
export interface Frame {
  view: PlayerView
  trick: Trick | null
  ms: number
}

/** How the table looks when nothing is moving. */
export const restingFrame = (state: GameState): Frame => ({
  view: viewFor(state, HUMAN),
  trick: state.led ? { led: state.led, reply: null, leader: state.leader, winner: null } : null,
  ms: 0,
})

/** The engine finishes a trick in one step. This slows it down: cards shown, collected, drawn. */
export function framesFor(before: GameState, result: PlayResult & { ok: true }): Frame[] {
  const after = restingFrame(result.state)
  if (before.led === null) return [{ ...after, ms: 300 }]

  const played = result.events[0]
  if (played?.type !== 'played') return [after]
  const { seat, card } = played
  const { led, leader } = before
  const start = viewFor(before, HUMAN)
  const view: PlayerView = {
    ...start,
    hand: start.hand.filter((held) => held !== card),
    opponentCount: start.opponentCount - (seat === COMPUTER ? 1 : 0),
  }
  const winner = replyWins(led, card, suitOf(before.trumpCard)) ? seat : leader
  const trick: Trick = { led, reply: card, leader, winner: null }
  return [
    { view, trick, ms: 900 },
    { view, trick: { ...trick, winner }, ms: 450 },
    { ...after, ms: 300 },
  ]
}
