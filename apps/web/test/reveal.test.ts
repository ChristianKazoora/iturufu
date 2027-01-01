import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { revealTrump } from '../src/table/reveal.ts'
import { placesFor } from '../src/table/places.ts'

interface Call {
  on: Element
  trumpOnTop: boolean
}
let calls: Call[] = []
let running: { on: Element; cancelled: boolean }[] = []
let trump: HTMLElement
let deck: HTMLElement
const animate = Element.prototype.animate
const places = placesFor({ width: 1280, height: 660 })

beforeEach(() => {
  vi.useFakeTimers()
  calls = []
  running = []
  document.body.innerHTML = `
    <div class="trump"><span class="shadow"></span><span class="flip"></span></div>
    <div class="deck"><span class="shadow"></span><span class="layer"></span><span class="layer"></span></div>`
  trump = document.querySelector('.trump') as HTMLElement
  deck = document.querySelector('.deck') as HTMLElement
  Element.prototype.animate = function (this: Element, _: unknown, options: KeyframeAnimationOptions) {
    calls.push({ on: this, trumpOnTop: trump.style.zIndex !== '' })
    const entry = { on: this, cancelled: false }
    running.push(entry)
    const ms = Number(options.duration) + Number(options.delay ?? 0)
    return {
      finished: new Promise((done) => setTimeout(done, ms)),
      cancel: () => (entry.cancelled = true),
    }
  } as never
  Element.prototype.getAnimations = function (this: Element) {
    return running
      .filter(({ on, cancelled }) => !cancelled && this.contains(on))
      .map((entry) => ({ cancel: () => (entry.cancelled = true) })) as never
  }
})
afterEach(() => {
  Element.prototype.animate = animate
  Element.prototype.getAnimations = () => []
})

function start(calm = false) {
  const skip = new AbortController()
  const onLand = vi.fn()
  const done = vi.fn()
  void revealTrump({ trump, deck }, { places, calm, skip: skip.signal, onLand }).then(done)
  return { skip, onLand, done }
}
const expectClean = () => {
  expect(running.filter(({ cancelled }) => !cancelled)).toEqual([])
  expect(trump.getAttribute('style') ?? '').toBe('')
  expect(deck.getAttribute('style') ?? '').toBe('')
}

test('lands once, then leaves nothing behind', async () => {
  const { onLand, done } = start()
  await vi.advanceTimersByTimeAsync(500)
  expect(onLand).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(9000)
  expect(onLand).toHaveBeenCalledTimes(1)
  expect(done).toHaveBeenCalledTimes(1)
  expectClean()
})

test.each([0, 300, 900, 1500, 2200, 2800, 3300])('skipped after %i ms: lands once, at once', async (ms) => {
  const { skip, onLand, done } = start()
  await vi.advanceTimersByTimeAsync(ms)
  skip.abort()
  await vi.advanceTimersByTimeAsync(0)
  expect(onLand).toHaveBeenCalledTimes(1)
  expect(done).toHaveBeenCalledTimes(1)
  expectClean()
  await vi.advanceTimersByTimeAsync(9000)
  expect(onLand).toHaveBeenCalledTimes(1)
  expectClean()
})

test('reduced motion: lands at once and nothing moves', async () => {
  const { onLand, done } = start(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(onLand).toHaveBeenCalledTimes(1)
  expect(done).toHaveBeenCalledTimes(1)
  expect(calls).toEqual([])
})

test('the trump is under the stack before the stack is picked up', async () => {
  start()
  await vi.advanceTimersByTimeAsync(9000)
  const [pinned, ...moved] = calls.filter(({ on }) => on === deck)
  expect(pinned).toBeDefined()
  expect(moved.length).toBeGreaterThan(2)
  expect(moved.every(({ trumpOnTop }) => !trumpOnTop)).toBe(true)
  expect(calls.some(({ on, trumpOnTop }) => on === trump && trumpOnTop)).toBe(true)
})

test('a second reveal on the same cards is not disturbed by the first being cut short', async () => {
  const first = start()
  first.skip.abort()
  const second = start()
  await vi.advanceTimersByTimeAsync(100)
  expect(running.some(({ cancelled }) => !cancelled)).toBe(true)
  await vi.advanceTimersByTimeAsync(9000)
  expect(second.onLand).toHaveBeenCalledTimes(1)
  expectClean()
})
