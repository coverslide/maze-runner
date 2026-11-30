import type { EnemyScaling, EnemyStatKey, PlayerStatKey, RunStats } from './stats'

export type EffectTarget = 'player' | 'enemy'

export interface EffectModifier {
  target: EffectTarget
  stat: PlayerStatKey | EnemyStatKey
  mode: 'add' | 'multiply'
  value: number
}

export interface EffectDefinition {
  id: string
  name: string
  description: string
  color: string
  /** Seconds. Omit for a permanent effect that lasts until the run ends. */
  duration?: number
  modifiers: EffectModifier[]
}

export interface ActiveEffect {
  id: string
  /** Seconds remaining, or undefined for a permanent effect. */
  remaining?: number
}

/**
 * Buffs and curses share one modifier format. A single effect can touch both
 * sides of the run, so a room reward, curse or timed hazard can all be data.
 */
export const EFFECTS: Record<string, EffectDefinition> = {
  'blessing-of-might': {
    id: 'blessing-of-might',
    name: 'Blessing of Might',
    description: '+50% player damage',
    color: '#ff8a80',
    duration: 15,
    modifiers: [{ target: 'player', stat: 'damage', mode: 'multiply', value: 1.5 }],
  },
  'blessing-of-haste': {
    id: 'blessing-of-haste',
    name: 'Blessing of Haste',
    description: '+30% attack speed',
    color: '#ffd166',
    duration: 12,
    modifiers: [{ target: 'player', stat: 'attackSpeed', mode: 'add', value: 0.3 }],
  },
  'stamina-surge': {
    id: 'stamina-surge',
    name: 'Stamina Surge',
    description: '+60% stamina regen · 45% shorter regen delay',
    color: '#5ee07a',
    duration: 20,
    modifiers: [
      { target: 'player', stat: 'staminaRegen', mode: 'multiply', value: 1.6 },
      { target: 'player', stat: 'staminaDelay', mode: 'multiply', value: 0.55 },
    ],
  },
  'blessing-of-speed': {
    id: 'blessing-of-speed',
    name: 'Blessing of Speed',
    description: '+35% movement speed',
    color: '#8fd3ff',
    duration: 20,
    modifiers: [{ target: 'player', stat: 'moveSpeed', mode: 'add', value: 0.35 }],
  },
  'unlimited-ammo': {
    id: 'unlimited-ammo',
    name: 'Unlimited Ammo',
    description: 'Projectile attacks cost no ammo',
    color: '#ffd166',
    duration: 15,
    modifiers: [],
  },
  'curse-of-frailty': {
    id: 'curse-of-frailty',
    name: 'Curse of Frailty',
    description: '-20% maximum health',
    color: '#b28dff',
    duration: 20,
    modifiers: [{ target: 'player', stat: 'maxHealth', mode: 'multiply', value: 0.8 }],
  },
  'curse-of-sloth': {
    id: 'curse-of-sloth',
    name: 'Curse of Sloth',
    description: '-30% attack speed',
    color: '#b28dff',
    duration: 12,
    modifiers: [{ target: 'player', stat: 'attackSpeed', mode: 'add', value: -0.3 }],
  },
  'curse-of-fury': {
    id: 'curse-of-fury',
    name: 'Curse of Fury',
    description: '+30% enemy damage',
    color: '#ff6b6b',
    duration: 20,
    modifiers: [{ target: 'enemy', stat: 'damage', mode: 'multiply', value: 1.3 }],
  },
  'curse-of-swiftness': {
    id: 'curse-of-swiftness',
    name: 'Curse of Swiftness',
    description: '+30% enemy speed',
    color: '#ff6b6b',
    duration: 15,
    modifiers: [{ target: 'enemy', stat: 'speed', mode: 'multiply', value: 1.3 }],
  },
  'curse-of-toughness': {
    id: 'curse-of-toughness',
    name: 'Curse of Toughness',
    description: '+25% enemy health',
    color: '#ff6b6b',
    duration: 20,
    modifiers: [{ target: 'enemy', stat: 'health', mode: 'multiply', value: 1.25 }],
  },
}

/** Applies every active effect to a copy of the base player/enemy stats. */
export function applyActiveEffects(
  basePlayer: RunStats,
  baseEnemy: EnemyScaling,
  active: ActiveEffect[],
): { player: RunStats; enemy: EnemyScaling } {
  const player = { ...basePlayer }
  const enemy = { ...baseEnemy }

  for (const effect of active) {
    const definition = EFFECTS[effect.id]

    if (!definition) {
      continue
    }

    for (const modifier of definition.modifiers) {
      if (modifier.target === 'player') {
        const stat = modifier.stat as PlayerStatKey
        player[stat] = modifier.mode === 'add' ? player[stat] + modifier.value : player[stat] * modifier.value
      } else {
        const stat = modifier.stat as EnemyStatKey
        enemy[stat] = modifier.mode === 'add' ? enemy[stat] + modifier.value : enemy[stat] * modifier.value
      }
    }
  }

  player.maxHealth = Math.max(1, Math.round(player.maxHealth))
  player.maxStamina = Math.max(1, Math.round(player.maxStamina))
  player.damage = Math.max(1, Math.round(player.damage))
  player.elemental = Math.max(0, Math.round(player.elemental))
  player.area = Math.max(-0.9, player.area)
  player.attackSpeed = Math.max(-0.9, player.attackSpeed)
  player.stagger = Math.max(-0.9, player.stagger)
  player.knockback = Math.max(-0.9, player.knockback)
  player.moveSpeed = Math.max(-0.9, player.moveSpeed)
  player.damageAbsorption = Math.max(0, Math.min(0.8, player.damageAbsorption))
  player.staminaRegen = Math.max(0.1, player.staminaRegen)
  player.staminaDelay = Math.max(0.1, player.staminaDelay)
  player.health = Math.min(player.health, player.maxHealth)
  player.stamina = Math.min(player.stamina, player.maxStamina)

  enemy.health = Math.max(0.1, enemy.health)
  enemy.damage = Math.max(0.1, enemy.damage)
  enemy.speed = Math.max(0.1, enemy.speed)

  return { player, enemy }
}
