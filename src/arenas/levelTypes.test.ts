import { describe, expect, it } from 'vitest'
import { LEVEL_TYPES, levelTypeForStreak, streakForArena } from './levelTypes'

describe('levelTypeForStreak', () => {
  it('draws every type once before refilling the bag', () => {
    const firstBag = Array.from({ length: LEVEL_TYPES.length }, (_value, streak) => levelTypeForStreak(1234, streak))
    expect(new Set(firstBag).size).toBe(LEVEL_TYPES.length)
    expect(firstBag.every((type) => LEVEL_TYPES.includes(type))).toBe(true)
  })

  it('never repeats a type across a merchant boundary', () => {
    let previous = levelTypeForStreak(777, 0)

    for (let streak = 1; streak < 30; streak += 1) {
      const next = levelTypeForStreak(777, streak)
      expect(next).not.toBe(previous)
      previous = next
    }
  })

  it('is deterministic for a seed', () => {
    for (let streak = 0; streak < 12; streak += 1) {
      expect(levelTypeForStreak(99, streak)).toBe(levelTypeForStreak(99, streak))
    }
  })
})

describe('streakForArena', () => {
  it('counts merchant stops before the arena', () => {
    const merchants = new Set([2, 6, 10])
    expect(streakForArena(0, (index) => merchants.has(index))).toBe(0)
    expect(streakForArena(2, (index) => merchants.has(index))).toBe(0)
    expect(streakForArena(3, (index) => merchants.has(index))).toBe(1)
    expect(streakForArena(7, (index) => merchants.has(index))).toBe(2)
  })
})

describe('starting level override', () => {
  it('forces the first streak and still avoids a repeat after the merchant', () => {
    expect(levelTypeForStreak(42, 0, 'sky')).toBe('sky')
    expect(levelTypeForStreak(42, 0, 'city')).toBe('city')

    for (let streak = 1; streak < 8; streak += 1) {
      expect(levelTypeForStreak(42, streak, 'sky')).not.toBe(levelTypeForStreak(42, streak - 1, 'sky'))
    }
  })
})
