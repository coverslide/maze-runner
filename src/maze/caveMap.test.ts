import { describe, expect, it } from 'vitest'
import { CAVE_GRID_SIZE, createStarterCaveMap, distanceToCaveFootprint, isCavePositionWalkable } from './caveMap'

describe('fixed cave starter map', () => {
  it('creates nine chambers joined by all twelve grid connectors', () => {
    const cave = createStarterCaveMap()
    expect(cave.rows).toBe(3)
    expect(cave.columns).toBe(3)
    expect(cave.cells).toHaveLength(CAVE_GRID_SIZE ** 2)
    expect(cave.cells.filter((cell) => !cell.walls.east)).toHaveLength(6)
    expect(cave.cells.filter((cell) => !cell.walls.south)).toHaveLength(6)
    expect(cave.keys).toEqual([])
    expect(cave.gates).toEqual([])
  })

  it('keeps the player in carved rooms and sphere-cut connectors', () => {
    expect(isCavePositionWalkable(0, 0)).toBe(true)
    expect(isCavePositionWalkable(2.5, 0)).toBe(true)
    expect(isCavePositionWalkable(1.9, 1.9)).toBe(false)
    expect(isCavePositionWalkable(-2, 0)).toBe(false)
  })

  it('uses one conservative footprint for carved geometry and movement clearance', () => {
    expect(distanceToCaveFootprint(0, 0)).toBeCloseTo(-2.15)
    expect(distanceToCaveFootprint(2.5, 0)).toBeCloseTo(-1.35)
    expect(isCavePositionWalkable(1.7, 1.7)).toBe(false)
  })
})
