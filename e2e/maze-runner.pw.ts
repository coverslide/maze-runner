import { expect, test } from '@playwright/test'

test('procedural cave menu starts a carved cave and Escape returns to the menu', async ({ page }) => {
  const pageErrors: string[] = []
  const caveMeshWarnings: string[] = []
  const propAssetsLoaded = new Set<string>()
  const propAssetFailures: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (!url.pathname.includes('/assets/maze/')) return
    if (response.ok()) propAssetsLoaded.add(url.pathname)
    else propAssetFailures.push(`${response.status()} ${url.pathname}`)
  })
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
  expect(propAssetFailures).toEqual([])
  expect([...propAssetsLoaded].some((path) => path.endsWith('/key.glb'))).toBe(true)
  expect([...propAssetsLoaded].some((path) => path.endsWith('/door-round.glb'))).toBe(true)
  expect([...propAssetsLoaded].some((path) => path.endsWith('/padlock.glb'))).toBe(true)
})
