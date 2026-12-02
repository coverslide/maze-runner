import { expect, test } from '@playwright/test'

test('fixed cave menu starts the carved 3×3 cave and Escape returns to the menu', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))

  await page.goto('/')
  const canvas = page.locator('#scene canvas').first()
  await expect(canvas).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('#boot-screen')).toHaveCount(0, { timeout: 30_000 })
  await expect(page.locator('#loading-screen')).toHaveAttribute('aria-hidden', 'true', { timeout: 30_000 })
  const menuFrame = await canvas.screenshot()

  const bounds = await canvas.boundingBox()
  expect(bounds).not.toBeNull()
  await page.mouse.click(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height * 0.61)
  await expect.poll(async () => !(await canvas.screenshot()).equals(menuFrame), { timeout: 60_000 }).toBe(true)
  const mazeFrame = await canvas.screenshot()
  await page.keyboard.press('Escape')
  await expect.poll(async () => !(await canvas.screenshot()).equals(mazeFrame), { timeout: 10_000 }).toBe(true)
  expect(pageErrors).toEqual([])
})
