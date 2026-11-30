import { describe, expect, it } from 'vitest'
import { nearestTarget } from './targets'

describe('nearestTarget', () => {
  it('selects the closest eligible target in range', () => {
    const targets = [
      { x: 1, z: 1 },
      { x: 0.5, z: 0.5 },
      { x: 3, z: 0 },
    ]
    expect(nearestTarget(targets, { x: 0, z: 0 }, 2, (target) => target)).toBe(targets[1])
  })

  it('ignores ineligible targets and targets on the range boundary', () => {
    const targets = [
      { x: 1, z: 0 },
      { x: 1.5, z: 0 },
    ]
    expect(
      nearestTarget(targets, { x: 0, z: 0 }, 1.5, (target) => (target.x === 1 ? undefined : target)),
    ).toBeUndefined()
  })

  it('returns undefined when there are no candidates', () => {
    expect(nearestTarget([], { x: 0, z: 0 }, 2, () => undefined)).toBeUndefined()
  })
})
