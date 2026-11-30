/** Cute monsters and detached heads throw lobbed projectiles instead of bullets. */
export function isArcingMonster(monsterId: string) {
  return monsterId.startsWith('cute-') || monsterId === 'yeti-head'
}

/**
 * Gravity used by a monster's projectile. Explicit gravity wins; otherwise
 * cute monsters arc and armed humanoids shoot straight.
 */
export function enemyProjectileGravity(
  monsterId: string,
  projectile: { gravity?: number } | undefined,
  hasWeapon: boolean,
) {
  if (!projectile) {
    return undefined
  }

  return projectile.gravity ?? (hasWeapon || !isArcingMonster(monsterId) ? undefined : 6.5)
}
