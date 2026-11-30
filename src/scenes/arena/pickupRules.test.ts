import { describe, expect, it } from 'vitest'
import {
  boonNoticeLines,
  goldPickupFade,
  isGatherablePickup,
  isRewardPickup,
  isWeaponPickup,
  pickupRestHeight,
} from './pickupRules'

describe('pickup rules', () => {
  it('requires landed pickups and keeps weapon swaps out of gathering', () => {
    expect(isGatherablePickup('gold', false)).toBe(false)
    expect(isGatherablePickup('gold', true)).toBe(true)
    expect(isGatherablePickup('weapon', true)).toBe(false)
    expect(isWeaponPickup('weapon', true, true)).toBe(true)
    expect(isWeaponPickup('weapon', true, false)).toBe(false)
  })

  it('classifies rewards and computes kind-specific resting heights', () => {
    expect(isRewardPickup('gold', true)).toBe(false)
    expect(isRewardPickup('weapon', true)).toBe(true)
    expect(pickupRestHeight('ring', 2)).toBe(2.25)
    expect(pickupRestHeight('gold', 2)).toBe(2.1)
    expect(pickupRestHeight('ammo', 2)).toBe(2.15)
    expect(pickupRestHeight('potion', 2)).toBe(2.25)
  })

  it('fades gold only during its final fade window', () => {
    expect(goldPickupFade(7, 10, 2)).toBeUndefined()
    expect(goldPickupFade(9, 10, 2)).toBe(0.5)
    expect(goldPickupFade(10, 10, 2)).toBe(0)
  })

  it('formats stacked boon notice lines and limits the display', () => {
    const describe = (id: string) => ({ name: id, description: `${id} effect` })
    expect(boonNoticeLines(['power', 'power', 'guard'], describe, 'fallback')).toEqual([
      'power ×2 — power effect',
      'guard — guard effect',
    ])
    expect(boonNoticeLines([], describe, 'fallback')).toEqual(['fallback'])
    expect(boonNoticeLines(['a', 'b', 'c', 'd', 'e', 'f', 'g'], describe, 'fallback')).toHaveLength(6)
  })
})
