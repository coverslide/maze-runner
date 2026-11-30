import { expect, test } from '@playwright/test'

test('options menu starts a maze and Escape returns to the menu', async ({ page }) => {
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
  await page.mouse.click(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height * 0.695)
  await expect(page.locator('#loading-screen')).toHaveAttribute('aria-hidden', 'false', { timeout: 10_000 })
  await expect(page.locator('#loading-screen')).toHaveAttribute('aria-hidden', 'true', { timeout: 60_000 })

  const mazeFrame = await canvas.screenshot()
  expect(mazeFrame.equals(menuFrame)).toBe(false)
  const firstTimerFrame = await page.screenshot({ clip: { x: 8, y: 8, width: 630, height: 80 } })
  await page.waitForTimeout(1_300)
  const updatedTimerFrame = await page.screenshot({ clip: { x: 8, y: 8, width: 630, height: 80 } })
  expect(updatedTimerFrame.equals(firstTimerFrame)).toBe(false)

  await page.keyboard.press('Escape')
  await page.waitForTimeout(600)
  const returnedMenuFrame = await canvas.screenshot()
  expect(returnedMenuFrame.equals(mazeFrame)).toBe(false)
  expect(pageErrors).toEqual([])
})
