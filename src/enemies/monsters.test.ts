import { describe, expect, it } from 'vitest'
import { WEAPONS } from '../items/weapons'
import { PLAYER_CLASSES } from '../players/characters'
import { enemyProjectileFromWeapon } from '../combat/weaponMath'
import { getMonster, getMonsterIds } from './monsters'

describe('humanoid weapon loadout', () => {
  it('gives every humanoid a valid player weapon', () => {
    const humanoids = getMonsterIds().filter((id) => id.startsWith('humanoid-'))

    expect(humanoids).toHaveLength(8)

    for (const id of humanoids) {
      const monster = getMonster(id)
      expect(monster.weaponId, id).toBeDefined()
      expect(WEAPONS[monster.weaponId as string], id).toBeDefined()
      expect(monster.modelPaths, id).toHaveLength(2)
      expect(monster.modelPaths, id).toContain(monster.modelPath)
    }
  })

  it('covers every player class and both sexes', () => {
    const humanoids = getMonsterIds()
      .filter((id) => id.startsWith('humanoid-'))
      .map((id) => getMonster(id))
    const classes = new Set(humanoids.map((monster) => monster.playerClass))
    const models = new Set(humanoids.flatMap((monster) => monster.modelPaths ?? []))

    for (const playerClass of PLAYER_CLASSES) {
      expect(classes, playerClass.id).toContain(playerClass.id)
    }

    void models

    for (const monster of humanoids) {
      const paths = monster.modelPaths ?? []
      expect(
        paths.some((path) => path.includes('/men/')),
        monster.id,
      ).toBe(true)
      expect(
        paths.some((path) => path.includes('/women/')),
        monster.id,
      ).toBe(true)
    }
  })

  it('lets the stationary tree attack anywhere in line of sight', () => {
    const tree = getMonster('cute-tree')

    expect(tree.stationary).toBe(true)
    expect(tree.attackRange).toBe(Number.POSITIVE_INFINITY)
    expect(tree.projectile?.lifetime).toBeGreaterThan(5)
  })

  it('derives ranged humanoid projectiles from their weapon', () => {
    const astronaut = getMonster('humanoid-astronaut')
    const pattern = enemyProjectileFromWeapon(WEAPONS[astronaut.weaponId as string])

    expect(pattern?.count).toBe(7)
    expect(pattern?.spread).toBe(0.24)
  })

  it('uses the player SMG three-round burst timing for the soldier', () => {
    const soldier = getMonster('humanoid-soldier')
    const smg = WEAPONS[soldier.weaponId as string]

    expect(soldier.weaponId).toBe('smg')
    expect(smg.burst).toEqual({ count: 3, interval: 0.075, spread: 0.05 })
  })
})
