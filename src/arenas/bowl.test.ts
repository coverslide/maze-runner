import { describe, expect, it } from 'vitest'
import { outdoorBowlHeight, outdoorTunnelBlend } from './bowl'

describe('outdoor bowl profile', () => {
  it('keeps the playable floor flat and raises the wall beyond the boundary', () => {
    expect(outdoorBowlHeight(0, 20, 0, 10, 10, 6)).toBe(0)
    expect(outdoorBowlHeight(19.9, 20, 19.9, 10, 10, 6)).toBe(0)
    expect(outdoorBowlHeight(24, 20, 24, 10, 10, 6)).toBeGreaterThan(0)
    expect(outdoorBowlHeight(28, 20, 28, 10, 10, 6)).toBe(9)
  })

  it('cuts a low corridor through the rim toward the exit', () => {
    expect(outdoorBowlHeight(24, 20, 24, 0, 10, 6)).toBe(0)
    expect(outdoorBowlHeight(24, 20, 24, 2.9, 10, 6)).toBe(0)
    expect(outdoorBowlHeight(24, 20, 24, 8, 10, 6)).toBeGreaterThan(0)
  })

  it('keeps the full doorway width level and blends outside its shoulders', () => {
    expect(outdoorTunnelBlend(18, 2.9, 20, 10, 6)).toBe(1)
    expect(outdoorTunnelBlend(18, 4, 20, 10, 6)).toBeGreaterThan(0)
    expect(outdoorTunnelBlend(18, 5.1, 20, 10, 6)).toBe(0)
  })
})
