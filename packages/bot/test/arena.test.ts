import { expect, test } from 'vitest'
import { LEVELS, playPairs, ratingsFrom, summarise } from '../src/index.ts'

test('the same seed repeats exactly', () => {
  const run = (seed: number) => playPairs(LEVELS[3], LEVELS[4], 30, seed)
  expect(run(1)).toEqual(run(1))
  expect(run(1)).not.toEqual(run(2))
})

test('a bot is even against itself', () => {
  const { score, wins, losses, ties } = playPairs(LEVELS[8], LEVELS[8], 200, 1)
  expect(wins + losses + ties).toBe(400)
  expect(score).toBeGreaterThan(0.4)
  expect(score).toBeLessThan(0.6)
}, 30_000)

test('level 8 beats level 1', () => {
  expect(playPairs(LEVELS[8], LEVELS[1], 100, 1).low).toBeGreaterThan(0.5)
}, 30_000)

test('summarise takes the bound from whole pairs, not single games', () => {
  // Every pair is one win and one loss: no spread between pairs, so no doubt.
  expect(summarise([[1, 0], [0, 1], [1, 0]])).toEqual({
    wins: 3, losses: 3, ties: 0, score: 0.5, low: 0.5,
  })
  // Pair scores 1, .5, .5, 0 (sample deviation .408): .5 - 1.96 × .408 / 2.
  const mixed = summarise([[1, 1], [0.5, 0.5], [1, 0], [0, 0]])
  expect(mixed).toMatchObject({ wins: 3, losses: 3, ties: 2, score: 0.5 })
  expect(mixed.low).toBeCloseTo(0.1, 3)
})

test('ratings place level 5 at 1200 and stack the gaps around it', () => {
  // 10/11 is a gap of 400, an even score is a gap of 0.
  const scores = [0.5, 0.5, 0.5, 10 / 11, 10 / 11, 0.5, 0.5, 0.5, 0.75]
  expect(ratingsFrom(scores)).toEqual({
    1: 800, 2: 800, 3: 800, 4: 800, 5: 1200, 6: 1600, 7: 1600, 8: 1600, 9: 1600, 10: 1791,
  })
})
