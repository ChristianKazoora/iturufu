import { seededRng } from '@iturufu/engine'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { newMatch } from '../src/game/match.ts'
import { DEFAULTS, loadMatch, loadSettings, saveMatch, saveSettings } from '../src/storage.ts'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

test('first visit: diamonds at level 4', () => {
  expect(loadSettings()).toEqual({ pattern: 'diamonds', level: 4 })
  expect(loadMatch()).toBeNull()
})

test('settings and match come back', () => {
  saveSettings({ pattern: 'spiral', level: 9 })
  expect(loadSettings()).toEqual({ pattern: 'spiral', level: 9 })
  const match = newMatch(9, 0, seededRng(1))
  saveMatch(match)
  expect(loadMatch()).toEqual(match)
})

test('unknown values fall back to the default, field by field', () => {
  localStorage.setItem('iturufu.settings', '{"pattern":"plaid","level":7}')
  expect(loadSettings()).toEqual({ pattern: 'diamonds', level: 7 })
  localStorage.setItem('iturufu.settings', '{"pattern":"zigzag","level":0}')
  expect(loadSettings()).toEqual({ pattern: 'zigzag', level: 4 })
})

test.each(['not json', 'null', '[]', '3'])('nonsense in storage: %s', (text) => {
  localStorage.setItem('iturufu.settings', text)
  localStorage.setItem('iturufu.match', text)
  expect(loadSettings()).toEqual(DEFAULTS)
  expect(loadMatch()).toBeNull()
})

test('blocked storage: defaults load and saving does not throw', () => {
  vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('denied', 'SecurityError')
  })
  expect(loadSettings()).toEqual(DEFAULTS)
  expect(loadMatch()).toBeNull()
  expect(() => saveSettings(DEFAULTS)).not.toThrow()
})

test('full storage: saving does not throw', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  expect(() => saveMatch(newMatch(4, 0, seededRng(1)))).not.toThrow()
})
