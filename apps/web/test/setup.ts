import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no canvas, layout or animations.
const pencil = new Proxy({ canvas: { width: 1, height: 1 } } as Record<string, unknown>, {
  get: (known, name: string) => known[name] ?? (() => ({ data: [] })),
})
HTMLCanvasElement.prototype.getContext = ((type: string) => (type === '2d' ? pencil : null)) as never
HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.matchMedia = ((query: string) => ({
  matches: false, media: query, addEventListener() {}, removeEventListener() {},
})) as never
Element.prototype.animate = (() => ({
  finished: Promise.resolve(), cancel() {}, finish() {},
})) as never
Element.prototype.getAnimations = () => []

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
})

// jsdom may lack modal dialogs; the browser tests cover focus and Escape.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false
}
