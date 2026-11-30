import { createRunArena, setStartingLevelType } from '../arenas/run'
import { createRng } from '../arenas/random'
import type { ArenaConfig } from '../arenas/types'
import { getSelectedWeapon } from '../players/selection'
import { BOONS, applyBoon, type BoonDefinition, type BoonId } from './boons'
import { EFFECTS, applyActiveEffects, type ActiveEffect } from './effects'
import { applyStartingArena, getStartingLevelType } from './startArena'
import { baseEnemyScaling, emptyStats, type EnemyScaling, type RunStats } from './stats'
import {
  // Balance reference: BALANCE.md — per-arena enemy scaling and run economy.
  applyArmorStats,
  createBaseRunWeapon,
  createMerchantOffers,
  type MerchantOffer,
  type RunArmor,
  type RunWeapon,
} from './equipment'

export interface RunSnapshot {
  arena: ArenaConfig
  arenaIndex: number
  arenaCount: number
  stats: RunStats
  boons: BoonId[]
  boonChoices: BoonId[]
  effects: ActiveEffect[]
  gold: number
  health: number
  maxHealth: number
  weapon: RunWeapon
  armor: RunArmor | undefined
  ammo: number
}

let arenaIndex = 0
/** Permanent run stats, before temporary buffs/curses are applied. */
let baseStats = emptyStats()
/** Base monster scaling from arena depth, before temporary effects. */
let baseEnemyScale = baseEnemyScaling()
let boons: BoonId[] = []
let boonChoices: BoonId[] = []
let gold = 0
let equippedWeapon = createBaseRunWeapon(getSelectedWeapon())
let equippedArmor: RunArmor | undefined
let merchantOffers: MerchantOffer[] = []
let ammo = equippedWeapon.maxAmmo ?? 0
let activeEffects: ActiveEffect[] = []
let cleared = false
let runSeed = Math.floor(Math.random() * 0xffffffff)
const runArenas: ArenaConfig[] = []

function ensureArena(index: number) {
  while (runArenas.length <= index) {
    runArenas.push(createRunArena(runSeed, runArenas.length))
  }
}

ensureArena(0)

function derived() {
  const result = applyActiveEffects(baseStats, baseEnemyScale, activeEffects)

  if (equippedArmor) {
    applyArmorStats(result.player, equippedArmor)
  }

  return result
}

/** Begins a fresh run at the first arena. */
export function startRun() {
  arenaIndex = 0
  baseStats = emptyStats()
  baseEnemyScale = baseEnemyScaling()
  boons = []
  gold = 0
  equippedWeapon = createBaseRunWeapon(getSelectedWeapon())
  equippedArmor = undefined
  merchantOffers = []
  ammo = equippedWeapon.maxAmmo ?? 0
  activeEffects = []
  cleared = false
  runSeed = Math.floor(Math.random() * 0xffffffff)
  runArenas.length = 0
  setStartingLevelType(getStartingLevelType())
  ensureArena(0)
  runArenas[0] = applyStartingArena(runArenas[0])
  boonChoices = []
}

export function getRunSeed(): number {
  return runSeed
}

export function getCurrentArena(): ArenaConfig {
  ensureArena(arenaIndex)
  return runArenas[arenaIndex]
}

export function getArenaIndex(): number {
  return arenaIndex
}

export function getRunStats(): RunStats {
  const stats = derived().player
  // A new max-health curse should not let health jump back up when it expires.
  baseStats.health = Math.min(baseStats.health, stats.maxHealth)
  baseStats.stamina = Math.min(baseStats.stamina, stats.maxStamina)
  stats.health = baseStats.health
  stats.stamina = baseStats.stamina
  return stats
}

export function getRunHealth(): number {
  return getRunStats().health
}

export function setRunHealth(value: number) {
  baseStats.health = Math.min(Math.max(value, 0), getRunStats().maxHealth)
}

export function getRunStamina(): number {
  return getRunStats().stamina
}

export function setRunStamina(value: number) {
  baseStats.stamina = Math.min(Math.max(value, 0), getRunStats().maxStamina)
}

