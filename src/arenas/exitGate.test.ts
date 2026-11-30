import { describe, expect, it } from 'vitest'
import { isExitLocked } from './exitGate'

describe('arena exit lock', () => {
  it('is stable for a run seed and arena index', () => {
    expect(isExitLocked(1234, 4)).toBe(isExitLocked(1234, 4))
  })

  it('varies between arenas and run seeds', () => {
    const outcomes = Array.from({ length: 32 }, (_, seed) => isExitLocked(seed, seed % 8))
    expect(outcomes).toContain(true)
    expect(outcomes).toContain(false)
  })
})
