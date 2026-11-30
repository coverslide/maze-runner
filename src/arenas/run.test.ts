import { describe, expect, it } from 'vitest'
import { ARENAS, SKY_ARENAS } from './configs'
import { createRunArena, setStartingLevelType } from './run'

describe('run arena level types', () => {
  it('starts on a sky layout when the menu selects sky', () => {
    setStartingLevelType('sky')
    const arena = createRunArena(1234, 0)

    expect(arena.outdoor).toBe(true)
    expect(arena.theme).toBe('sky')
    expect(SKY_ARENAS.some((template) => arena.name === template.name)).toBe(true)
    expect(arena.id).toContain('1')
    const template = SKY_ARENAS.find((candidate) => candidate.name === arena.name)
    expect(arena.width).toBeGreaterThanOrEqual((template?.width ?? 0) + 4)
    expect(arena.width).toBeLessThanOrEqual((template?.width ?? 0) + 10)
  })

  it('gives verdant and infernal arenas larger outdoor fighting floors', () => {
    setStartingLevelType('verdant')
    const arena = createRunArena(1234, 0)
    const template = ARENAS.find((candidate) => arena.name === candidate.name)

    expect(arena.outdoor).toBe(true)
    expect(arena.width).toBeGreaterThanOrEqual((template?.width ?? 0) + 12)
    expect(arena.depth).toBeGreaterThanOrEqual((template?.depth ?? 0) + 16)
  })

  it('uses an indoor layout when the menu selects dungeon', () => {
    setStartingLevelType('dungeon')
    const arena = createRunArena(1234, 0)

    expect(arena.outdoor).toBe(false)
    expect(arena.theme).toBeUndefined()
  })

  it('builds an indoor city arena with tall brick skyscrapers', () => {
    setStartingLevelType('city')
    const arena = createRunArena(1234, 0)

    expect(arena.outdoor).toBe(false)
    expect(arena.theme).toBe('city')
    expect(arena.structures?.length).toBeGreaterThan(0)
    expect(Math.max(...(arena.structures ?? []).map((structure) => structure.height))).toBeGreaterThanOrEqual(13)
    expect(arena.structures?.every((structure) => structure.type === 'brick')).toBe(true)
  })

  it('keeps merchant stops on safe outdoor ground', () => {
    setStartingLevelType('sky')
    const merchant = createRunArena(1234, 2)

    expect(merchant.kind).toBe('merchant')
    expect(merchant.outdoor).toBe(true)
    expect(merchant.theme).toBe('verdant')
  })
})
