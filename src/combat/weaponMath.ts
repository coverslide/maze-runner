import type { MonsterBehavior, MonsterProjectile } from '../enemies/monsters'
import type { WeaponDefinition } from '../items/weapons'

// Balance reference: BALANCE.md — attack timing and ranged enemy pacing.
/** Base duration of a normal attack before weapon speed modifiers. */
export const PLAYER_ATTACK_DURATION = 0.5
/** Strong attacks are slower as well as harder-hitting. */
export const STRONG_ATTACK_DURATION_MULTIPLIER = 1.6

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/** Player swing/shot duration, including attack-speed boons and strong attacks. */
export function playerAttackDuration(weapon: WeaponDefinition, attackSpeedBonus = 0, strong = false) {
  return (
    (PLAYER_ATTACK_DURATION / (weapon.attackSpeedMultiplier * (1 + attackSpeedBonus))) *
    (strong ? STRONG_ATTACK_DURATION_MULTIPLIER : 1)
  )
}

/**
 * Projectile shots get a short trigger delay. Fast, high-capacity weapons
 * fire almost immediately; slow, small-magazine weapons take longer.
 */
export function rangedTriggerDelay(weapon: WeaponDefinition) {
  const ammo = weapon.maxAmmo ?? 10
  const frames = clamp(2 + (1.3 - weapon.attackSpeedMultiplier) * 4 + Math.max(0, ammo - 10) * 0.08, 2, 8)

  return frames / 60
}

/**
 * Enemies fire on a slower cadence than the player, but still respect the
 * weapon's attack speed. The jitter keeps a group of ranged attackers from
 * shooting in lockstep.
 */
export function enemyAttackCooldown(
  weapon: WeaponDefinition | undefined,
  behavior: MonsterBehavior,
  random: () => number = Math.random,
) {
  const attackSpeed = weapon?.attackSpeedMultiplier ?? 1

  if (behavior === 'ranged') {
    const base = clamp(2.6 / attackSpeed, 2, 3.4)
    return base * (0.9 + random() * 0.2)
  }

  const base = Math.max(0.9, (PLAYER_ATTACK_DURATION / attackSpeed) * 1.8)
  return base * (0.92 + random() * 0.16)
}

/** Telegraph time between starting an attack animation and the hit/shot. */
export function enemyAttackWindup(weapon: WeaponDefinition | undefined, behavior: MonsterBehavior) {
  if (behavior === 'ranged') {
    return weapon ? clamp(rangedTriggerDelay(weapon) + 0.18, 0.24, 0.38) : 0.3
  }

  const attackSpeed = weapon?.attackSpeedMultiplier ?? 1
  return clamp(0.3 - (attackSpeed - 1) * 0.04, 0.24, 0.34)
}

/**
 * Converts a player weapon into the projectile pattern an enemy of the same
 * class should fire. The weapon's damage multiplier is applied to the enemy's
 * base damage when it spawns, so the projectile multiplier stays at 1 here.
 */
export function enemyProjectileFromWeapon(weapon: WeaponDefinition): MonsterProjectile | undefined {
  const projectile = weapon.projectile

  if (!projectile) {
    return undefined
  }

  return {
    speed: projectile.speed,
    color: projectile.color,
    radius: projectile.radius * 0.8,
    damageMultiplier: 1,
    trail: projectile.trail,
    modelPath: projectile.modelPath,
    count: projectile.projectiles ?? 1,
    spread: projectile.spread ?? 0,
    lifetime: projectile.lifetime,
    verticalSpread: projectile.verticalSpread ?? 0,
  }
}
