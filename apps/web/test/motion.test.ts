import { expect, test, vi } from 'vitest'
import { shadowOf, turnOver } from '../src/table/motion.ts'

test('a turning card swaps its back for its face exactly when it is edge-on', () => {
  document.body.innerHTML = '<div><span class="flip"><img class="back"><img class="face"></span></div>'
  const animate = vi.spyOn(Element.prototype, 'animate')
  turnOver(document.body.firstElementChild as HTMLElement, { duration: 400, delay: 50 })
  const on = (selector: string) => {
    const i = animate.mock.contexts.indexOf(document.querySelector(selector) as Element)
    return animate.mock.calls[i] as [Keyframe[], KeyframeAnimationOptions]
  }
  const [turn, timing] = on('.flip')
  expect(turn[1]).toMatchObject({ offset: 0.5, transform: 'perspective(700px) rotateY(-90deg)' })
  expect(on('.back')[0].map(({ opacity, offset }) => [offset, opacity])).toEqual([
    [0, 1], [0.5, 1], [0.5, 0], [1, 0],
  ])
  expect(on('.face')[0].map(({ opacity, offset }) => [offset, opacity])).toEqual([
    [0, 0], [0.5, 0], [0.5, 1], [1, 1],
  ])
  expect(on('.back')[1]).toEqual(timing)
  expect(on('.face')[1]).toEqual(timing)
  animate.mockRestore()
})

test('the shadow falls the same way however the card is turned', () => {
  const offset = (r: number) => {
    const [x, y] = (shadowOf({ r }).transform.match(/-?[\d.]+(?=px)/g) ?? []).map(Number) as [number, number]
    const turn = (r * Math.PI) / 180
    return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)]
  }
  for (const r of [0, 90, -5, 180]) {
    expect(offset(r)[0]).toBeCloseTo(5)
    expect(offset(r)[1]).toBeCloseTo(7)
  }
})
