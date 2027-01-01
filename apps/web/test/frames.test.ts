import { isOver, play, points, seededRng } from '@iturufu/engine'
import type { Card, GameState } from '@iturufu/engine'
import { expect, test } from 'vitest'
import { framesFor } from '../src/game/frames.ts'
import { newMatch } from '../src/game/match.ts'

/** Plays the first card in hand each time, and gives every step to `see`. */
function wholeGame(seed: number, see: (before: GameState, after: GameState, card: Card) => void) {
  let state = newMatch(4, 0, seededRng(seed)).state
  while (!isOver(state)) {
    const card = state.hands[state.toPlay][0] as Card
    const result = play(state, state.toPlay, card)
    if (!result.ok) throw new Error(result.error)
    see(state, result.state, card)
    state = result.state
  }
}
const frames = (before: GameState, card: Card) => {
  const result = play(before, before.toPlay, card)
  if (!result.ok) throw new Error(result.error)
  return framesFor(before, result)
}

test('a led card gives one frame, a reply three', () => {
  wholeGame(1, (before, after, card) => {
    const seen = frames(before, card)
    expect(seen).toHaveLength(before.led ? 3 : 1)
    expect(seen.at(-1)?.view.scores).toEqual(after.scores)
  })
})

test('a reply shows both cards before scores, hand and stock change', () => {
  wholeGame(2, (before, after, card) => {
    if (!before.led) return
    const [both, collect, drawn] = frames(before, card)
    expect(both?.trick).toEqual({ led: before.led, reply: card, leader: before.leader, winner: null })
    expect(collect?.trick?.winner).toBe(after.leader)
    for (const frame of [both, collect]) {
      expect(frame?.view.scores).toEqual(before.scores)
      expect(frame?.view.stockCount).toBe(before.stock.length)
      expect(frame?.view.hand).toEqual(before.hands[0].filter((c) => c !== card))
      expect(frame?.view.opponentCount).toBe(before.hands[1].length - (before.toPlay === 1 ? 1 : 0))
    }
    expect(drawn?.trick).toBeNull()
    expect(drawn?.view.hand).toEqual(after.hands[0])
    const gained = points(before.led) + points(card)
    expect((drawn?.view.scores[after.leader] as number) - before.scores[after.leader]).toBe(gained)
  })
})

test('no frame gives away the computer hand', () => {
  wholeGame(3, (before, after, card) => {
    const text = JSON.stringify(frames(before, card))
    for (const hidden of after.hands[1]) {
      if (hidden !== after.trumpCard) expect(text).not.toContain(hidden)
    }
  })
})

test('last draw: the stack is gone and the loser holds the trump card', () => {
  let checked = 0
  wholeGame(4, (before, after, card) => {
    if (before.stock.length !== 2 || !before.led) return
    checked++
    const last = frames(before, card).at(-1)
    expect(last?.view.stockCount).toBe(0)
    expect(after.hands[after.leader === 0 ? 1 : 0]).toContain(after.trumpCard)
  })
  expect(checked).toBe(1)
})