/** Monsters get tougher as the run descends; effects can modify this too. */
export function getEnemyScaling(): Readonly<EnemyScaling> {
  return derived().enemy
}

/** Changes the permanent arena-depth scaling, not a temporary effect. */
export function setEnemyScaling(patch: Partial<EnemyScaling>) {
  baseEnemyScale = { ...baseEnemyScale, ...patch }
}

export function getRunBoons(): readonly BoonId[] {
  return boons
}

export function getRunGold(): number {
  return gold
}

export function addRunGold(amount: number) {
  gold += amount
}

export function spendRunGold(amount: number) {
  if (amount < 0 || gold < amount) {
    return false
  }

  gold -= amount
  return true
}

export function getRunWeapon(): RunWeapon {
  return equippedWeapon
}

/** Equips a weapon found in the world (weapon rack drops, etc.). */
export function equipRunWeapon(weapon: RunWeapon) {
  equippedWeapon = weapon
  ammo = weapon.maxAmmo ?? 0
}

export function getRunAmmo(): number {
  return ammo
}

export function setRunAmmo(value: number) {
  ammo = Math.max(0, Math.min(equippedWeapon.maxAmmo ?? 0, Math.round(value)))
}

export function addRunAmmo(amount: number) {
  setRunAmmo(ammo + amount)
}

export function getRunArmor(): RunArmor | undefined {
  return equippedArmor
}

function equipRunArmor(armor: RunArmor) {
  const before = getRunStats()
  equippedArmor = armor
  const after = getRunStats()
  baseStats.health = Math.min(after.maxHealth, baseStats.health + Math.max(0, after.maxHealth - before.maxHealth))
  baseStats.stamina = Math.min(after.maxStamina, baseStats.stamina + Math.max(0, after.maxStamina - before.maxStamina))
}

function ensureMerchantOffers() {
  if (merchantOffers.length) {
    return
  }

  const seed = (runSeed ^ Math.imul(arenaIndex + 1, 0x9e3779b9)) >>> 0
  merchantOffers = createMerchantOffers(createRng(seed), arenaIndex)
}

export function getMerchantOffers(): readonly MerchantOffer[] {
  ensureMerchantOffers()
  return merchantOffers
}

export interface PurchaseResult {
  ok: boolean
  message: string
  weapon?: RunWeapon
  armor?: RunArmor
}

export function purchaseMerchantOffer(index: number): PurchaseResult {
  ensureMerchantOffers()
  const offer = merchantOffers[index]

  if (!offer) {
    return { ok: false, message: 'That item is no longer available.' }
  }

  if (offer.sold) {
    return { ok: false, message: 'That item is already sold.' }
  }

  if (!spendRunGold(offer.price)) {
    return { ok: false, message: `Need ${offer.price - gold} more gold.` }
  }

  offer.sold = true

  if (offer.kind === 'weapon') {
    equippedWeapon = offer.weapon
    ammo = equippedWeapon.maxAmmo ?? 0
    return { ok: true, message: `Equipped ${offer.weapon.name}.`, weapon: offer.weapon }
  }

  equipRunArmor(offer.armor)
  return { ok: true, message: `Equipped ${offer.armor.name}.`, armor: offer.armor }
}

/** Rings and other one-off rewards can grant permanent boon stacks immediately. */
export function grantRandomBoon(stacks = 1): BoonDefinition {
  const ids = Object.keys(BOONS) as BoonId[]
  const id = ids[Math.floor(Math.random() * ids.length)]

  for (let index = 0; index < stacks; index += 1) {
    baseStats = applyBoon(baseStats, id)
    boons = [...boons, id]
  }

  return BOONS[id]
}

/**
 * Rolls boon ids without granting them. Used to show a ring's reward before the
 * player picks it up.
 */
export function rollRandomBoons(count = 1): BoonId[] {
  const ids = Object.keys(BOONS) as BoonId[]

  return Array.from({ length: Math.max(1, count) }, () => ids[Math.floor(Math.random() * ids.length)])
}

