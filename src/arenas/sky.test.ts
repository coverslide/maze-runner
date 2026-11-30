import { describe, expect, it } from 'vitest'
import { createSkySurface, skyFallDamage, SKY_VOID_Y } from './sky'

const findHole = (surface: ReturnType<typeof createSkySurface>) => {
  for (let x = -18; x <= 18; x += 0.5) {
    for (let z = -18; z <= 18; z += 0.5) {
      if (!surface.hasGroundAt(x, z)) {
        return { x, z }
      }
    }
  }

  return undefined
}

describe('createSkySurface', () => {
  it('creates solid cloud and interior holes from the noise mask', () => {
    const surface = createSkySurface(12345, 0, 0, 20)

    expect(surface.hasGroundAt(0, 0)).toBe(true)
    expect(surface.heightAt(0, 0)).toBeGreaterThan(0)
    expect(surface.heightAt(0, 0) - surface.bottomHeightAt(0, 0)).toBeGreaterThan(1.5)
    expect(findHole(surface)).toBeDefined()
  })

  it('returns void outside the island', () => {
    const surface = createSkySurface(12345, 0, 0, 20)

    expect(surface.hasGroundAt(100, 100)).toBe(false)
    expect(surface.heightAt(100, 100)).toBe(SKY_VOID_Y)
  })

  it('keeps safe zones solid even over a noise hole', () => {
    const surface = createSkySurface(12345, 0, 0, 20)
    const hole = findHole(surface)

    expect(hole).toBeDefined()

    const safe = createSkySurface(12345, 0, 0, 20, [{ ...hole!, radius: 1 }])
    expect(safe.hasGroundAt(hole!.x, hole!.z)).toBe(true)
  })

  it('is deterministic for the same seed', () => {
    const first = createSkySurface(777, 10, -4, 18)
    const second = createSkySurface(777, 10, -4, 18)

    for (let x = -10; x <= 30; x += 1.5) {
      for (let z = -20; z <= 12; z += 1.5) {
        expect(first.hasGroundAt(x, z)).toBe(second.hasGroundAt(x, z))
        expect(first.heightAt(x, z)).toBe(second.heightAt(x, z))
      }
    }
  })
})

describe('skyFallDamage', () => {
  it('takes 20% of max health with a minimum of one', () => {
    expect(skyFallDamage(100)).toBe(20)
    expect(skyFallDamage(30)).toBe(6)
    expect(skyFallDamage(1)).toBe(1)
  })
})
