import { describe, expect, it } from 'vitest'
import { WEAPONS } from './weapons'

describe('weapon attachment transforms', () => {
  it('holds the sword perpendicular to the forearm', () => {
    expect(WEAPONS.sword.rotation).toEqual([Math.PI / 2, 0, 0])
  })
})