/** Grants a previously rolled set of boons, so the preview always matches. */
export function grantBoons(ids: readonly BoonId[]): BoonDefinition[] {
  for (const id of ids) {
    baseStats = applyBoon(baseStats, id)
    boons = [...boons, id]
  }

  return ids.map((id) => BOONS[id])
}

export function getActiveEffects(): ActiveEffect[] {
  return activeEffects.map((effect) => ({ ...effect }))
}

/**
 * Adds a buff or curse. Re-applying an active effect refreshes its duration.
 * Pass `duration` to override the effect definition's default.
 */
export function addRunEffect(id: string, duration?: number) {
  const definition = EFFECTS[id]

  if (!definition) {
    throw new Error(`Unknown effect "${id}" — add it to src/run/effects.ts`)
  }

  const remaining = duration ?? definition.duration
  const existing = activeEffects.find((effect) => effect.id === id)

  if (existing) {
    existing.remaining = remaining
    return
  }

  activeEffects.push({ id, remaining })
}

/** Ticks temporary effects. Returns true when one or more expired. */
export function updateRunEffects(dt: number): boolean {
  const before = activeEffects.length
  activeEffects = activeEffects.filter((effect) => {
    if (effect.remaining === undefined) {
      return true
    }

    effect.remaining -= dt
    return effect.remaining > 0
  })

  if (activeEffects.length !== before) {
    // A max-stat curse can expire (or a buff can end) between frames.
    const stats = derived().player
    baseStats.health = Math.min(baseStats.health, stats.maxHealth)
    baseStats.stamina = Math.min(baseStats.stamina, stats.maxStamina)
    return true
  }

  return false
}

export function isArenaCleared(): boolean {
  return cleared
}

/** Rolls the current arena's three boon choices once. */
export function completeCurrentArena(): BoonId[] {
  if (!cleared) {
    cleared = true
    boonChoices = rollBoonChoices()
  }

  return [...boonChoices]
}

function rollBoonChoices(): BoonId[] {
  const ids = Object.keys(BOONS) as BoonId[]
  // Seeded by the run and arena depth so the same clear always offers the
  // same choices, even if the interstitial is redrawn.
  let seed = (runSeed ^ Math.imul(arenaIndex + 1, 2654435761)) >>> 0
  const next = () => {
    seed += 0x6d2b79f5
    let value = seed
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }

  for (let index = ids.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(next() * (index + 1))
    ;[ids[index], ids[swap]] = [ids[swap], ids[index]]
  }

  return ids.slice(0, 3)
}

export function getBoonChoices(): readonly BoonId[] {
  return boonChoices
}

export function selectBoon(id: BoonId): BoonDefinition {
  if (!cleared || !boonChoices.includes(id)) {
    throw new Error(`Boon "${id}" is not available`)
  }

  baseStats = applyBoon(baseStats, id)
  boons = [...boons, id]
  boonChoices = []
  return BOONS[id]
}

/** Moves to the next arena. Runs are endless until the player dies. */
export function advanceArena() {
  arenaIndex += 1
  cleared = false
  boonChoices = []
  merchantOffers = []
  ensureArena(arenaIndex)

  // Merchant stops are safe; they should not add another difficulty step.
  if (getCurrentArena().kind !== 'merchant') {
    baseEnemyScale = {
      health: baseEnemyScale.health * 1.15,
      damage: baseEnemyScale.damage * 1.08,
      speed: baseEnemyScale.speed * 1.02,
    }
  }
}

export function getRunSnapshot(): RunSnapshot {
  const stats = getRunStats()

  return {
    arena: getCurrentArena(),
    arenaIndex,
    arenaCount: arenaIndex + 1,
    stats,
    boons: [...boons],
    boonChoices: [...boonChoices],
    effects: getActiveEffects(),
    gold,
    health: stats.health,
    maxHealth: stats.maxHealth,
    weapon: equippedWeapon,
    armor: equippedArmor,
    ammo,
  }
}
