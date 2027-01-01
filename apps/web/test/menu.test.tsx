import { seededRng } from '@iturufu/engine'
import type { Card } from '@iturufu/engine'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../src/App.tsx'
import { resultText } from '../src/copy.ts'
import { newMatch, playCard } from '../src/game/match.ts'
import { cardBack } from '../src/pencil/cards.ts'
import { loadMatch, loadSettings, saveMatch } from '../src/storage.ts'

vi.mock('../src/table/reveal.ts', () => ({
  revealTrump: async (_: unknown, { onLand }: { onLand(): void }) => onLand(),
}))
vi.mock('../src/pencil/cards.ts', () => ({
  cardFace: (card: string) => `face:${card}`,
  cardBack: (pattern: string) => `back:${pattern}`,
  cardShadow: () => 'shadow:',
}))

beforeEach(() => vi.useFakeTimers())
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const pattern = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name })

async function openMenu() {
  const view = render(<App />)
  await pass(0)
  click('Settings')
  return view
}
function startedGame() {
  const match = newMatch(4, 0, seededRng(5))
  const started = playCard(match, 0, match.state.hands[0][0] as Card).match
  saveMatch(started)
  return started
}

test('diamonds is chosen on the first visit', async () => {
  await openMenu()
  expect(pattern('Diamonds').checked).toBe(true)
  expect(screen.getByRole<HTMLInputElement>('slider').value).toBe('4')
})

test('a pattern applies at once, leaves the game alone, and is remembered', async () => {
  const before = startedGame()
  const { container, unmount } = await openMenu()
  fireEvent.click(pattern('Spiral'))
  expect(loadSettings().pattern).toBe('spiral')
  expect(loadMatch()).toEqual(before)
  const backs = [...container.querySelectorAll('.stage .deck img')].map((i) => i.getAttribute('src'))
  expect(new Set(backs)).toEqual(new Set([cardBack('spiral')]))
  unmount()
  await openMenu()
  expect(pattern('Spiral').checked).toBe(true)
})

test('a level waits for the next game', async () => {
  startedGame()
  await openMenu()
  fireEvent.change(screen.getByRole('slider'), { target: { value: '9' } })
  expect(loadSettings().level).toBe(9)
  expect(loadMatch()?.level).toBe(4)
  click('New game')
  click('Leave this game')
  await pass(0)
  expect(loadMatch()?.level).toBe(9)
  expect(loadMatch()?.moves).toEqual([])
})

test('a level chosen before the first card counts for this game', async () => {
  saveMatch(newMatch(4, 0, seededRng(5)))
  await openMenu()
  const before = loadMatch()
  fireEvent.change(screen.getByRole('slider'), { target: { value: '10' } })
  expect(loadMatch()).toEqual({ ...before, level: 10 })
})

test('leaving a started game asks first, and can be called off', async () => {
  const before = startedGame()
  await openMenu()
  click('New game')
  expect(loadMatch()).toEqual(before)
  click('Keep playing')
  expect(loadMatch()).toEqual(before)
  expect(screen.queryByRole('button', { name: 'Leave this game' })).toBeNull()
})

test('an untouched game is replaced without asking', async () => {
  saveMatch(newMatch(4, 0, seededRng(5)))
  await openMenu()
  const before = loadMatch()?.deck
  click('New game')
  await pass(0)
  expect(loadMatch()?.deck).not.toEqual(before)
})

test('result texts', () => {
  expect(resultText({ scores: [71, 49], winner: 0 })).toBe('You win, 71 to 49')
  expect(resultText({ scores: [49, 71], winner: 1 })).toBe('Computer wins, 71 to 49')
  expect(resultText({ scores: [60, 60], winner: null })).toBe('Tie, 60 each')
})

test('a finished game still shows its result after a reload', async () => {
  let match = newMatch(4, 0, seededRng(5))
  while (match.moves.length < 36) {
    const seat = match.state.toPlay
    match = playCard(match, seat, match.state.hands[seat][0] as Card).match
  }
  saveMatch(match)
  render(<App />)
  await pass(0)
  expect(screen.getByRole('button', { name: 'Play again' })).toBeTruthy()
})
