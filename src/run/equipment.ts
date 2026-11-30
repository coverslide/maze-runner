import { WEAPONS, type WeaponDefinition } from '../items/weapons'
import type { RunStats } from './stats'

// Balance reference: BALANCE.md — buff tiers, armor values and merchant prices.
export type BuffLevel = 1 | 2 | 3 | 4 | 5
export type WeaponLevel = 0 | BuffLevel

export const BUFF_COLORS = ['#ffd166', '#5ee07a', '#5aa9ff', '#c58cff', '#ff6b6b'] as const

export function buffColor(level: BuffLevel) {
  return BUFF_COLORS[level - 1]
}

/** Ring tiers: white base plus the five merchant buff colours. */
export type RingLevel = 0 | BuffLevel
export const RING_TIER_NAMES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'] as const

/**
 * Ring tier tracks the arena's merchant level band. Arenas 1-2 use white,
 * then each two arenas advance one tier through the merchant colours.
 */
export function ringLevelForArena(depth: number): RingLevel {
  return Math.min(5, Math.max(0, Math.floor(depth / 2))) as RingLevel
}

export function ringTierColor(level: RingLevel) {
  return level === 0 ? '#f5f7fb' : buffColor(level)
}

export type WeaponBuffId = 'swift' | 'keen' | 'heavy' | 'tireless' | 'reach'

const WEAPON_BUFFS: Record<WeaponBuffId, { name: string }> = {
  swift: { name: 'Swift' },
  keen: { name: 'Keen' },
  heavy: { name: 'Heavy' },
  tireless: { name: 'Tireless' },
  reach: { name: 'Long' },
}

export interface RunWeapon extends WeaponDefinition {
  baseId: string
  prefix: string
  buffId: WeaponBuffId | 'base'
  level: WeaponLevel
  tierColor: string
  price: number
  summary: string[]
}

export function createBaseRunWeapon(base: WeaponDefinition): RunWeapon {
  return {
    ...base,
    baseId: base.id,
    prefix: '',
    buffId: 'base',
    level: 0,
    tierColor: '#f5f7fb',
    price: 0,
    summary: [],
  }
}

export function createBuffedWeapon(baseId: string, buffId: WeaponBuffId, level: BuffLevel, depth: number): RunWeapon {
  const base = WEAPONS[baseId]

  if (!base) {
    throw new Error(`Unknown weapon "${baseId}"`)
  }

  const weapon: RunWeapon = {
    ...base,
    baseId,
    prefix: WEAPON_BUFFS[buffId].name,
    buffId,
    level,
    tierColor: buffColor(level),
    price: Math.round(18 + level * 16 + depth * 3),
    summary: [],
  }
  weapon.name = `${weapon.prefix} ${base.name}`
  weapon.color = weapon.tierColor

  switch (buffId) {
    case 'swift': {
      const bonus = 0.1 * level
      weapon.attackSpeedMultiplier = base.attackSpeedMultiplier * (1 + bonus)
      weapon.summary.push(`+${Math.round(bonus * 100)}% attack speed`)
      break
    }
    case 'keen': {
      const bonus = 0.12 * level
      weapon.damageMultiplier = base.damageMultiplier * (1 + bonus)
      weapon.summary.push(`+${Math.round(bonus * 100)}% damage`)
      break
    }
    case 'heavy': {
      const stagger = 0.16 * level
      const knockback = 0.12 * level
      weapon.staggerPower = base.staggerPower * (1 + stagger)
      weapon.knockbackPower = base.knockbackPower * (1 + knockback)
      weapon.summary.push(`+${Math.round(stagger * 100)}% stagger`, `+${Math.round(knockback * 100)}% knockback`)
      break
    }
    case 'tireless': {
      const bonus = 0.07 * level
      const before = base.staminaCost
      weapon.staminaCost = Math.max(1, Math.round(before * (1 - bonus)))
      weapon.summary.push(`-${Math.round((1 - weapon.staminaCost / before) * 100)}% stamina cost`)
      break
    }
    case 'reach': {
      const bonus = 0.08 * level
      weapon.reach = base.reach * (1 + bonus)
      weapon.arcAngle = (base.arcAngle ?? 1.15) * (1 + 0.05 * level)
      weapon.summary.push(`+${Math.round(bonus * 100)}% reach and arc`)
      break
    }
  }

  return weapon
}

const RACK_BUFF_IDS = Object.keys(WEAPON_BUFFS) as WeaponBuffId[]

/**
 * A weapon found on a rack. Before arena 5 these are always plain (white) base
 * weapons; from arena 5 they can roll low-tier buffs, but the odds stay much
 * worse than the merchant tables so racks never outpace shopping.
 */
export function createRackWeapon(depth: number, rng: () => number = Math.random): RunWeapon {
  const baseIds = Object.keys(WEAPONS)
  const baseId = baseIds[Math.floor(rng() * baseIds.length)]
  let level: WeaponLevel = 0

  if (depth >= 4) {
    const roll = rng()

    if (roll >= 0.97) {
      level = 3
    } else if (roll >= 0.88) {
      level = 2
    } else if (roll >= 0.65) {
      level = 1
    }
  }

  if (level === 0) {
    return createBaseRunWeapon(WEAPONS[baseId])
  }

  const buffId = RACK_BUFF_IDS[Math.floor(rng() * RACK_BUFF_IDS.length)]
  return createBuffedWeapon(baseId, buffId, level as BuffLevel, depth)
}

