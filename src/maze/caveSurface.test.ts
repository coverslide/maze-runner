import { describe, expect, it } from 'vitest'
import { createCaveFootprint, createStarterCaveMap, getCavePrismBounds } from './caveMap'
import { CAVE_FLOOR_HEIGHT, CAVE_WALL_TOP, caveSolidDistance } from './caveGeometry'

const maze = createStarterCaveMap()
const footprint = createCaveFootprint(maze)
const bounds = getCavePrismBounds(maze)

describe('open-top cave solid field', () => {
  it('keeps a continuous thick floor beneath carved corridors', () => {
    expect(caveSolidDistance({ x: 0, y: CAVE_FLOOR_HEIGHT - 0.1, z: 0 }, footprint, bounds)).toBeLessThan(0)
    expect(caveSolidDistance({ x: 0, y: CAVE_FLOOR_HEIGHT + 0.2, z: 0 }, footprint, bounds)).toBeGreaterThan(0)
  })

  it('leaves rock dividers solid while opening the chambers through the top', () => {
    expect(caveSolidDistance({ x: 2.5, y: 2, z: 2.5 }, footprint, bounds)).toBeLessThan(0)
    expect(caveSolidDistance({ x: 0, y: 6, z: 0 }, footprint, bounds)).toBeGreaterThan(0)
  })

  it('keeps the wall height near half the first cave block', () => {
    expect(CAVE_WALL_TOP - CAVE_FLOOR_HEIGHT).toBeCloseTo(2.8)
  })

  it('has solid exterior side and bottom faces for views outside the prism', () => {
    const side = bounds.centerX + bounds.halfWidth
    expect(caveSolidDistance({ x: side - 0.2, y: 1, z: bounds.centerZ }, footprint, bounds)).toBeLessThan(0)
    expect(caveSolidDistance({ x: side + 0.2, y: 1, z: bounds.centerZ }, footprint, bounds)).toBeGreaterThan(0)
    expect(caveSolidDistance({ x: bounds.centerX, y: -3, z: bounds.centerZ }, footprint, bounds)).toBeLessThan(0)
  })
})
