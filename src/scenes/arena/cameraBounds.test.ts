import { describe, expect, it } from 'vitest'
import { clampCameraToBounds } from './cameraBounds'

describe('clampCameraToBounds', () => {
  it('clamps the camera inside a rectangular arena with a wall margin', () => {
    const bounds = { minX: 0, maxX: 24, minZ: 0, maxZ: 20 }
    expect(clampCameraToBounds(-3, 21, bounds, 1)).toEqual({ x: 1, z: 19 })
    expect(clampCameraToBounds(12, 10, bounds, 1)).toEqual({ x: 12, z: 10 })
  })

  it('clamps camera distance to an outdoor cylinder boundary', () => {
    const result = clampCameraToBounds(14, 4, { x: 4, z: 4, radius: 10 }, 1)
    expect(result).toEqual({ x: 13, z: 4 })
    expect(Math.hypot(result.x - 4, result.z - 4)).toBe(9)
  })

  it('handles narrow rectangular bounds and a zero-radius cylinder', () => {
    expect(clampCameraToBounds(8, 8, { minX: 2, maxX: 3, minZ: 4, maxZ: 5 }, 1)).toEqual({ x: 2.5, z: 4.5 })
    expect(clampCameraToBounds(8, 8, { x: 1, z: 2, radius: 0.5 }, 1)).toEqual({ x: 1, z: 2 })
  })
})
