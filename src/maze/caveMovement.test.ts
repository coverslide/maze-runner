import { describe, expect, it } from 'vitest'
import { createStarterCaveMap, isCavePositionWalkable } from './caveMap'
import { moveCavePlayer } from './caveMovement'

describe('cave movement collision', () => {
  it('stops the player before the solid outer block and wall boundary', () => {
    const cave = createStarterCaveMap()
    const moved = moveCavePlayer(cave, { x: 0, z: 0 }, { x: -8, z: 0 })
    expect(isCavePositionWalkable(moved.position.x, moved.position.z)).toBe(true)
    expect(moved.position.x).toBeGreaterThan(-1.5)
  })

  it('allows travel through a carved connector between chambers', () => {
    const cave = createStarterCaveMap()
    const moved = moveCavePlayer(cave, { x: 0, z: 0 }, { x: 0, z: 5 })
    expect(moved.position.z).toBeCloseTo(5)
    expect(moved.cell).toBe(3)
  })
})
