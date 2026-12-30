import { expect, test } from 'vitest'
import { DECK, points, secureRng, seededRng, shuffle, strength, suitOf } from '../src/index.ts'
import type { Card } from '../src/index.ts'

test('deck has 36 distinct cards worth 120 points', () => {
  expect(DECK.length).toBe(36)
  expect(new Set(DECK).size).toBe(36)
  expect(DECK.reduce((n, c) => n + points(c), 0)).toBe(120)
})

test('ranks run from 3 up to ace, with the 7 second strongest', () => {
  const spades: Card[] = ['3S', '4S', '5S', '6S', 'QS', 'JS', 'KS', '7S', 'AS']
  expect(spades.map(strength)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
})

test('only the top five ranks score', () => {
  const hearts: Card[] = ['AH', '7H', 'KH', 'JH', 'QH', '6H', '5H', '4H', '3H']
  expect(hearts.map(points)).toEqual([11, 10, 4, 3, 2, 0, 0, 0, 0])
})

test('suitOf reads the suit', () => {
  const sevens: Card[] = ['7S', '7H', '7D', '7C']
  expect(sevens.map(suitOf)).toEqual(['S', 'H', 'D', 'C'])
})

test('a seed fixes the shuffle', () => {
  expect(shuffle(DECK, seededRng(1))).toEqual(shuffle(DECK, seededRng(1)))
  expect(shuffle(DECK, seededRng(1))).not.toEqual(shuffle(DECK, seededRng(2)))
})

test('shuffling keeps every card and leaves its input alone', () => {
  const before = [...DECK]
  expect([...shuffle(DECK, secureRng)].sort()).toEqual([...DECK].sort())
  expect(DECK).toEqual(before)
})

test.each([
  ['seededRng', seededRng(3)],
  ['secureRng', secureRng],
])('%s stays in [0, 1) and spreads evenly', (_name, rng) => {
  const values = Array.from({ length: 10_000 }, rng)
  expect(values.every((v) => v >= 0 && v < 1)).toBe(true)
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  expect(mean).toBeGreaterThan(0.47)
  expect(mean).toBeLessThan(0.53)
})
