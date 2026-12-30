import { describe, expect, test } from 'vitest'
import { DECK, deal, isOver, play, replyWins, seededRng, shuffle, winner } from '../src/index.ts'
import type { Card, GameEvent, GameState, PlayError, Seat } from '../src/index.ts'

function mustPlay(state: GameState, card: Card) {
  const result = play(state, state.toPlay, card)
  if (!result.ok) throw new Error(result.error)
  return result
}

function expectRejected(state: GameState, seat: Seat, card: Card, error: PlayError) {
  const before = structuredClone(state)
  expect(play(state, seat, card)).toEqual({ ok: false, error })
  expect(state).toEqual(before)
}

/** Hearts are trump. Seat 0 leads. Two stock cards remain. */
const nearlyDrawnOut: GameState = {
  hands: [['AS', '3D', '4D', '5D'], ['KS', '3C', '4C', '5C']],
  stock: ['7D', '6H'],
  trumpCard: '6H',
  led: null,
  leader: 0,
  toPlay: 0,
  played: [],
  scores: [0, 0],
  turn: 0,
}

const lastTrick = (scores: [number, number]): GameState => ({
  ...nearlyDrawnOut,
  hands: [['3S'], ['4S']],
  stock: [],
  scores,
})

describe('replyWins with hearts as trump', () => {
  test.each<[Card, Card, boolean, string]>([
    ['3S', '6S', true, 'higher rank wins though both score 0'],
    ['6S', '3S', false, 'lower rank loses though both score 0'],
    ['3H', '6H', true, 'higher trump wins though both score 0'],
    ['6H', '3H', false, 'lower trump loses though both score 0'],
    ['AS', '3H', true, 'any trump beats a non-trump'],
    ['3H', 'AS', false, 'a led trump beats any non-trump'],
    ['3S', 'AD', false, 'an off-suit non-trump never wins'],
    ['7S', 'AS', true, 'ace beats seven'],
    ['KS', 'JS', false, 'jack loses to king'],
    ['JS', 'QS', false, 'queen loses to jack'],
  ])('%s then %s → %s: %s', (led, reply, expected) => {
    expect(replyWins(led, reply, 'H')).toBe(expected)
  })
})

describe('deal', () => {
  test('alternates four cards each from the leader and turns up the ninth', () => {
    const state = deal(DECK, 1)
    expect(state.hands[1]).toEqual([DECK[0], DECK[2], DECK[4], DECK[6]])
    expect(state.hands[0]).toEqual([DECK[1], DECK[3], DECK[5], DECK[7]])
    expect(state.trumpCard).toBe(DECK[8])
    expect(state.stock).toEqual([...DECK.slice(9), DECK[8]])
    expect(state.stock.length).toBe(28)
    expect(state).toMatchObject({
      led: null, leader: 1, toPlay: 1, played: [], scores: [0, 0], turn: 0,
    })
  })
})

describe('play', () => {
  test('a lead waits on the table for the reply', () => {
    const { state, events } = mustPlay(nearlyDrawnOut, 'AS')
    expect(state).toEqual({
      ...nearlyDrawnOut,
      hands: [['3D', '4D', '5D'], ['KS', '3C', '4C', '5C']],
      led: 'AS',
      toPlay: 1,
      turn: 1,
    })
    expect(events).toEqual([{ type: 'played', seat: 0, card: 'AS' }])
  })

  test.each<Seat>([0, 1])('when seat %i wins a trick it draws first, then leads', (won) => {
    const state: GameState = {
      ...nearlyDrawnOut,
      hands: won === 0 ? [['AS'], ['KS']] : [['KS'], ['AS']],
      stock: ['7D', '7C', '6H'],
    }
    const lost = won === 0 ? 1 : 0
    const led = mustPlay(state, won === 0 ? 'AS' : 'KS')
    const { state: after, events } = mustPlay(led.state, won === 0 ? 'KS' : 'AS')
    expect(after.hands[won]).toEqual(['7D'])
    expect(after.hands[lost]).toEqual(['7C'])
    expect(after.stock).toEqual(['6H'])
    expect(after.scores[won]).toBe(15)
    expect(after.scores[lost]).toBe(0)
    expect(after).toMatchObject({ led: null, leader: won, toPlay: won, turn: 2 })
    expect(events).toEqual([
      { type: 'played', seat: 1, card: won === 0 ? 'KS' : 'AS' },
      { type: 'trick', winner: won, points: 15 },
      { type: 'drew', seat: won },
      { type: 'drew', seat: lost },
    ])
  })

  test('on the last draw the loser takes the trump card', () => {
    const { state } = mustPlay(mustPlay(nearlyDrawnOut, 'AS').state, 'KS')
    expect(state.hands[0]).toEqual(['3D', '4D', '5D', '7D'])
    expect(state.hands[1]).toEqual(['3C', '4C', '5C', '6H'])
    expect(state.stock).toEqual([])
  })

  test('an off-suit reply is allowed while holding the led suit', () => {
    const { state } = mustPlay(mustPlay(nearlyDrawnOut, 'AS').state, '3C')
    expect(state.played).toEqual(['AS', '3C'])
    expect(state.leader).toBe(0)
  })

  test('rejects the wrong seat', () => {
    expectRejected(nearlyDrawnOut, 1, 'KS', 'not_your_turn')
  })

  test('rejects the same play sent twice', () => {
    expectRejected(mustPlay(nearlyDrawnOut, 'AS').state, 0, 'AS', 'not_your_turn')
  })

  test('rejects a card that is not held', () => {
    expectRejected(nearlyDrawnOut, 0, 'KS', 'card_not_held')
  })

  test('rejects any play after the end', () => {
    const over = mustPlay(mustPlay(lastTrick([60, 60]), '3S').state, '4S').state
    expect(isOver(over)).toBe(true)
    expectRejected(over, 0, '3S', 'game_over')
    expectRejected(over, 1, '4S', 'game_over')
  })
})

describe('winner', () => {
  test.each<[[number, number], Seat | null]>([
    [[61, 59], 0],
    [[59, 61], 1],
    [[60, 60], null],
  ])('%j → %s', (scores, expected) => {
    const { state, events } = mustPlay(mustPlay(lastTrick(scores), '3S').state, '4S')
    expect(winner(state)).toBe(expected)
    expect(events.at(-1)).toEqual({ type: 'ended', winner: expected })
  })

  test('is null while cards remain, even past 60 points', () => {
    expect(winner(lastTrick([80, 40]))).toBe(null)
  })
})

test('500 random games use every card once and total 120 points', () => {
  for (let seed = 0; seed < 500; seed++) {
    const rng = seededRng(seed)
    let state = deal(shuffle(DECK, rng), rng() < 0.5 ? 0 : 1)
    const events: GameEvent[] = []
    let plays = 0
    while (!isOver(state)) {
      const hand = state.hands[state.toPlay]
      const result = mustPlay(state, hand[Math.floor(rng() * hand.length)] as Card)
      state = result.state
      events.push(...result.events)
      plays++
    }
    expect(plays).toBe(36)
    expect(state.turn).toBe(36)
    expect([...state.played].sort()).toEqual([...DECK].sort())
    expect(state.scores[0] + state.scores[1]).toBe(120)
    expect(events.filter((e) => e.type === 'ended').length).toBe(1)
  }
})
