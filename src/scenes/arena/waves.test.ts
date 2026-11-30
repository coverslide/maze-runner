import { describe, expect, it } from 'vitest'
import type { EnemySpawn } from '../../arenas/types'
import { arrivalDistanceForArena, createWavePlan } from './waves'

const roster = (count: number): EnemySpawn[] =>
  Array.from({ length: count }, (_, index) => ({ monster: 'draugr', x: index, z: 0 }))

describe('createWavePlan', () => {
  it('is deterministic for a run seed and arena index', () => {
    expect(createWavePlan(roster(9), 'seed', 4)).toEqual(createWavePlan(roster(9), 'seed', 4))
  })

  it('preserves every eligible spawn exactly once', () => {
    const plan = createWavePlan(roster(11), 'seed', 9)
    const planned = [plan.first, ...plan.remaining].flat()
    expect(planned).toHaveLength(11)
    expect(planned.map(({ x }) => x).sort((a, b) => a - b)).toEqual(roster(11).map(({ x }) => x))
  })

  it('uses one wave for the first arena', () => {
    const plan = createWavePlan(roster(5), 'seed', 0)
    expect(plan.first).toHaveLength(5)
    expect(plan.remaining).toEqual([])
  })

  it('filters spawns outside the outdoor combat cylinder', () => {
    const plan = createWavePlan(roster(5), 'seed', 0, { x: 2.5, z: 0.5, radius: 4 })
    expect([plan.first, ...plan.remaining].flat().map(({ x }) => x)).toEqual([0, 1, 2, 3, 4])
    expect(createWavePlan(roster(5), 'seed', 0, { x: 100, z: 100, radius: 2 })).toEqual({ first: [], remaining: [] })
  })
})

describe('arrivalDistanceForArena', () => {
  it('scales with arena dimensions within the configured bounds', () => {
    expect(arrivalDistanceForArena(20, 30)).toBe(8)
    expect(arrivalDistanceForArena(8, 10)).toBe(6)
    expect(arrivalDistanceForArena(100, 120)).toBe(16)
  })
})
