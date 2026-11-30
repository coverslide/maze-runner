import { describe, expect, it } from 'vitest'
import { ballisticFlightTime, solveBallisticVelocity } from './ballistics'

const close = (actual: number, expected: number, precision = 6) => expect(actual).toBeCloseTo(expected, precision)

describe('ballisticFlightTime', () => {
  it('uses horizontal distance over speed for direct shots', () => {
    expect(ballisticFlightTime(10, 10, 0)).toBe(1)
    expect(ballisticFlightTime(30, 10, 0)).toBe(3)
  })

  it('clamps arcing flight time to a practical window', () => {
    expect(ballisticFlightTime(1, 10, 6.5)).toBe(0.32)
    expect(ballisticFlightTime(30, 10, 6.5)).toBe(1.5)
    expect(ballisticFlightTime(10, 10, 6.5)).toBe(1)
  })
})

describe('solveBallisticVelocity', () => {
  it('is a straight horizontal shot with no gravity', () => {
    const velocity = solveBallisticVelocity({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, 10, 0)
    close(velocity.x, 10)
    close(velocity.y, 0)
    close(velocity.z, 0)
  })

  it('hits an elevated target directly', () => {
    const origin = { x: 0, y: 0, z: 0 }
    const target = { x: 3, y: 4, z: 0 }
    const velocity = solveBallisticVelocity(origin, target, 5, 0)
    const flight = ballisticFlightTime(3, 5, 0)

    close(origin.x + velocity.x * flight, target.x)
    close(origin.y + velocity.y * flight, target.y)
    close(origin.z + velocity.z * flight, target.z)
  })

  it('lands an arcing shot on a flat target', () => {
    const gravity = 9.8
    const origin = { x: 0, y: 0, z: 0 }
    const target = { x: 10, y: 0, z: 0 }
    const velocity = solveBallisticVelocity(origin, target, 10, gravity)
    const flight = ballisticFlightTime(10, 10, gravity)

    expect(flight).toBe(1)
    close(velocity.y, 4.9)
    close(origin.y + velocity.y * flight - 0.5 * gravity * flight * flight, target.y)
  })

  it('clamps a long arcing shot but still passes through the target', () => {
    const gravity = 6.5
    const origin = { x: 0, y: 1, z: 0 }
    const target = { x: 30, y: 1, z: 0 }
    const velocity = solveBallisticVelocity(origin, target, 10, gravity)
    const flight = ballisticFlightTime(30, 10, gravity)

    expect(flight).toBe(1.5)
    close(origin.x + velocity.x * flight, target.x)
    close(origin.y + velocity.y * flight - 0.5 * gravity * flight * flight, target.y)
  })

  it('handles a target directly above', () => {
    const velocity = solveBallisticVelocity({ x: 0, y: 0, z: 0 }, { x: 0, y: 3, z: 0 }, 4, 9.8)
    expect(velocity).toEqual({ x: 0, y: 4, z: 0 })
  })
})
