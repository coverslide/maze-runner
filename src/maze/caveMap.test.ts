import { describe, expect, it } from 'vitest'
import {
  CAVE_GRID_SIZE,
  createCaveFootprint,
  createStarterCaveMap,
  distanceToCaveFootprint,
  isCavePositionWalkable,
} from './caveMap'

describe('cave carving footprint', () => {
  it('builds nine chamber blobs joined by all twelve starter connectors', () => {
    const maze = createStarterCaveMap()
    const footprint = createCaveFootprint(maze)
    expect(maze.rows).toBe(3)
    expect(maze.columns).toBe(3)
    expect(maze.cells).toHaveLength(CAVE_GRID_SIZE ** 2)
    expect(footprint.rooms.filter((radius) => radius !== undefined)).toHaveLength(9)
    expect(footprint.eastPassages.filter((radius) => radius > 0)).toHaveLength(6)
    expect(footprint.southPassages.filter((radius) => radius > 0)).toHaveLength(6)
  })

  it('keeps player clearance in carved rooms and passages', () => {
    const footprint = createCaveFootprint(createStarterCaveMap())
    expect(isCavePositionWalkable(footprint, 0, 0)).toBe(true)
    expect(isCavePositionWalkable(footprint, 2.5, 0)).toBe(true)
    expect(isCavePositionWalkable(footprint, 1.9, 1.9)).toBe(false)
    expect(isCavePositionWalkable(footprint, -2, 0)).toBe(false)
  })

  it('uses one conservative footprint for carved geometry and movement clearance', () => {
    const footprint = createCaveFootprint(createStarterCaveMap())
    expect(distanceToCaveFootprint(0, 0, footprint)).toBeCloseTo(-2.15)
    expect(distanceToCaveFootprint(2.5, 0, footprint)).toBeCloseTo(-1.35)
    expect(isCavePositionWalkable(footprint, 1.7, 1.7)).toBe(false)
  })
})
