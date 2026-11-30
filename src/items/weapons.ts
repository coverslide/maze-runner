// Balance reference: BALANCE.md — weapon stat bands, ammo and strong-attack tuning.
export type WeaponKind = 'melee' | 'ranged'
export type WeaponAnimation = 'slash' | 'shoot'

export interface ProjectileDefinition {
  /** World units per second. */
  speed: number
  color: string
  radius: number
  lifetime: number
  /** Number of projectiles fired per shot. */
  projectiles?: number
  /** Horizontal fan angle in radians. */
  spread?: number
  /** Small random vertical velocity variance. */
  verticalSpread?: number
  /** Optional visual trail for player projectiles. */
  trail?: 'magic' | 'spit'
  /** Optional model used instead of the default projectile sphere. */
  modelPath?: string
}

/**
 * Firearm attachment notes:
 * - Every firearm GLB uses local +X as the barrel and local +Y as the top.
 * - The right wrist bone's local +Y runs toward the fingers, so the shared
 *   offset nudges the grip out of the forearm and into the palm.
 * - The shared rotation rolls the barrel downward for the idle pose. Do not
 *   change one firearm in isolation; keep all guns on these two constants so
 *   the whole weapon family stays visually consistent.
 */
const GUN_ROTATION: [number, number, number] = [0, 0, Math.PI / 2]
const GUN_OFFSET: [number, number, number] = [0, 0.08, 0]

/**
 * Bows and staves are not firearms. Their meshes run along local +Y, but the
 * hand rolls during the gun idle/attack clips. Keep their long axis aligned to
 * world space instead of inheriting that roll: the bow lies horizontal with its
 * string above the grip, and the staff angles 45 degrees up from the aim direction.
 */
const BOW_HOLD_ANGLE = 0
const BOW_OFFSET: [number, number, number] = [0, 0.08, 0]
const STAFF_HOLD_ANGLE = Math.PI / 4

export interface WeaponDefinition {
  id: string
  name: string
  modelPath: string
  kind: WeaponKind
  /** Longest dimension of the held model, in world units. */
  handLength: number
  /** Multiplies the player's base damage. */
  damageMultiplier: number
  /** Multiplies attack speed (higher is faster). */
  attackSpeedMultiplier: number
  /** Melee reach, or hitscan range for ranged weapons. */
  reach: number
  /** Half-angle of the melee swing, in radians. */
  arcAngle?: number
  animation: WeaponAnimation
  /** Multiplier for hit stagger duration. */
  staggerPower: number
  /** Multiplier for knockback distance. */
  knockbackPower: number
  /** Stamina spent per attack. */
  staminaCost: number
  /** Magazine size for projectile weapons. Omit for melee weapons. */
  maxAmmo?: number
  /**
   * Passive ammo reserve for projectile weapons. When ammo falls below `min`,
   * it refills one round every `secondsPerRound` until it reaches `min`.
   */
  ammoRegen?: { min: number; secondsPerRound: number }
  /** Accent color for the attack-area indicator. */
  color?: string
  /** Ranged weapons fire this projectile instead of doing a hitscan hit. */
  projectile?: ProjectileDefinition
  /** Fire several projectiles from one trigger pull, consuming one ammo. */
  burst?: { count: number; interval: number; spread?: number }
  /** Local rotation applied after attaching to the hand, in radians. */
  rotation?: [number, number, number]
  /** Local position offset after attaching to the hand. */
  offset?: [number, number, number]
  /**
   * Keep the model's long axis at this angle above horizontal, independent of
   * the hand's roll. Used for bows and staves, whose long axis is not the
   * forward-pointing barrel of a firearm.
   */
  holdAngle?: number
  /** Additional roll around the held model's long axis, in radians. */
  holdRoll?: number
}

/** Starting loadout used before the player finds a weapon. */
export const UNARMED_WEAPON: WeaponDefinition = {
  id: 'unarmed',
  name: 'Unarmed',
  modelPath: '',
  kind: 'melee',
  handLength: 0,
  damageMultiplier: 0.8,
  attackSpeedMultiplier: 1.1,
  reach: 1.15,
  arcAngle: 0.75,
  animation: 'slash',
  staggerPower: 0.35,
  knockbackPower: 0.3,
  staminaCost: 7,
}

/**
 * Weapon models come from the native GLB item packs and use the same
 * loader/cache as the rest of the game. Only reference the weapons that are
 * actually used; the rest of the pack can stay as source art.
 */
