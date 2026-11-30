import { describe, expect, it } from 'vitest'
import { enemyProjectileGravity, isArcingMonster } from './projectiles'

describe('enemy projectile arcs', () => {
  it('makes cute monsters and yeti heads arc', () => {
    expect(isArcingMonster('cute-tree')).toBe(true)
    expect(isArcingMonster('cute-wizard')).toBe(true)
    expect(isArcingMonster('yeti-head')).toBe(true)
    expect(isArcingMonster('flying-dragon')).toBe(false)
    expect(isArcingMonster('humanoid-archer')).toBe(false)
  })

  it('uses gravity for natural arcing projectiles', () => {
    expect(enemyProjectileGravity('cute-tree', {}, false)).toBe(6.5)
    expect(enemyProjectileGravity('cute-tree', { gravity: 0 }, false)).toBe(0)
  })

  it('keeps weapon projectiles straight', () => {
    expect(enemyProjectileGravity('humanoid-archer', {}, true)).toBeUndefined()
  })
})
