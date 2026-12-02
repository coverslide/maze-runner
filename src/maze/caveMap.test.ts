import { describe, expect, it } from 'vitest'
import { CELL_SIZE } from './movement'
import {
  CAVE_ROOM_RADIUS,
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
    expect(isCavePositionWalkable(footprint, 2.5, 0.75)).toBe(true)
    expect(isCavePositionWalkable(footprint, 2.5, 0.9)).toBe(false)
    expect(isCavePositionWalkable(footprint, 1.9, 1.9)).toBe(false)
    expect(isCavePositionWalkable(footprint, -2, 0)).toBe(false)
  })

  it('uses one conservative footprint for carved geometry and movement clearance', () => {
    const footprint = createCaveFootprint(createStarterCaveMap())
    expect(distanceToCaveFootprint(0, 0, footprint)).toBeCloseTo(-1.55)
    expect(distanceToCaveFootprint(2.5, 0, footprint)).toBeCloseTo(-1.35)
    expect(isCavePositionWalkable(footprint, 1.7, 1.7)).toBe(false)
  })

  it('leaves a thick rock rib between neighboring rooms without a passage', () => {
    const footprint = {
      rows: 1,
      columns: 2,
      rooms: [CAVE_ROOM_RADIUS, CAVE_ROOM_RADIUS],
      eastPassages: [0, 0],
      southPassages: [0, 0],
    }
    const ribCenterDistance = distanceToCaveFootprint(2.5, 0, footprint)
    expect(ribCenterDistance).toBeGreaterThan(0)
    expect(CELL_SIZE - CAVE_ROOM_RADIUS * 2).toBeGreaterThanOrEqual(1.8)
  })
})
