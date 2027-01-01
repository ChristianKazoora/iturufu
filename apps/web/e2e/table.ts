import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test as base, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { secureRng } from '@iturufu/engine'
import type { Seat } from '@iturufu/engine'
import { newMatch, toSaved } from '../src/game/match.ts'

const DIST = join(import.meta.dirname, '../dist')

/** Every test fails on a console error or a request to another site. */
export const test = base.extend<{ watched: undefined }>({
  watched: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(String(error)))
      page.on('console', (message) => {
        // Logged by WebKit when the graphics process is busy. The table recovers, and has its own test.
        if (message.text() === 'WebGL: context lost.') return
        if (message.type() === 'error') problems.push(message.text())
      })
      page.on('request', (request) => {
        const url = request.url()
        if (!url.startsWith(baseURL as string) && !/^(data|blob):/.test(url)) problems.push(url)
      })
      await page.route('**/*', (route) => {
        const { origin, pathname } = new URL(route.request().url())
        const path = join(DIST, pathname === '/' ? 'index.html' : pathname)
        if (origin !== baseURL || !existsSync(path)) return route.abort()
        return route.fulfill({ path })
      })
      await use(undefined)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})
export { expect }

export const hand = (page: Page) => page.getByRole('group', { name: 'Your hand' }).getByRole('button')
export const playable = (page: Page) => page.locator('.play[aria-disabled=false]')
export const result = (page: Page) => page.getByRole('region', { name: 'Result' })

/** Opens a new game in which this seat leads. */
export async function startAs(page: Page, leader: Seat) {
  const match = JSON.stringify(toSaved(newMatch(4, leader, secureRng)))
  await page.addInitScript((text) => {
    localStorage.setItem('iturufu.match', text)
  }, match)
  await page.goto('/')
}

/** Skips the trump reveal, then waits until the game no longer takes a click for a double click. */
export async function skipReveal(page: Page) {
  await page.locator('.stage').click()
  await page.waitForTimeout(500)
}

interface Saved {
  moves: string[]
  deck: string[]
}
export const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('iturufu.match') as string)) as Promise<Saved>

export const names = (page: Page) =>
  hand(page).evaluateAll((cards) => cards.map((card) => card.getAttribute('aria-label')))

/** Share of the table that is not plain paper. */
export const drawnShare = async (page: Page) => {
  const picture = await page.locator('.stage').screenshot()
  return page.evaluate(async (base64) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = new OffscreenCanvas(image.width, image.height)
    const c = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D
    c.drawImage(image, 0, 0)
    // The left edge never holds cards.
    const { data } = c.getImageData(30, 60, 90, image.height - 120)
    let dark = 0
    for (let i = 0; i < data.length; i += 4) if ((data[i + 2] as number) < 200) dark++
    return dark / (data.length / 4)
  }, picture.toString('base64'))
}
