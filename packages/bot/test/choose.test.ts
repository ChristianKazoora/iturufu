import { DECK, deal, isOver, seededRng, shuffle, viewFor } from '@iturufu/engine'
import type { Card, GameState, PlayerView } from '@iturufu/engine'
import { expect, test } from 'vitest'
import { chooseCard, searchCard } from '../src/index.ts'
import type { BotSettings } from '../src/index.ts'
import { bruteForce, mustPlay, randomGame, valueOf } from './helpers.ts'

const sharp: BotSettings = { worlds: 20, depth: 1, memory: 1, slip: 0 }

/** Hearts are trump and the opponent has led the ace of spades. */
const aceLed: PlayerView = {
  seat: 1,
  hand: ['3H', '4D', '5C', '6C'],
  opponentCount: 3,
  stockCount: 28,
  trumpCard: 'KH',
  led: 'AS',
  leader: 0,
  toPlay: 1,
  played: [],
  scores: [0, 0],
  turn: 1,
}

test.each([
  { memory: 0, slip: 0 },
  { memory: 0, slip: 1 },
  { memory: 1, slip: 0 },
  { memory: 1, slip: 1 },
])('always legal with $memory memory and $slip slip', ({ memory, slip }) => {
  for (let seed = 0; seed < 50; seed++) {
    const rng = seededRng(seed)
    let state = deal(shuffle(DECK, rng), 0)
    while (!isOver(state)) {
      const card = chooseCard(viewFor(state, state.toPlay), { worlds: 2, depth: 2, memory, slip }, rng)
      expect(state.hands[state.toPlay]).toContain(card)
      state = mustPlay(state, card)
    }
    expect(state.turn).toBe(36)
  }
})

test('fair: swapping hidden cards never changes the choice', () => {
  let checked = 0
  for (let seed = 0; seed < 20; seed++) {
    for (const state of randomGame(seed)) {
      const seat = state.toPlay
      const theirs = state.hands[seat === 0 ? 1 : 0]
      const [first, ...rest] = theirs
      const [top, ...stock] = state.stock
      if (first === undefined || top === undefined || state.stock.length < 2) continue
      const swappedHand = [top, ...rest]
      const swapped: GameState = {
        ...state,
        hands: seat === 0 ? [state.hands[0], swappedHand] : [swappedHand, state.hands[1]],
        stock: [first, ...stock],
      }
      const settings = { worlds: 5, depth: 2, memory: 0.5, slip: 0.1 }
      expect(chooseCard(viewFor(swapped, seat), settings, seededRng(seed))).toBe(
        chooseCard(viewFor(state, seat), settings, seededRng(seed)),
      )
      checked++
    }
  }
  expect(checked).toBeGreaterThan(0)
})

test('takes free points with a small trump', () => {
  expect(chooseCard(aceLed, sharp, seededRng(1))).toBe('3H')
})

test('a certain slip spreads over the whole hand', () => {
  const rng = seededRng(1)
  const picks = Array.from({ length: 200 }, () => chooseCard(aceLed, { ...sharp, slip: 1 }, rng))
  expect([...new Set(picks)].sort()).toEqual([...aceLed.hand].sort())
})

test('gives up the cheapest card when every choice scores the same', () => {
  // No trumps held or left to draw, and the ace of hearts beats all of these.
  const view: PlayerView = {
    ...aceLed, led: 'AH', trumpCard: 'AH', hand: ['QS', '5C', '4D'], opponentCount: 2, stockCount: 0,
  }
  const world = { opponent: ['3S', '3C'] as Card[], stock: [] }
  // Depth 1 sees only the points handed over now.
  expect(view.hand.map((card) => searchCard(view, world, card, 1))).toEqual([-13, -11, -11])
  expect(chooseCard(view, { ...sharp, memory: 0.99 }, seededRng(1))).toBe('4D')
})

test('the horizon counts trumps in hand after drawing', () => {
  const view: PlayerView = {
    ...aceLed, hand: ['3H', '4D'], opponentCount: 1, stockCount: 2, trumpCard: '6H',
  }
  const world = { opponent: ['3C'] as Card[], stock: ['5H', '6H'] as Card[] }
  expect(searchCard(view, world, '3H', 1)).toBe(11)
  expect(searchCard(view, world, '4D', 1)).toBe(-11 + 4 * (2 - 1))
})

test('a full search through the last draw matches brute force', () => {
  for (let seed = 0; seed < 10; seed++) {
    for (const state of randomGame(seed)) {
      if (state.stock.length !== 2) continue
      const seat = state.toPlay
      const world = { opponent: [...state.hands[seat === 0 ? 1 : 0]], stock: [...state.stock] }
      for (const card of state.hands[seat]) {
        expect(searchCard(viewFor(state, seat), world, card, 18)).toBe(valueOf(state, card, seat))
      }
    }
  }
}, 30_000)

test.each([
  { cards: 2, games: 200 },
  { cards: 4, games: 20 },
])('exact endgame with $cards cards each', ({ cards, games }) => {
  let checked = 0
  for (let seed = 0; seed < games; seed++) {
    for (const state of randomGame(seed)) {
      const seat = state.toPlay
      if (state.stock.length > 0 || state.hands[seat].length !== cards) continue
      const choice = chooseCard(viewFor(state, seat), sharp, seededRng(seed))
      expect(valueOf(state, choice, seat)).toBe(bruteForce(state, seat))
      checked++
    }
  }
  // Once leading and once replying in each game.
  expect(checked).toBe(games * 2)
}, 30_000)
