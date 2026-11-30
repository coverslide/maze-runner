import { describe, expect, it } from 'vitest'
import { findFireEscapeTarget, fireAvoidsStep, fireCellSafe, nearestFireThreat } from './fireMath'

const hazard = { x: 0, z: 0, radius: 2 }

describe('fireMath', () => {
  it('finds the nearest hazard within range', () => {
    const far = { x: 20, z: 0, radius: 2 }
    expect(nearestFireThreat([far, hazard], 3.2, 0, 1)).toBe(hazard)
    expect(nearestFireThreat([hazard], 8, 0, 1)).toBeUndefined()
  })

  it('blocks steps deeper into fire but allows steps away from it', () => {
    expect(fireAvoidsStep([hazard], 3, 0, 2.6, 0, 1)).toBe(true)
    expect(fireAvoidsStep([hazard], 3, 0, 3.5, 0, 1)).toBe(false)
    expect(fireAvoidsStep([hazard], 10, 0, 10.1, 0, 1)).toBe(false)
  })

  it('requires a safe cell to clear every hazard', () => {
    const target = { x: 0.5, z: 0.5, halfWidth: 0.3 }
    expect(fireCellSafe([hazard], target, 0, 0, 1)).toBe(false)
    expect(fireCellSafe([hazard], target, 8, 8, 1)).toBe(true)
  })

  it('finds a first step toward the nearest safe cell', () => {
    const target = { x: 0.5, z: 0.5, halfWidth: 0.3 }
    const step = findFireEscapeTarget([hazard], target, 1, () => true)

    expect(step).toBeDefined()
    const startDistance = Math.hypot(target.x - hazard.x, target.z - hazard.z)
    expect(Math.hypot(step!.x - hazard.x, step!.z - hazard.z)).toBeGreaterThan(startDistance)
  })

  it('returns no escape when every neighbouring cell is unwalkable', () => {
    const target = { x: 0.5, z: 0.5, halfWidth: 0.3 }
    expect(findFireEscapeTarget([hazard], target, 1, () => false)).toBeUndefined()
  })
})
