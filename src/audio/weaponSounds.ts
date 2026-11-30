import type { SoundId } from './AudioManager'
import type { WeaponDefinition } from '../items/weapons'

/** The firing sound for a weapon, if it makes noise when it attacks. */
export function weaponShotSound(weapon: WeaponDefinition): SoundId | undefined {
  if (weapon.kind !== 'ranged') {
    return undefined
  }

  if (weapon.id === 'bow') {
    return 'bowShot'
  }

  if (weapon.id === 'staff') {
    return 'staffCast'
  }

  return 'gunshot'
}
