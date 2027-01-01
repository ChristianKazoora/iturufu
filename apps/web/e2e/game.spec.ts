import { expect, hand, names, playable, result, saved, test } from './table.ts'

test('a full game to a result, then another', async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto('/')
  await expect(hand(page)).toHaveCount(4)
  await expect(async () => {
    if (await result(page).isVisible()) return
    await playable(page).first().click({ timeout: 300 })
    throw new Error('still playing')
  }).toPass({ timeout: 200_000, intervals: [100] })

  const scores = await page.locator('.tag b').allTextContents()
  expect(scores.map(Number).reduce((a, b) => a + b)).toBe(120)
  await page.reload()
  await expect(result(page)).toBeVisible()
  await page.getByRole('button', { name: 'Play again' }).click()
  await expect(hand(page)).toHaveCount(4)
  await expect(result(page)).toBeHidden()
})

test('a reload in mid-game keeps the hand, scores and pattern', async ({ page }) => {
  await page.goto('/')
  await page.locator('.stage').click()
  for (const moves of [2, 4]) {
    await playable(page).first().click()
    await expect.poll(async () => (await saved(page)).moves.length).toBeGreaterThanOrEqual(moves - 1)
  }
  // By keyboard: Safari does not focus a button that is clicked.
  await page.getByRole('button', { name: 'Settings' }).press('Enter')
  await page.getByText('Zigzag bands').click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused()
  await expect(playable(page).first()).toBeVisible()
  const before = { hand: await names(page), scores: await page.locator('.tag').allTextContents() }
  const { deck } = await saved(page)

  await page.reload()
  await expect(playable(page).first()).toBeVisible()
  expect({ hand: await names(page), scores: await page.locator('.tag').allTextContents() }).toEqual(before)
  expect((await saved(page)).deck).toEqual(deck)
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByRole('radio', { name: 'Zigzag bands' })).toBeChecked()
})

test('the whole game can be reached by keyboard', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari leaves buttons out of the Tab order by default')
  await page.goto('/')
  await page.keyboard.press('Space')
  await expect(playable(page).first()).toBeVisible()
  const before = (await saved(page)).moves.length
  while (!(await page.evaluate(() => document.activeElement?.matches('.play')))) {
    await page.keyboard.press('Tab')
  }
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await saved(page)).moves.length).toBeGreaterThan(before)
})

test('a click skips the reveal without playing the card under it', async ({ page }) => {
  await page.goto('/')
  await hand(page).first().click({ force: true })
  await expect(page.locator('.callout')).toBeVisible({ timeout: 700 })
  await expect(hand(page)).toHaveCount(4)
})
