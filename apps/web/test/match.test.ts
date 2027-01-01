import { DECK, isOver, seededRng } from '@iturufu/engine'
import type { Card } from '@iturufu/engine'
import { expect, test } from 'vitest'
import { fromSaved, newMatch, playCard, toSaved } from '../src/game/match.ts'
import type { Match } from '../src/game/match.ts'

const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value))
const start = () => newMatch(4, 1, seededRng(7))
const step = (match: Match) => {
  const seat = match.state.toPlay
  return playCard(match, seat, match.state.hands[seat][0] as Card).match
}

test('a saved game comes back exactly, at every point of a full game', () => {
  let match = start()
  let plays = 0
  expect(fromSaved(json(toSaved(match)))).toEqual(match)
  while (!isOver(match.state)) {
    match = step(match)
    plays++
    expect(fromSaved(json(toSaved(match)))).toEqual(match)
  }
  expect(plays).toBe(36)
})

const good = () => json(toSaved(step(start()))) as Record<string, unknown>
const deck = () => [...(good().deck as Card[])]
const damaged: [string, unknown][] = [
  ['null', null],
  ['text', 'x'],
  ['empty object', {}],
  ['other version', { ...good(), v: 2 }],
  ['short deck', { ...good(), deck: deck().slice(1) }],
  ['repeated card', { ...good(), deck: [deck()[1], ...deck().slice(1)] }],
  ['unknown card', { ...good(), deck: ['ZZ', ...deck().slice(1)] }],
  ['moves not a list', { ...good(), moves: 'AS' }],
  ['card not held', { ...good(), moves: [deck()[35]] }],
  ['level 11', { ...good(), level: 11 }],
  ['level as text', { ...good(), level: '4' }],
  ['leader 2', { ...good(), leader: 2 }],
]
test.each(damaged)('rejects a damaged save: %s', (_, raw) => {
  expect(fromSaved(raw)).toBeNull()
})

test('a rejected play leaves the match alone', () => {
  const before = start()
  const out = playCard(before, 0, before.state.hands[0][0] as Card)
  expect(out.result).toEqual({ ok: false, error: 'not_your_turn' })
  expect(out.match).toBe(before)
})

test('deals the whole deck', () => {
  expect([...start().deck].sort()).toEqual([...DECK].sort())
})
