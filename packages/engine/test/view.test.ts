import { expect, test } from 'vitest'
import { DECK, deal, isOver, play, seededRng, shuffle, viewFor } from '../src/index.ts'
import type { Card, GameState, Seat } from '../src/index.ts'

const SEATS: Seat[] = [0, 1]

/** Every state of `games` random games, finished ones included. */
function* randomStates(games: number): Generator<GameState> {
  for (let seed = 0; seed < games; seed++) {
    const rng = seededRng(seed)
    let state = deal(shuffle(DECK, rng), 0)
    yield state
    while (!isOver(state)) {
      const hand = state.hands[state.toPlay]
      const result = play(state, state.toPlay, hand[Math.floor(rng() * hand.length)] as Card)
      if (!result.ok) throw new Error(result.error)
      state = result.state
      yield state
    }
  }
}

test('shows a seat what it may know', () => {
  const start = deal(DECK, 0)
  const card = start.hands[0][0] as Card
  const result = play(start, 0, card)
  if (!result.ok) throw new Error(result.error)
  expect(viewFor(result.state, 1)).toEqual({
    seat: 1,
    hand: start.hands[1],
    opponentCount: 3,
    stockCount: 28,
    trumpCard: DECK[8],
    led: card,
    leader: 0,
    toPlay: 1,
    played: [],
    scores: [0, 0],
    turn: 1,
  })
})

test('hides secrets: no opponent hand card or stock card, except the trump card', () => {
  let checked = 0
  for (const state of randomStates(100)) {
    for (const seat of SEATS) {
      const text = JSON.stringify(viewFor(state, seat))
      const hidden = [...state.hands[seat === 0 ? 1 : 0], ...state.stock].filter(
        (card) => card !== state.trumpCard,
      )
      expect(hidden.filter((card) => text.includes(card))).toEqual([])
      checked += hidden.length
    }
  }
  expect(checked).toBeGreaterThan(0)
})

test('is independent of hidden cards', () => {
  let checked = 0
  for (const state of randomStates(100)) {
    if (state.stock.length < 2) continue
    for (const seat of SEATS) {
      const opponent = seat === 0 ? 1 : 0
      const [theirs, ...rest] = state.hands[opponent]
      const [top, ...stock] = state.stock
      if (theirs === undefined || top === undefined) continue
      const swappedHand = [top, ...rest]
      const swapped: GameState = {
        ...state,
        hands: seat === 0 ? [state.hands[0], swappedHand] : [swappedHand, state.hands[1]],
        stock: [theirs, ...stock],
      }
      expect(viewFor(swapped, seat)).toEqual(viewFor(state, seat))
      checked++
    }
  }
  expect(checked).toBeGreaterThan(0)
})
