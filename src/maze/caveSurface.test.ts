import { describe, expect, it } from 'vitest'
import { CAVE_FLOOR_HEIGHT, CAVE_WALL_TOP, caveSolidDistance } from './caveGeometry'

describe('open-top cave solid field', () => {
  it('keeps a continuous thick floor beneath carved corridors', () => {
    expect(caveSolidDistance({ x: 0, y: CAVE_FLOOR_HEIGHT - 0.1, z: 0 })).toBeLessThan(0)
    expect(caveSolidDistance({ x: 0, y: CAVE_FLOOR_HEIGHT + 0.2, z: 0 })).toBeGreaterThan(0)
  })

  it('leaves rock dividers solid while opening the chambers through the top', () => {
    expect(caveSolidDistance({ x: 2.5, y: 2, z: 2.5 })).toBeLessThan(0)
    expect(caveSolidDistance({ x: 0, y: 6, z: 0 })).toBeGreaterThan(0)
  })

  it('keeps the wall height near half the first cave block', () => {
    expect(CAVE_WALL_TOP - CAVE_FLOOR_HEIGHT).toBeCloseTo(2.8)
  })
})