export interface ArmorDefinition {
  id: string
  name: string
  modelPath: string
  color: string
  /** Fraction of incoming damage absorbed by the armor. */
  absorption: number
  maxHealth: number
  maxStamina: number
  damage: number
  moveSpeed: number
}

export const ARMOR_BASES: Record<string, ArmorDefinition> = {
  leather: {
    id: 'leather',
    name: 'Leather Armor',
    modelPath: './assets/items/Armor_Leather.glb',
    color: '#c9a46a',
    absorption: 0.08,
    maxHealth: 0,
    maxStamina: 15,
    damage: 0,
    moveSpeed: 0.04,
  },
  metal: {
    id: 'metal',
    name: 'Iron Armor',
    modelPath: './assets/items/Armor_Metal2.glb',
    color: '#b9c4d0',
    absorption: 0.16,
    maxHealth: 20,
    maxStamina: 10,
    damage: 0,
    moveSpeed: 0,
  },
  golden: {
    id: 'golden',
    name: 'Gilded Armor',
    modelPath: './assets/items/Armor_Golden.glb',
    color: '#ffd166',
    absorption: 0.24,
    maxHealth: 30,
    maxStamina: 20,
    damage: 0,
    moveSpeed: 0.03,
  },
}

export interface RunArmor extends ArmorDefinition {
  level: BuffLevel
  tierColor: string
  price: number
  summary: string[]
}

export function createBuffedArmor(baseId: string, level: BuffLevel, depth: number): RunArmor {
  const base = ARMOR_BASES[baseId]

  if (!base) {
    throw new Error(`Unknown armor "${baseId}"`)
  }

  const scale = 1 + (level - 1) * 0.35
  const absorption = Math.min(0.65, base.absorption * scale)
  const maxHealth = Math.round(base.maxHealth * scale)
  const maxStamina = Math.round(base.maxStamina * scale)
  const moveSpeed = base.moveSpeed * scale
  const summary = [`${Math.round(absorption * 100)}% damage absorption`]

  if (maxHealth) summary.push(`+${maxHealth} max health`)
  if (maxStamina) summary.push(`+${maxStamina} max stamina`)
  if (moveSpeed) summary.push(`+${Math.round(moveSpeed * 100)}% move speed`)

  return {
    ...base,
    level,
    tierColor: buffColor(level),
    price: Math.round(22 + level * 16 + depth * 3),
    absorption,
    maxHealth,
    maxStamina,
    moveSpeed,
    summary,
  }
}

/** Applies equipped armor bonuses on top of boons and temporary effects. */
export function applyArmorStats(stats: RunStats, armor: RunArmor) {
  stats.maxHealth += armor.maxHealth
  stats.maxStamina += armor.maxStamina
  stats.damage += armor.damage
  stats.moveSpeed += armor.moveSpeed
  stats.damageAbsorption = Math.min(0.8, stats.damageAbsorption + armor.absorption)
  stats.maxHealth = Math.max(1, Math.round(stats.maxHealth))
  stats.maxStamina = Math.max(1, Math.round(stats.maxStamina))
  stats.damage = Math.max(1, Math.round(stats.damage))
  stats.moveSpeed = Math.max(-0.9, stats.moveSpeed)
  stats.health = Math.min(stats.health, stats.maxHealth)
  stats.stamina = Math.min(stats.stamina, stats.maxStamina)
}

export interface MerchantWeaponOffer {
  kind: 'weapon'
  id: string
  weapon: RunWeapon
  price: number
  sold: boolean
}

export interface MerchantArmorOffer {
  kind: 'armor'
  id: string
  armor: RunArmor
  price: number
  sold: boolean
}

export type MerchantOffer = MerchantWeaponOffer | MerchantArmorOffer

function shuffle<T>(values: T[], rng: () => number) {
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1))
    ;[values[index], values[swap]] = [values[swap], values[index]]
  }

  return values
}

export function createMerchantOffers(rng: () => number, depth: number): MerchantOffer[] {
  const maxLevel = Math.min(5, Math.max(1, 1 + Math.ceil(depth / 2))) as BuffLevel
  const weaponIds = shuffle(Object.keys(WEAPONS), rng).slice(0, 2)
  const armorIds = shuffle(Object.keys(ARMOR_BASES), rng).slice(0, 2)
  const buffIds = shuffle(Object.keys(WEAPON_BUFFS) as WeaponBuffId[], rng)
  const offers: MerchantOffer[] = []

  weaponIds.forEach((baseId, index) => {
    const level = (1 + Math.floor(rng() * maxLevel)) as BuffLevel
    const weapon = createBuffedWeapon(baseId, buffIds[index % buffIds.length], level, depth)
    offers.push({ kind: 'weapon', id: `weapon-${index}`, weapon, price: weapon.price, sold: false })
  })

  armorIds.forEach((baseId, index) => {
    const level = (1 + Math.floor(rng() * maxLevel)) as BuffLevel
    const armor = createBuffedArmor(baseId, level, depth)
    offers.push({ kind: 'armor', id: `armor-${index}`, armor, price: armor.price, sold: false })
  })

  return [offers[0], offers[2], offers[1], offers[3]]
}
