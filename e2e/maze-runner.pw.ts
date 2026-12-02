import { expect, test } from '@playwright/test'

test('procedural cave menu starts a carved cave and Escape returns to the menu', async ({ page }) => {
  const pageErrors: string[] = []
  const caveMeshWarnings: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'warning' && message.text().includes('MarchingCubes: Geometry buffers too small')) {
      caveMeshWarnings.push(message.text())
    }
  })

  await page.goto('/')
  const canvas = page.locator('#scene canvas').first()
  await expect(canvas).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('#boot-screen')).toHaveCount(0, { timeout: 30_000 })
  await expect(page.locator('#loading-screen')).toHaveAttribute('aria-hidden', 'true', { timeout: 30_000 })
  const menuFrame = await canvas.screenshot()

  const bounds = await canvas.boundingBox()
  expect(bounds).not.toBeNull()
  await page.mouse.click(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height * 0.62)
  await expect.poll(async () => !(await canvas.screenshot()).equals(menuFrame), { timeout: 60_000 }).toBe(true)
  const mazeFrame = await canvas.screenshot()
  await page.keyboard.press('Escape')
  await expect.poll(async () => !(await canvas.screenshot()).equals(mazeFrame), { timeout: 10_000 }).toBe(true)
  expect(pageErrors).toEqual([])
  expect(caveMeshWarnings).toEqual([])
})
