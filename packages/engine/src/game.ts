import { points, strength, suitOf } from './cards.ts'
import type { Card, Suit } from './cards.ts'

export type Seat = 0 | 1

export interface GameState {
  hands: readonly [readonly Card[], readonly Card[]]
  /** [0] is drawn next. The trump card is last. */
  stock: readonly Card[]
  trumpCard: Card
  led: Card | null
  leader: Seat
  toPlay: Seat
  /** Completed tricks, in order. */
  played: readonly Card[]
  scores: readonly [number, number]
  /** Goes up by one per card played. */
  turn: number
}

export type PlayError = 'not_your_turn' | 'card_not_held' | 'game_over'

export type GameEvent =
  | { type: 'played'; seat: Seat; card: Card }
  | { type: 'trick'; winner: Seat; points: number }
  | { type: 'drew'; seat: Seat }
  | { type: 'ended'; winner: Seat | null }

export type PlayResult =
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; error: PlayError }

const HAND_SIZE = 4

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0)

/** Orders a pair of values by seat, given the one that belongs to `seat`. */
const bySeat = <T>(seat: Seat, own: T, others: T): [T, T] =>
  seat === 0 ? [own, others] : [others, own]

/** `deck` must be a full shuffled deck. */
export function deal(deck: readonly Card[], leader: Seat): GameState {
  const dealt = deck.slice(0, HAND_SIZE * 2)
  const trumpCard = deck[HAND_SIZE * 2] as Card
  return {
    hands: bySeat(
      leader,
      dealt.filter((_, i) => i % 2 === 0),
      dealt.filter((_, i) => i % 2 === 1),
    ),
    stock: [...deck.slice(HAND_SIZE * 2 + 1), trumpCard],
    trumpCard,
    led: null,
    leader,
    toPlay: leader,
    played: [],
    scores: [0, 0],
    turn: 0,
  }
}

export function replyWins(led: Card, reply: Card, trump: Suit): boolean {
  if (suitOf(led) === suitOf(reply)) return strength(reply) > strength(led)
  return suitOf(reply) === trump
}

export const isOver = (state: GameState): boolean =>
  state.hands[0].length === 0 && state.hands[1].length === 0

/** Null for a tie or an unfinished game. */
export function winner(state: GameState): Seat | null {
  if (!isOver(state) || state.scores[0] === state.scores[1]) return null
  return state.scores[0] > state.scores[1] ? 0 : 1
}

export function play(state: GameState, seat: Seat, card: Card): PlayResult {
  if (isOver(state)) return { ok: false, error: 'game_over' }
  if (seat !== state.toPlay) return { ok: false, error: 'not_your_turn' }
  if (!state.hands[seat].includes(card)) return { ok: false, error: 'card_not_held' }

  const opponent = other(seat)
  const hand = state.hands[seat].filter((c) => c !== card)
  const events: GameEvent[] = [{ type: 'played', seat, card }]
  const next: GameState = {
    ...state,
    hands: bySeat(seat, hand, state.hands[opponent]),
    turn: state.turn + 1,
  }

  if (state.led === null) {
    return { ok: true, state: { ...next, led: card, toPlay: opponent }, events }
  }
  return finishTrick(next, state.led, card, seat, events)
}

function finishTrick(
  state: GameState,
  led: Card,
  reply: Card,
  replier: Seat,
  events: GameEvent[],
): PlayResult {
  const won = replyWins(led, reply, suitOf(state.trumpCard)) ? replier : other(replier)
  const lost = other(won)
  const gained = points(led) + points(reply)
  events.push({ type: 'trick', winner: won, points: gained })

  // The stock starts even and shrinks by two, so it never holds a single card.
  const [first, second, ...stock] = state.stock
  let { hands } = state
  if (first !== undefined && second !== undefined) {
    hands = bySeat(won, [...hands[won], first], [...hands[lost], second])
    events.push({ type: 'drew', seat: won }, { type: 'drew', seat: lost })
  }

  const next: GameState = {
    ...state,
    hands,
    stock,
    led: null,
    leader: won,
    toPlay: won,
    played: [...state.played, led, reply],
    scores: bySeat(won, state.scores[won] + gained, state.scores[lost]),
  }
  if (isOver(next)) events.push({ type: 'ended', winner: winner(next) })
  return { ok: true, state: next, events }
}
