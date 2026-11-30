import { describe, expect, it } from 'vitest'
import { NavigationGrid } from './navigation'

describe('NavigationGrid', () => {
  it('builds a field and moves toward the player', () => {
    const nav = new NavigationGrid()
    nav.update(1, 2.5, 2.5, 1, (x, z) => x >= 0 && x < 10 && z >= 0 && z < 10)

    const target = nav.target(5.5, 2.5, 2.5, 2.5, 1, () => false)
    expect(target).toEqual({ x: 4.5, z: 2.5 })
  })

  it('routes around unwalkable cells', () => {
    const nav = new NavigationGrid()
    const wall = (x: number, z: number) => !(x === 3 && z >= 0 && z <= 2)

    nav.update(1, 0.5, 0.5, 1, (x, z) => x >= 0 && x < 10 && z >= 0 && z < 10 && wall(x, z))

    const target = nav.target(4.5, 0.5, 0.5, 0.5, 1, () => false)
    const cellX = Math.floor(target.x)
    const cellZ = Math.floor(target.z)

    expect(wall(cellX, cellZ)).toBe(true)
    expect(Math.abs(cellX - 4) + Math.abs(cellZ - 0)).toBe(1)
    expect(cellX).not.toBe(3)
  })

  it('falls back to the player position outside the field', () => {
    const nav = new NavigationGrid()
    nav.update(1, 0.5, 0.5, 1, (x, z) => x >= 0 && x < 10 && z >= 0 && z < 10)

    expect(nav.target(50, 50, 2, 3, 1, () => false)).toEqual({ x: 2, z: 3 })
  })

  it('clears its cached field', () => {
    const nav = new NavigationGrid()
    nav.update(1, 0.5, 0.5, 1, (x, z) => x >= 0 && x < 10 && z >= 0 && z < 10)
    nav.clear()

    expect(nav.target(0.5, 0.5, 9, 9, 1, () => false)).toEqual({ x: 9, z: 9 })
  })
})
