import { FRAGMENT, VERTEX } from '../src/table/shader.ts'
import { drawnShare, expect, hand, playable, saved, skipReveal, test } from './table.ts'

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true })
  test('fits the screen and every card can be tapped', async ({ page }) => {
    await page.goto('/')
    await skipReveal(page)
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
  await skipReveal(page)
  await playable(page).first().click()
  await expect.poll(async () => (await saved(page)).moves.length).toBeGreaterThan(0)
  expect(await drawnShare(page)).toBeGreaterThan(0.2)
})

test('the table comes back after the browser drops it', async ({ page }) => {
  await page.goto('/')
  await skipReveal(page)
  // Asks the browser, not the game: a table that fails to draw must not skip its own test.
  const capable = await page.evaluate(
    () =>
      new OffscreenCanvas(1, 1).getContext('webgl2', { failIfMajorPerformanceCaveat: true }) !== null,
  )
  test.skip(!capable, 'no graphics chip here, so there is no drawn table to lose')
  const canvas = page.locator('.stage > canvas')
  await expect(canvas).toBeVisible()
  await expect.poll(() => drawnShare(page)).toBeGreaterThan(0.3)
  const drop = (method: 'loseContext' | 'restoreContext') =>
    page.evaluate((name) => {
      const canvas = document.querySelector('.stage > canvas') as HTMLCanvasElement & { lose?: never }
      const store = window as unknown as { lose?: WEBGL_lose_context | null }
      store.lose ??= canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context') ?? null
      store.lose?.[name]()
    }, method)
  await drop('loseContext')
  await expect(canvas).toBeHidden()
  expect(await drawnShare(page)).toBeGreaterThan(0.2)
  await drop('restoreContext')
  await expect(canvas).toBeVisible()
  await expect.poll(() => drawnShare(page)).toBeGreaterThan(0.3)
})

/** Runs on machines without a graphics chip too, so a broken shader cannot hide behind the plain floor. */
test('the table shader builds', async ({ page, browserName }) => {
  await page.goto('/')
  const log = await page.evaluate(
    ([vertex, fragment]) => {
      const gl = new OffscreenCanvas(1, 1).getContext('webgl2')
      if (!gl) return 'no WebGL2'
      const program = gl.createProgram()
      const logs = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
        const shader = gl.createShader(type as number) as WebGLShader
        gl.shaderSource(shader, source as string)
        gl.compileShader(shader)
        gl.attachShader(program, shader)
        return gl.getShaderInfoLog(shader)
      })
      gl.linkProgram(program)
      return gl.getProgramParameter(program, gl.LINK_STATUS) ? 'built' : logs.join()
    },
    [VERTEX, FRAGMENT] as const,
  )
  test.skip(browserName === 'webkit' && log === 'no WebGL2', 'this WebKit build has no WebGL2')
  expect(log).toBe('built')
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
  await skipReveal(page)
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
