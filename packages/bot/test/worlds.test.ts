import { seededRng, viewFor } from '@iturufu/engine'
import type { PlayerView } from '@iturufu/engine'
import { expect, test } from 'vitest'
import { sampleWorld } from '../src/index.ts'
import { randomGame } from './helpers.ts'

/** 1,008 views: every turn of 28 random games, seen by the player to move. */
const views: PlayerView[] = Array.from({ length: 28 }, (_, seed) => [...randomGame(seed)])
  .flat()
  .map((state) => viewFor(state, state.toPlay))

const sample = (view: PlayerView, memory: number, seed: number) => {
  const world = sampleWorld(view, memory, seededRng(seed))
  return { ...world, all: [...world.opponent, ...world.stock] }
}

test.each([0, 0.5, 1])('with memory %d, worlds fit the view', (memory) => {
  expect(views.length).toBeGreaterThanOrEqual(1000)
  views.forEach((view, seed) => {
    const { opponent, stock, all } = sample(view, memory, seed)
    expect(opponent.length).toBe(view.opponentCount)
    expect(stock.length).toBe(view.stockCount)
    expect(new Set(all).size).toBe(all.length)
    const seen = [...view.hand, view.led, ...view.played.slice(-2)]
    expect(all.filter((card) => seen.includes(card))).toEqual([])
  })
})

test('perfect memory never deals a played card again', () => {
  views.forEach((view, seed) => {
    const { all } = sample(view, 1, seed)
    expect(all.filter((card) => view.played.includes(card))).toEqual([])
  })
})

test('no memory sometimes deals a played card again', () => {
  const repeats = views.filter((view, seed) =>
    sample(view, 0, seed).all.some((card) => view.played.includes(card)),
  )
  expect(repeats.length).toBeGreaterThan(100)
})

test.each([0, 1])('with memory %d, the trump card is where it must be', (memory) => {
  const places = { stock: 0, opponent: 0, seen: 0 }
  views.forEach((view, seed) => {
    const { opponent, stock, all } = sample(view, memory, seed)
    const seen = [...view.hand, view.led, ...view.played].includes(view.trumpCard)
    if (view.stockCount > 0) {
      expect(stock.at(-1)).toBe(view.trumpCard)
      places.stock++
    } else if (seen) {
      expect(all).not.toContain(view.trumpCard)
      places.seen++
    } else {
      expect(opponent).toContain(view.trumpCard)
      places.opponent++
    }
  })
  expect(Math.min(...Object.values(places))).toBeGreaterThan(0)
})