export const WEAPONS: Record<string, WeaponDefinition> = {
  sword: {
    id: 'sword',
    name: 'Sword',
    modelPath: './assets/items/Sword.glb',
    kind: 'melee',
    handLength: 1.3,
    // Sword.glb's long axis runs along local Z; rotate it across the forearm.
    rotation: [Math.PI / 2, 0, 0],
    damageMultiplier: 1.05,
    attackSpeedMultiplier: 1.05,
    reach: 1.6,
    arcAngle: 1.15,
    animation: 'slash',
    staggerPower: 1,
    knockbackPower: 1,
    staminaCost: 11,
    color: '#ffd166',
  },
  axe: {
    id: 'axe',
    name: 'Double Axe',
    modelPath: './assets/items/Axe_Double.glb',
    kind: 'melee',
    handLength: 1.6,
    damageMultiplier: 1.55,
    attackSpeedMultiplier: 0.78,
    reach: 1.8,
    arcAngle: 1.35,
    animation: 'slash',
    staggerPower: 1.6,
    knockbackPower: 1.55,
    staminaCost: 18,
    color: '#ff9f43',
  },
  dagger: {
    id: 'dagger',
    name: 'Dagger',
    modelPath: './assets/items/Dagger.glb',
    kind: 'melee',
    handLength: 0.8,
    damageMultiplier: 0.75,
    attackSpeedMultiplier: 1.55,
    reach: 1.35,
    arcAngle: 0.85,
    animation: 'slash',
    staggerPower: 0.35,
    knockbackPower: 0.3,
    staminaCost: 8,
    color: '#ffe066',
  },
  scythe: {
    id: 'scythe',
    name: 'Scythe',
    modelPath: './assets/items/Scythe.glb',
    kind: 'melee',
    handLength: 2,
    damageMultiplier: 1.35,
    attackSpeedMultiplier: 0.85,
    reach: 2,
    arcAngle: 1.5,
    animation: 'slash',
    staggerPower: 1.2,
    knockbackPower: 1.2,
    staminaCost: 14,
    color: '#c58cff',
  },
  staff: {
    id: 'staff',
    name: 'Staff',
    modelPath: './assets/items/staff.glb',
    kind: 'ranged',
    handLength: 1.9,
    damageMultiplier: 1.15,
    attackSpeedMultiplier: 0.9,
    reach: 18,
    animation: 'shoot',
    offset: GUN_OFFSET,
    holdAngle: STAFF_HOLD_ANGLE,
    staggerPower: 0.7,
    knockbackPower: 0.6,
    staminaCost: 10,
    maxAmmo: 8,
    ammoRegen: { min: 3, secondsPerRound: 1.2 },
    projectile: {
      speed: 16,
      color: '#5aa9ff',
      radius: 0.42,
      lifetime: 2.2,
      trail: 'magic',
    },
  },
  gun: {
    id: 'gun',
    name: 'Pistol',
    modelPath: './assets/items/Pistol_1.glb',
    kind: 'ranged',
    handLength: 0.45,
    damageMultiplier: 1,
    attackSpeedMultiplier: 1.05,
    reach: 16,
    animation: 'shoot',
    rotation: GUN_ROTATION,
    offset: GUN_OFFSET,
    staggerPower: 0.9,
    knockbackPower: 1,
    staminaCost: 8,
    maxAmmo: 12,
    ammoRegen: { min: 4, secondsPerRound: 0.9 },
    projectile: {
      speed: 34,
      color: '#ff4d4d',
      radius: 0.22,
      lifetime: 1.2,
    },
  },
  claymore: {
    id: 'claymore',
    name: 'Claymore',
    modelPath: './assets/items/Claymore.glb',
    kind: 'melee',
    handLength: 2,
    damageMultiplier: 1.7,
    attackSpeedMultiplier: 0.72,
    reach: 2,
    arcAngle: 1.35,
    animation: 'slash',
    staggerPower: 1.7,
    knockbackPower: 1.3,
    staminaCost: 20,
    color: '#ffd166',
  },
  warhammer: {
    id: 'warhammer',
    name: 'Warhammer',
    modelPath: './assets/items/Hammer_Double.glb',
    kind: 'melee',
    handLength: 1.7,
    damageMultiplier: 2,
    attackSpeedMultiplier: 0.62,
    reach: 1.8,
    arcAngle: 1.3,
    animation: 'slash',
    staggerPower: 2.2,
    knockbackPower: 2.2,
    staminaCost: 26,
    color: '#ff9f43',
  },
  hatchet: {
    id: 'hatchet',
    name: 'Hatchet',
    modelPath: './assets/items/Axe_small.glb',
    kind: 'melee',
    handLength: 0.9,
    damageMultiplier: 0.9,
    attackSpeedMultiplier: 1.3,
    reach: 1.3,
    arcAngle: 1,
    animation: 'slash',
    staggerPower: 0.65,
    knockbackPower: 0.55,
    staminaCost: 9,
    color: '#ffd166',
  },
  spear: {
    id: 'spear',
    name: 'Spear',
    modelPath: './assets/items/Spear.glb',
    kind: 'melee',
    handLength: 2.4,
    damageMultiplier: 1.15,
    attackSpeedMultiplier: 0.95,
    reach: 2.7,
    arcAngle: 0.8,
    animation: 'slash',
    staggerPower: 1,
    knockbackPower: 0.9,
    staminaCost: 13,
    color: '#7fe3c4',
  },
  bow: {
    id: 'bow',
    name: 'Hunting Bow',
    modelPath: './assets/items/Bow_Wooden.glb',
    kind: 'ranged',
    handLength: 1.4,
    damageMultiplier: 1.05,
    attackSpeedMultiplier: 0.9,
    reach: 20,
    animation: 'shoot',
    offset: BOW_OFFSET,
    holdAngle: BOW_HOLD_ANGLE,
    holdRoll: -Math.PI / 2,
    staggerPower: 0.6,
    knockbackPower: 0.5,
    staminaCost: 7,
    maxAmmo: 10,
    ammoRegen: { min: 3, secondsPerRound: 1.1 },
    color: '#5ee07a',
    projectile: {
      speed: 22,
      color: '#a7ff83',
      radius: 0.16,
      lifetime: 2.2,
      modelPath: './assets/items/Arrow.glb',
    },
  },
  revolver: {
    id: 'revolver',
    name: 'Revolver',
    modelPath: './assets/items/Revolver_1.glb',
    kind: 'ranged',
    handLength: 0.5,
    damageMultiplier: 1.25,
    attackSpeedMultiplier: 0.95,
    reach: 16,
    animation: 'shoot',
    rotation: GUN_ROTATION,
    offset: GUN_OFFSET,
    staggerPower: 0.9,
    knockbackPower: 1,
    staminaCost: 9,
    maxAmmo: 6,
    ammoRegen: { min: 2, secondsPerRound: 1.4 },
    color: '#ffd166',
    projectile: {
      speed: 32,
      color: '#ffe066',
      radius: 0.2,
      lifetime: 1.2,
    },
  },
  shotgun: {
    id: 'shotgun',
    name: 'Shotgun',
    modelPath: './assets/items/Shotgun_2.glb',
    kind: 'ranged',
    handLength: 1.2,
    damageMultiplier: 1.6,
    attackSpeedMultiplier: 0.7,
    reach: 12,
    animation: 'shoot',
    rotation: GUN_ROTATION,
    offset: GUN_OFFSET,
    staggerPower: 1.3,
    knockbackPower: 1.4,
    staminaCost: 14,
    maxAmmo: 6,
    ammoRegen: { min: 2, secondsPerRound: 1.5 },
    color: '#ff9f43',
    projectile: {
      speed: 26,
      color: '#ffb86b',
      radius: 0.12,
      lifetime: 0.9,
      projectiles: 7,
      spread: 0.24,
      verticalSpread: 0.35,
    },
  },
  rifle: {
    id: 'rifle',
    name: 'Assault Rifle',
    modelPath: './assets/items/AssaultRifle_2.glb',
    kind: 'ranged',
    handLength: 1.2,
    damageMultiplier: 1,
    attackSpeedMultiplier: 1,
    reach: 20,
    animation: 'shoot',
    rotation: GUN_ROTATION,
    offset: GUN_OFFSET,
    staggerPower: 0.8,
    knockbackPower: 0.7,
    staminaCost: 9,
    maxAmmo: 18,
    ammoRegen: { min: 5, secondsPerRound: 0.8 },
    color: '#c58cff',
    projectile: {
      speed: 34,
      color: '#c58cff',
      radius: 0.22,
      lifetime: 1.4,
    },
  },
  smg: {
    id: 'smg',
    name: 'SMG',
    modelPath: './assets/items/SubmachineGun_2.glb',
    kind: 'ranged',
    handLength: 0.9,
    damageMultiplier: 0.65,
    attackSpeedMultiplier: 1.45,
    reach: 14,
    animation: 'shoot',
    rotation: GUN_ROTATION,
    offset: GUN_OFFSET,
    staggerPower: 0.4,
    knockbackPower: 0.3,
    staminaCost: 6,
    maxAmmo: 24,
    ammoRegen: { min: 6, secondsPerRound: 0.55 },
    color: '#8fd3ff',
    burst: { count: 3, interval: 0.075, spread: 0.05 },
    projectile: {
      speed: 28,
      color: '#8fd3ff',
      radius: 0.16,
      lifetime: 1.1,
    },
  },
  sniper: {
    id: 'sniper',
    name: 'Sniper Rifle',
    modelPath: './assets/items/SniperRifle_1.glb',
    kind: 'ranged',
    handLength: 1.4,
    damageMultiplier: 2,
    attackSpeedMultiplier: 0.65,
    reach: 26,
    animation: 'shoot',
    rotation: GUN_ROTATION,
    offset: GUN_OFFSET,
    staggerPower: 1.2,
    knockbackPower: 0.9,
    staminaCost: 15,
    maxAmmo: 5,
    ammoRegen: { min: 1, secondsPerRound: 2.2 },
    color: '#ff6b6b',
    projectile: {
      speed: 46,
      color: '#ff6b6b',
      radius: 0.18,
      lifetime: 1.6,
    },
  },
}

export function getWeapon(id = 'sword'): WeaponDefinition {
  const weapon = WEAPONS[id]

  if (!weapon) {
    throw new Error(`Unknown weapon "${id}" — add it to src/items/weapons.ts`)
  }

  return weapon
}
