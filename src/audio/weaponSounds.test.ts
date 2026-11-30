import { describe, expect, it } from 'vitest'
import { getWeapon } from '../items/weapons'
import { weaponShotSound } from './weaponSounds'

describe('weaponShotSound', () => {
  it('uses gunshots for firearms', () => {
    expect(weaponShotSound(getWeapon('gun'))).toBe('gunshot')
    expect(weaponShotSound(getWeapon('shotgun'))).toBe('gunshot')
    expect(weaponShotSound(getWeapon('smg'))).toBe('gunshot')
  })

  it('uses dedicated bow and staff sounds', () => {
    expect(weaponShotSound(getWeapon('bow'))).toBe('bowShot')
    expect(weaponShotSound(getWeapon('staff'))).toBe('staffCast')
  })

  it('does not fire a sound for melee weapons', () => {
    expect(weaponShotSound(getWeapon('sword'))).toBeUndefined()
    expect(weaponShotSound(getWeapon('axe'))).toBeUndefined()
  })
})
