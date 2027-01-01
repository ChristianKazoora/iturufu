import { isOver, seededRng } from '@iturufu/engine'
import type { Card, Seat } from '@iturufu/engine'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../src/App.tsx'
import { cardName } from '../src/copy.ts'
import { newMatch, playCard } from '../src/game/match.ts'
import type { Match } from '../src/game/match.ts'
import { loadMatch, saveMatch } from '../src/storage.ts'

vi.mock('../src/table/reveal.ts', () => ({
  revealTrump: async (_: unknown, { onLand }: { onLand(): void }) => onLand(),
  enter() {},
}))

beforeEach(() => vi.useFakeTimers())

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const hand = () => within(screen.getByRole('group', { name: 'Your hand' })).queryAllByRole('button')
const moves = () => loadMatch()?.moves.length
const ready = () => hand().every((card) => card.getAttribute('aria-disabled') === 'false')

async function open(leader: Seat, prepare = (match: Match) => match) {
  saveMatch(prepare(newMatch(4, leader, seededRng(5))))
  const view = render(<App />)
  await pass(0)
  return view
}
const settle = async () => {
  for (let i = 0; i < 40 && !ready(); i++) await pass(200)
}

test('deals four cards, and the player can lead at once', async () => {
  await open(0)
  expect(hand()).toHaveLength(4)
  expect(ready()).toBe(true)
})

test('two fast clicks play one card, even when the first wins the trick', async () => {
  for (const leader of [0, 1] as const) {
    const { unmount } = await open(leader)
    await settle()
    const before = moves() as number
    const [first, second] = hand()
    act(() => {
      fireEvent.click(first as HTMLElement)
      fireEvent.click(second as HTMLElement)
      fireEvent.click(first as HTMLElement)
    })
    expect(moves()).toBe(before + 1)
    unmount()
  }
})

test('hand waits during the computer turn', async () => {
  await open(1)
  expect(ready()).toBe(false)
  fireEvent.click(hand()[0] as HTMLElement)
  expect(moves()).toBe(0)
  await settle()
  expect(moves()).toBe(1)
  expect(ready()).toBe(true)
})

test('reload on the computer turn: the computer plays exactly once', async () => {
  const { unmount } = await open(0)
  fireEvent.click(hand()[0] as HTMLElement)
  expect(moves()).toBe(1)
  await pass(100)
  unmount()
  await pass(5000)
  expect(moves()).toBe(1)
  render(<App />)
  await pass(950)
  expect(moves()).toBe(2)
})

test('says who played what and who took the trick', async () => {
  await open(1)
  await settle()
  const led = loadMatch()?.state.led as Card
  const status = screen.getByRole('status')
  expect(status.textContent).toBe(`Computer played ${cardName(led)}.`)
  const mine = loadMatch()?.state.hands[0][0] as Card
  fireEvent.click(screen.getByRole('button', { name: `Play ${cardName(mine)}` }))
  const after = loadMatch()?.state
  const gained = (after?.scores[0] as number) + (after?.scores[1] as number)
  const taker = after?.leader === 0 ? 'You take' : 'Computer takes'
  expect(status.textContent).toBe(
    `You played ${cardName(mine)}. ${taker} the trick: ${gained} points.`,
  )
})

test('keyboard focus stays in the hand after playing', async () => {
  await open(0)
  const card = hand()[3] as HTMLElement
  card.focus()
  fireEvent.click(card)
  expect(hand()).toContain(document.activeElement)
})

test('a whole game ends with a result, and the next game swaps the leader', async () => {
  await open(1, (match) => {
    while (match.moves.length < 34) {
      const seat = match.state.toPlay
      match = playCard(match, seat, match.state.hands[seat][0] as Card).match
    }
    return match
  })
  await settle()
  for (let i = 0; i < 40 && !screen.queryByRole('button', { name: 'Play again' }); i++) {
    if (hand()[0]) fireEvent.click(hand()[0] as HTMLElement)
    await pass(200)
  }
  const match = loadMatch() as Match
  expect(isOver(match.state)).toBe(true)
  const again = screen.getByRole('button', { name: 'Play again' })
  expect(document.activeElement).toBe(again)
  const { scores } = match.state
  const ending = scores[0] === scores[1] ? 'Tie' : scores[0] > scores[1] ? 'You win' : 'Computer wins'
  expect(screen.getByRole('status').textContent).toMatch(new RegExp(`points\\. ${ending}, \\d+`))
  fireEvent.click(again)
  await pass(0)
  expect(hand()).toContain(document.activeElement)
  expect(loadMatch()?.leader).toBe(0)
  expect(moves()).toBe(0)
  expect(hand()).toHaveLength(4)
})

test('first lead is random', async () => {
  const leaders = new Set<Seat | undefined>()
  for (let i = 0; i < 40; i++) {
    localStorage.clear()
    const { unmount } = render(<App />)
    leaders.add(loadMatch()?.leader)
    unmount()
  }
  expect(leaders).toEqual(new Set([0, 1]))
})

test('a new game shows the trump callout, a resumed one does not', async () => {
  const fresh = await open(0)
  expect(fresh.container.querySelector('.callout')).not.toBeNull()
  expect(screen.getByRole('status').textContent).toMatch(/are trump\.$/)
  fresh.unmount()
  localStorage.clear()
  const resumed = await open(0, (match) => playCard(match, 0, match.state.hands[0][0] as Card).match)
  expect(resumed.container.querySelector('.callout')).toBeNull()
})
