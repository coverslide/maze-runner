import type { RunStats } from './stats'

export type BoonId =
  'damage' | 'elemental' | 'area' | 'attackSpeed' | 'stagger' | 'knockback' | 'vitality' | 'stamina' | 'moveSpeed'

export interface BoonDefinition {
  id: BoonId
  name: string
  description: string
  color: string
}

export const BOONS: Record<BoonId, BoonDefinition> = {
  damage: {
    id: 'damage',
    name: 'Grave Edge',
    description: '+5 sword damage',
    color: '#ff8a80',
  },
  elemental: {
    id: 'elemental',
    name: "Hel's Fire",
    description: '+5 damage per hit',
    color: '#9b8cff',
  },
  area: {
    id: 'area',
    name: 'Wide Reap',
    description: '+10% sword reach and arc',
    color: '#7fe3c4',
  },
  attackSpeed: {
    id: 'attackSpeed',
    name: 'Quickened Swing',
    description: '+20% attack speed',
    color: '#ffd166',
  },
  stagger: {
    id: 'stagger',
    name: 'Crushing Blows',
    description: '+25% stagger',
    color: '#ff9f43',
  },
  knockback: {
    id: 'knockback',
    name: 'Heavy Impact',
    description: '+25% knockback',
    color: '#ff6b6b',
  },
  vitality: {
    id: 'vitality',
    name: 'Vitality',
    description: '+20 maximum health',
    color: '#5ee07a',
  },
  stamina: {
    id: 'stamina',
    name: 'Endurance',
    description: '+20 maximum stamina',
    color: '#7fe3c4',
  },
  moveSpeed: {
    id: 'moveSpeed',
    name: 'Fleet Footed',
    description: '+10% movement speed',
    color: '#8fd3ff',
  },
}

/**
 * Boons are permanent run upgrades. Temporary buffs and curses live in
 * `effects.ts` and are applied on top of these base stats.
 */
export function applyBoon(stats: RunStats, id: BoonId): RunStats {
  const next = { ...stats }

  switch (id) {
    case 'damage':
      next.damage += 5
      break
    case 'elemental':
      next.elemental += 5
      break
    case 'area':
      next.area += 0.1
      break
    case 'attackSpeed':
      next.attackSpeed += 0.2
      break
    case 'stagger':
      next.stagger += 0.25
      break
    case 'knockback':
      next.knockback += 0.25
      break
    case 'vitality':
      next.maxHealth += 20
      next.health += 20
      break
    case 'stamina':
      next.maxStamina += 20
      next.stamina += 20
      break
    case 'moveSpeed':
      next.moveSpeed += 0.1
      break
  }

  return next
}
