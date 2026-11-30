/** Player stats for the current run. */
export interface RunStats {
  /** Maximum health for the current run. */
  maxHealth: number
  /** Current health, carried between arenas. */
  health: number
  /** Maximum stamina for the current run. */
  maxStamina: number
  /** Current stamina, carried between arenas. */
  stamina: number
  /** Base sword damage, including permanent boons. */
  damage: number
  /** Extra damage from Hel's fire. */
  elemental: number
  /** Bonus multiplier for the sword's reach and arc. */
  area: number
  /** Bonus multiplier for attack speed. */
  attackSpeed: number
  /** Bonus multiplier for hit stagger. */
  stagger: number
  /** Bonus multiplier for knockback. */
  knockback: number
  /** Bonus multiplier for movement speed. */
  moveSpeed: number
  /** Fraction of incoming damage ignored by armor, 0 to 0.8. */
  damageAbsorption: number
  /** Multiplier for stamina regeneration speed. */
  staminaRegen: number
  /** Multiplier for the delay before stamina regeneration starts. */
  staminaDelay: number
}

/** Multipliers applied to a monster's base definition when it spawns. */
export interface EnemyScaling {
  health: number
  damage: number
  speed: number
}

export type PlayerStatKey =
  | 'maxHealth'
  | 'maxStamina'
  | 'damage'
  | 'elemental'
  | 'area'
  | 'attackSpeed'
  | 'stagger'
  | 'knockback'
  | 'moveSpeed'
  | 'staminaRegen'
  | 'staminaDelay'
export type EnemyStatKey = 'health' | 'damage' | 'speed'

export function emptyStats(): RunStats {
  return {
    maxHealth: 100,
    health: 100,
    maxStamina: 100,
    stamina: 100,
    damage: 10,
    elemental: 0,
    area: 0,
    attackSpeed: 0,
    stagger: 0,
    knockback: 0,
    moveSpeed: 0,
    damageAbsorption: 0,
    staminaRegen: 1,
    staminaDelay: 1,
  }
}

export function baseEnemyScaling(): EnemyScaling {
  return { health: 1, damage: 1, speed: 1 }
}
