import { describe, expect, it } from 'vitest'
import { createPerlin2D } from './noise'

const seededRandom = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 0x100000000
}

describe('seeded Perlin field', () => {
  it('is deterministic and changes smoothly across nearby samples', () => {
    const first = createPerlin2D(seededRandom(42))
    const second = createPerlin2D(seededRandom(42))
    expect(first(2.25, 7.5)).toBe(second(2.25, 7.5))
    expect(Math.abs(first(2.25, 7.5) - first(2.26, 7.5))).toBeLessThan(0.1)
  })
})
