import { drawnShare, expect, hand, playable, saved, test } from './table.ts'

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true })
  test('fits the screen and every card can be tapped', async ({ page }) => {
    await page.goto('/')
    await page.locator('.stage').tap()
    await expect(playable(page)).toHaveCount(4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    for (const card of await hand(page).all()) {
      await card.click({ trial: true })
      const box = await card.boundingBox()
      expect(box?.width).toBeGreaterThan(44)
      expect(box?.x).toBeGreaterThanOrEqual(0)
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390)
    }
    await hand(page).last().tap()
    await expect.poll(async () => (await saved(page)).moves.length).toBeGreaterThan(0)
  })
})

test.describe('small window', () => {
  test.use({ viewport: { width: 820, height: 520 } })
  test('cards are dealt straight to where they stay', async ({ page }) => {
    await page.addInitScript(() => {
      const original = Element.prototype.animate
      Element.prototype.animate = function (this: HTMLElement, frames, options) {
        const last = (frames as Keyframe[]).at(-1)
        this.dataset.landsAt ??= String(last?.transform)
        return original.call(this, frames, options)
      }
    })
    await page.goto('/')
    await expect(hand(page)).toHaveCount(4)
    const flights = await page.locator('.card:has(.play)').evaluateAll((cards) =>
      (cards as HTMLElement[]).map((card) => {
        const landsAt = new DOMMatrix(card.dataset.landsAt)
        const staysAt = new DOMMatrix(card.style.transform)
        return Math.hypot(landsAt.e - staysAt.e, landsAt.f - staysAt.f)
      }),
    )
    for (const gap of flights) expect(gap).toBeLessThan(1)
  })
})

test('without WebGL a plain floor shows and the game plays', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      return args[0] === 'webgl2' ? null : original.apply(this, args as never)
    } as never
  })
  await page.goto('/')
  await page.locator('.stage').click()
  await playable(page).first().click()
  await expect.poll(async () => (await saved(page)).moves.length).toBeGreaterThan(0)
  expect(await drawnShare(page)).toBeGreaterThan(0.2)
})

test('the table comes back after the browser drops it', async ({ page }) => {
  await page.goto('/')
  await page.locator('.stage').click()
  const plain = await page.locator('.stage > canvas').isHidden()
  test.skip(plain, 'no graphics chip here, so there is no drawn table to lose')
  await expect.poll(() => drawnShare(page)).toBeGreaterThan(0.3)
  const drop = (method: 'loseContext' | 'restoreContext') =>
    page.evaluate((name) => {
      const canvas = document.querySelector('.stage > canvas') as HTMLCanvasElement & { lose?: never }
      const store = window as unknown as { lose?: WEBGL_lose_context | null }
      store.lose ??= canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context') ?? null
      store.lose?.[name]()
    }, method)
  await drop('loseContext')
  await expect.poll(() => drawnShare(page)).toBeLessThan(0.1)
  await drop('restoreContext')
  await expect.poll(() => drawnShare(page)).toBeGreaterThan(0.3)
})

test('blocked storage: the game still plays', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError')
      },
    })
  })
  await page.goto('/')
  await page.locator('.stage').click()
  const before = await hand(page).count()
  await playable(page).first().click()
  await expect(hand(page)).toHaveCount(before - 1)
})

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('the trump is up at once and nothing moves', async ({ page }) => {
    await page.goto('/')
    await expect(hand(page)).toHaveCount(4)
    await page.evaluate(() => localStorage.clear())
    await page.reload({ waitUntil: 'commit' })
    await expect(hand(page)).toHaveCount(4)
    // Shown once the trump is up. The moving reveal takes 3.5 s to get there.
    await expect(page.locator('.stock')).toBeVisible({ timeout: 1500 })
    await expect(playable(page)).toHaveCount(4)
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  })
})
