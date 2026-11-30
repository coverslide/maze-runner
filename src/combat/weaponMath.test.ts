import { describe, expect, it } from 'vitest'
import { getWeapon } from '../items/weapons'
import {
  enemyAttackCooldown,
  enemyAttackWindup,
  enemyProjectileFromWeapon,
  playerAttackDuration,
  rangedTriggerDelay,
} from './weaponMath'

describe('weapon timing', () => {
  it('scales player attacks with weapon speed and strong attacks', () => {
    const sword = getWeapon('sword')
    expect(playerAttackDuration(sword)).toBeCloseTo(0.5 / 1.05)
    expect(playerAttackDuration(sword, 0.5)).toBeCloseTo(0.5 / (1.05 * 1.5))
    expect(playerAttackDuration(sword, 0, true)).toBeCloseTo((0.5 / 1.05) * 1.6)
  })

  it('keeps the player ranged trigger delay within a few frames', () => {
    expect(rangedTriggerDelay(getWeapon('shotgun'))).toBeCloseTo(4.4 / 60)
    expect(rangedTriggerDelay(getWeapon('revolver'))).toBeCloseTo(3.4 / 60)
    expect(rangedTriggerDelay(getWeapon('smg'))).toBeCloseTo(2.52 / 60)
  })

  it('gives ranged enemies a longer, weapon-aware cooldown', () => {
    const steady = () => 0.5
    const shotgun = enemyAttackCooldown(getWeapon('shotgun'), 'ranged', steady)
    const smg = enemyAttackCooldown(getWeapon('smg'), 'ranged', steady)
    const axe = enemyAttackCooldown(getWeapon('axe'), 'chaser', steady)

    expect(shotgun).toBeCloseTo(3.4)
    expect(smg).toBeCloseTo(2)
    expect(axe).toBeCloseTo((0.5 / 0.78) * 1.8)
    expect(shotgun).toBeGreaterThan(axe)
    expect(smg).toBeGreaterThan(axe)
  })

  it('jitters enemy cooldowns so ranged groups desynchronize', () => {
    const axe = getWeapon('axe')
    expect(enemyAttackCooldown(axe, 'chaser', () => 0)).toBeLessThan(enemyAttackCooldown(axe, 'chaser', () => 1))
  })

  it('telegraphs ranged attacks slightly longer than the player trigger', () => {
    expect(enemyAttackWindup(getWeapon('shotgun'), 'ranged')).toBeGreaterThan(rangedTriggerDelay(getWeapon('shotgun')))
    expect(enemyAttackWindup(getWeapon('axe'), 'chaser')).toBeGreaterThanOrEqual(0.24)
  })
})

describe('enemy weapon projectiles', () => {
  it('copies the shotgun pellet spread and lifetime', () => {
    const pattern = enemyProjectileFromWeapon(getWeapon('shotgun'))

    expect(pattern).toMatchObject({
      speed: 26,
      count: 7,
      spread: 0.24,
      verticalSpread: 0.35,
      lifetime: 0.9,
      damageMultiplier: 1,
    })
    expect(pattern?.radius).toBeCloseTo(0.12 * 0.8)
  })

  it('returns no projectile for melee weapons', () => {
    expect(enemyProjectileFromWeapon(getWeapon('sword'))).toBeUndefined()
  })
})
