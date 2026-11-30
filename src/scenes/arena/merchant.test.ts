import { describe, expect, it } from 'vitest'
import { chooseOutdoorMerchantSpot, fitMerchantCylinder, merchantMarketLayout } from './merchant'

describe('merchant arena layout', () => {
  it('places the market relative to the chosen spot', () => {
    expect(merchantMarketLayout({ x: 10, z: 12 }, 2)).toEqual({
      table: { x: 16, z: 12 },
      ware: { x: 16.5, z: 12.5 },
      rowCenter: { x: 15, z: 12.5 },
      npc: { x: 15, z: 10.5 },
    })
  })

  it('keeps a chosen stall row inside small and large arena bounds', () => {
    for (const arena of [
      { width: 20, depth: 20 },
      { width: 60, depth: 45, spawn: { x: 30, z: 40 }, exit: { x: 30, z: 2 } },
    ]) {
      const spot = chooseOutdoorMerchantSpot(arena)
      expect(spot.x).toBeGreaterThanOrEqual(4)
      expect(spot.z).toBeGreaterThanOrEqual(4)
      expect(spot.x).toBeLessThanOrEqual(Math.max(4, arena.width - 12))
      expect(spot.z).toBeLessThanOrEqual(Math.max(4, arena.depth - 5))
    }
  })

  it('fits a broad flat cylinder around all supplied objects', () => {
    expect(fitMerchantCylinder([{ x: 0, z: 0, radius: 1 }], { x: 10, z: 10, radius: 8 })).toEqual({
      x: 0,
      z: 0,
      radius: 7,
    })
  })

  it('leaves a wide flat margin beyond the merchant setup', () => {
    const bounds = fitMerchantCylinder(
      [
        { x: 8, z: 6, radius: 2 },
        { x: 24, z: 6, radius: 2 },
      ],
      {
        x: 0,
        z: 0,
        radius: 8,
      },
    )
    expect(bounds.radius).toBeGreaterThan(10)
  })
})
