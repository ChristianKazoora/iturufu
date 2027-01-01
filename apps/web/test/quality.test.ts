import { expect, test } from 'vitest'
import { nextScale } from '../src/table/quality.ts'

const frames = (ms: number, count = 30) => Array.from({ length: count }, () => ms)

test('slow frames lower the detail one step at a time, down to a floor', () => {
  expect(nextScale(frames(30), 2)).toBe(1.5)
  expect(nextScale(frames(30), 1.5)).toBe(1)
  expect(nextScale(frames(30), 1)).toBe(0.75)
  expect(nextScale(frames(30), 0.75)).toBe(0.75)
})

test('an odd screen scale drops to the next step below', () => {
  expect(nextScale(frames(30), 1.25)).toBe(1)
})

test('fast frames leave it alone, and so does one long hiccup', () => {
  expect(nextScale(frames(17), 2)).toBe(2)
  expect(nextScale(frames(24), 2)).toBe(2)
  expect(nextScale([...frames(17, 29), 900], 2)).toBe(2)
})

test('waits for 30 frames before judging', () => {
  expect(nextScale(frames(60, 29), 2)).toBe(2)
})
