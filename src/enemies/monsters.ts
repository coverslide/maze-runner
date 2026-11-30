import type { AnimationBinding } from '../entities/actions'
import { HUMANOID_ANIMATIONS, type PlayerClassId } from '../players/characters'

// Balance reference: BALANCE.md — monster stats, tiers and animation behavior.
export type MonsterBehavior = 'chaser' | 'circler' | 'ranged' | 'stationary'
export type MonsterAction = 'idle' | 'walk' | 'run' | 'jump' | 'duck' | 'attack' | 'death' | 'hit' | 'dance'
export type MonsterAnimations = Record<MonsterAction, AnimationBinding>

export interface MonsterProjectile {
  speed: number
  color: string
  radius: number
  damageMultiplier: number
  trail?: 'magic' | 'spit'
  /** Optional model path, e.g. the arrow used by humanoid archers. */
  modelPath?: string
  /** Number of projectiles per shot. */
  count?: number
  /** Total angular spread of the volley, in radians. */
  spread?: number
  /** Seconds before the projectile expires. */
  lifetime?: number
  /** Random vertical velocity variance per projectile. */
  verticalSpread?: number
  /** Downward acceleration for arcing lobs. Omit or 0 for straight shots. */
  gravity?: number
}

export interface MonsterDefinition {
  id: string
  name: string
  modelPath: string
  /** Alternate models for the same enemy, such as male/female player variants. */
  modelPaths?: string[]
  animations: MonsterAnimations
  /** World height used when scaling the model. */
  size: number
  hp: number
  /** Poise before a hit causes stagger. */
  poise: number
  /** Damage dealt when the monster touches the player. */
  damage: number
  /** Patrol speed in world units per second. */
  speed: number
  /** Extra width multiplier for the collision/projectile hurtbox. */
  hitboxScale: number
  behavior: MonsterBehavior
  /** Keeps position even when the behavior would normally move. */
  stationary?: boolean
  /** Preferred distance for ranged/circling monsters. */
  preferredRange?: number
  /** Ranged attack distance; defaults to preferredRange + 1.5. */
  attackRange?: number
  /** Projectile used by ranged monsters. */
  projectile?: MonsterProjectile
  /** Player weapon used by humanoid enemies, including its projectile pattern. */
  weaponId?: string
  /** Player class represented by a humanoid enemy. */
  playerClass?: PlayerClassId
  tier: 'normal' | 'elite' | 'boss'
  /** 0–1; reduces hit stagger duration. */
  staggerResistance: number
  /** 0–1; reduces knockback distance. */
  knockbackResistance: number
}

/**
 * Shared aliases cover every animation set shipped with the monster pack.
 * A new model only needs an entry in `MONSTER_FILES` plus optional stat
 * overrides; the base class resolves these semantic actions against its clips.
 */
export const MONSTER_ANIMATIONS: MonsterAnimations = {
  idle: { clips: ['Idle', 'Flying_Idle', 'Flying', 'idle'], loop: true },
  walk: { clips: ['Walk', 'Fast_Flying', 'Flying', 'walk'], loop: true },
  run: { clips: ['Run', 'Fast_Flying', 'Flying', 'run'], loop: true },
  attack: {
    clips: ['Punch', 'Headbutt', 'Bite_Front', 'Bite_InPlace', 'Weapon', 'Attack', 'attack'],
    loop: false,
    clampWhenFinished: true,
  },
  death: { clips: ['Death', 'death'], loop: false, clampWhenFinished: true },
  hit: { clips: ['HitReact', 'HitRecieve', 'Hit', 'hit'], loop: false },
  jump: { clips: ['Jump'], loop: false, clampWhenFinished: true },
  duck: { clips: ['Duck'], loop: false, clampWhenFinished: true },
  // A few models ship celebratory emotes; these play while the death screen is up.
  dance: { clips: ['Dance'], loop: true },
}

const HUMANOID_MELEE_ANIMATIONS: MonsterAnimations = {
  idle: HUMANOID_ANIMATIONS.idle,
  walk: HUMANOID_ANIMATIONS.walk,
  run: HUMANOID_ANIMATIONS.run,
  jump: HUMANOID_ANIMATIONS.jump,
  duck: { clips: ['Duck'], loop: false, clampWhenFinished: true },
  attack: HUMANOID_ANIMATIONS.attack,
  death: HUMANOID_ANIMATIONS.death,
  hit: HUMANOID_ANIMATIONS.hit,
  dance: { clips: ['Dance'], loop: true },
}

const HUMANOID_RANGED_ANIMATIONS: MonsterAnimations = {
  ...HUMANOID_MELEE_ANIMATIONS,
  idle: HUMANOID_ANIMATIONS.idleGun,
  attack: HUMANOID_ANIMATIONS.shoot,
}

interface MonsterFile {
  path: string
}

const MONSTER_FILES: MonsterFile[] = [
  { path: 'cute/Cute-Alien.glb' },
  { path: 'cute/Cute-Alien_Tall.gltf' },
  { path: 'cute/Cute-Bat.gltf' },
  { path: 'cute/Cute-Bee.gltf' },
  { path: 'cute/Cute-Birb.glb' },
  { path: 'cute/Cute-Cactoro.glb' },
  { path: 'cute/Cute-Cactus.gltf' },
  { path: 'cute/Cute-Cat.glb' },
  { path: 'cute/Cute-Chicken.glb' },
  { path: 'cute/Cute-Crab.gltf' },
  { path: 'cute/Cute-Cthulhu.gltf' },
  { path: 'cute/Cute-Cyclops.gltf' },
  { path: 'cute/Cute-Deer.gltf' },
  { path: 'cute/Cute-Demon.gltf' },
  { path: 'cute/Cute-Fish.glb' },
  { path: 'cute/Cute-Ghost.gltf' },
  { path: 'cute/Cute-Green-Blob.glb' },
  { path: 'cute/Cute-GreenDemon.gltf' },
  { path: 'cute/Cute-Green-Spiky-Blob.glb' },
  { path: 'cute/Cute-Mushnub-Evolved.glb' },
  { path: 'cute/Cute-Mushnub.glb' },
  { path: 'cute/Cute-Mushroom.gltf' },
  { path: 'cute/Cute-Ninja.glb' },
  { path: 'cute/Cute-Orc.glb' },
  { path: 'cute/Cute-Panda.gltf' },
  { path: 'cute/Cute-Penguin.gltf' },
  { path: 'cute/Cute-Pigeon.glb' },
  { path: 'cute/Cute-Pig.gltf' },
  { path: 'cute/Cute-Pink-Blob.glb' },
  { path: 'cute/Cute-Skull.gltf' },
  { path: 'cute/Cute-Tree.gltf' },
  { path: 'cute/Cute-Wizard.glb' },
  { path: 'cute/Cute-YellowDragon.gltf' },
  { path: 'cute/Cute-Yeti.gltf' },
  { path: 'flying/Alpaking-Evolved.glb' },
  { path: 'flying/Alpaking.glb' },
  { path: 'flying/Armabee-Evolved.glb' },
  { path: 'flying/Armabee.glb' },
  { path: 'flying/Dragon-Evolved.glb' },
  { path: 'flying/Dragon.glb' },
  { path: 'flying/Flying-Demon.glb' },
  { path: 'flying/Ghost.glb' },
  { path: 'flying/Ghost-Skull.glb' },
  { path: 'flying/Glub-Evolved.glb' },
  { path: 'flying/Glub.glb' },
  { path: 'flying/Goleling-Evolved.glb' },
  { path: 'flying/Goleling.glb' },
  { path: 'flying/Hywirl.glb' },
  { path: 'flying/Squidle.glb' },
  { path: 'flying/Tribal.glb' },
  { path: 'head/Yeti.glb' },
  { path: 'walking/Alien.glb' },
  { path: 'walking/Blue-Demon.glb' },
  { path: 'walking/Bunny.glb' },
  { path: 'walking/Cactoro.glb' },
  { path: 'walking/Demon.glb' },
  { path: 'walking/Dino.glb' },
  { path: 'walking/Dog.gltf' },
  { path: 'walking/Fish.glb' },
  { path: 'walking/Frog.glb' },
  { path: 'walking/Monkroose.glb' },
  { path: 'walking/Mushroom-King.glb' },
  { path: 'walking/Ninja.glb' },
  { path: 'walking/Orc.glb' },
  { path: 'walking/Orc-Skull.gltf' },
  { path: 'walking/skeleton.glb' },
  { path: 'walking/skeleton-headless.glb' },
  { path: 'walking/Yeti.glb' },
  { path: 'walking/zombie-blue.glb' },
  { path: 'walking/zombie-green.glb' },
  { path: 'walking/zombie-half.glb' },
]

const OVERRIDES: Record<string, Partial<MonsterDefinition>> = {
  'cute-bat': {
    hp: 10,
    poise: 8,
    damage: 4,
    speed: 2.2,
    size: 1.1,
    hitboxScale: 1.7,
    behavior: 'circler',
    preferredRange: 1.2,
  },
  'cute-bee': {
    hp: 10,
    poise: 8,
    damage: 4,
    speed: 2.0,
    size: 1.1,
    hitboxScale: 1.7,
    behavior: 'circler',
    preferredRange: 1.2,
  },
  'cute-ghost': {
    hp: 15,
    poise: 12,
    damage: 5,
    speed: 1.8,
    hitboxScale: 1.35,
    behavior: 'circler',
    preferredRange: 1.2,
  },
  'flying-ghost': {
    hp: 15,
    poise: 12,
    damage: 5,
    speed: 1.8,
    hitboxScale: 1.35,
    behavior: 'circler',
    preferredRange: 1.2,
  },
  'flying-ghost-skull': {
    hp: 15,
    poise: 12,
    damage: 6,
    speed: 1.9,
    hitboxScale: 1.4,
    behavior: 'circler',
    preferredRange: 1.2,
  },
  'blue-demon': {
    hp: 35,
    damage: 10,
    speed: 1.6,
    size: 1.6,
    behavior: 'chaser',
    staggerResistance: 0.3,
    knockbackResistance: 0.4,
  },
  'cute-demon': {
    hp: 45,
    poise: 55,
    damage: 12,
    speed: 1.7,
    size: 1.7,
    staggerResistance: 0.4,
    knockbackResistance: 0.5,
  },
  'cute-green-demon': {
    hp: 35,
    damage: 10,
    speed: 1.6,
    size: 1.6,
    staggerResistance: 0.3,
    knockbackResistance: 0.4,
  },
  'flying-dragon': {
    hp: 90,
    poise: 110,
    damage: 18,
    speed: 1.4,
    size: 2.0,
    behavior: 'ranged',
    preferredRange: 7,
    projectile: { speed: 10, color: '#ff6b3d', radius: 0.4, damageMultiplier: 1, trail: 'magic' },
    tier: 'boss',
    staggerResistance: 0.65,
    knockbackResistance: 0.75,
  },
  'flying-dragon-evolved': {
    poise: 140,
    hp: 110,
    damage: 20,
    speed: 1.5,
    size: 2.1,
    behavior: 'ranged',
    preferredRange: 8,
    projectile: { speed: 11, color: '#ff4d6d', radius: 0.46, damageMultiplier: 1, trail: 'magic' },
    tier: 'boss',
    staggerResistance: 0.75,
    knockbackResistance: 0.85,
  },
  'cute-yellow-dragon': {
    poise: 110,
    hp: 90,
    damage: 18,
    speed: 1.5,
    size: 2.0,
    behavior: 'ranged',
    preferredRange: 7,
    projectile: { speed: 10, color: '#ffd166', radius: 0.4, damageMultiplier: 1, trail: 'magic' },
    tier: 'boss',
    staggerResistance: 0.65,
    knockbackResistance: 0.75,
  },
  'cute-cyclops': {
    hp: 40,
    poise: 55,
    damage: 10,
    speed: 1.3,
    size: 1.8,
    staggerResistance: 0.35,
    knockbackResistance: 0.45,
  },
  'flying-goleling': {
    poise: 30,
    hp: 25,
    damage: 7,
    speed: 1.4,
    size: 1.25,
    hitboxScale: 1.45,
    staggerResistance: 0.2,
    knockbackResistance: 0.3,
  },
  'flying-goleling-evolved': {
    poise: 38,
    hp: 35,
    damage: 9,
    speed: 1.4,
    size: 1.35,
    hitboxScale: 1.35,
    staggerResistance: 0.3,
    knockbackResistance: 0.4,
  },
  'cute-cactus': {
    behavior: 'stationary',
    hp: 40,
    damage: 8,
    size: 1.8,
    staggerResistance: 0.5,
    knockbackResistance: 0.8,
  },
  cactoro: { hp: 30, damage: 8, speed: 1.1 },
  'cute-tree': {
    behavior: 'ranged',
    stationary: true,
    preferredRange: 6,
    attackRange: Number.POSITIVE_INFINITY,
    projectile: {
      speed: 7,
      color: '#7fe3c4',
      radius: 0.3,
      damageMultiplier: 0.8,
      trail: 'spit',
      lifetime: 10,
    },
    hp: 50,
    damage: 10,
    size: 2.2,
    staggerResistance: 0.6,
    knockbackResistance: 0.9,
  },
  'cute-mushroom': { behavior: 'stationary', hp: 30, damage: 7, size: 1.2 },
  'mushroom-king': {
    behavior: 'ranged',
    preferredRange: 5,
    projectile: { speed: 8, color: '#9b8cff', radius: 0.32, damageMultiplier: 0.8, trail: 'magic' },
    hp: 80,
    poise: 95,
    damage: 15,
    speed: 1.2,
    size: 1.8,
    tier: 'boss',
    staggerResistance: 0.55,
    knockbackResistance: 0.65,
  },
  orc: {
    poise: 45,
    hp: 30,
    damage: 9,
    staggerResistance: 0.2,
    knockbackResistance: 0.3,
  },
  'cute-wizard': {
    hp: 25,
    poise: 20,
    damage: 7,
    behavior: 'ranged',
    preferredRange: 6,
    projectile: { speed: 9, color: '#c58cff', radius: 0.25, damageMultiplier: 0.8, trail: 'magic' },
  },
  'cute-skull': { hp: 15, damage: 6 },
  'cute-green-blob': { hp: 20, damage: 5 },
  'cute-pink-blob': { hp: 20, damage: 5 },
  'cute-mushnub': { hp: 20, damage: 6 },
  'cute-cthulhu': {
    poise: 90,
    hp: 70,
    damage: 14,
    size: 2.0,
    behavior: 'ranged',
    preferredRange: 7,
    projectile: { speed: 8, color: '#5aa9ff', radius: 0.36, damageMultiplier: 1, trail: 'magic' },
    tier: 'boss',
    staggerResistance: 0.6,
    knockbackResistance: 0.7,
  },
  demon: {
    hp: 45,
    poise: 55,
    damage: 12,
    speed: 1.7,
    size: 1.7,
    staggerResistance: 0.4,
    knockbackResistance: 0.5,
  },
  yeti: {
    size: 1.9,
    hp: 50,
    poise: 60,
    damage: 12,
    speed: 1.4,
    hitboxScale: 1.35,
    staggerResistance: 0.3,
    knockbackResistance: 0.4,
  },
  'cute-yeti': {
    size: 1.9,
    hp: 50,
    poise: 60,
    damage: 12,
    speed: 1.4,
    hitboxScale: 1.35,
    staggerResistance: 0.3,
    knockbackResistance: 0.4,
  },
  'yeti-head': {
    size: 1.2,
    hp: 30,
    poise: 35,
    damage: 10,
    speed: 1.5,
    hitboxScale: 1.1,
    staggerResistance: 0.2,
    knockbackResistance: 0.2,
  },
  skeleton: {
    size: 1.4,
    hp: 20,
    poise: 25,
    damage: 7,
    speed: 1.5,
    hitboxScale: 1.2,
  },
  'skeleton-headless': {
    size: 1.45,
    hp: 22,
    poise: 20,
    damage: 8,
    speed: 1.6,
    hitboxScale: 1.2,
  },
  'zombie-blue': {
    size: 1.5,
    hp: 30,
    poise: 30,
    damage: 8,
    speed: 1.2,
    hitboxScale: 1.2,
  },
  'zombie-green': {
    size: 1.4,
    hp: 25,
    poise: 25,
    damage: 7,
    speed: 1.35,
    hitboxScale: 1.2,
  },
  'zombie-half': {
    size: 1,
    hp: 14,
    poise: 10,
    damage: 5,
    speed: 1.6,
    hitboxScale: 1.3,
  },
}

/**
 * Some model packs are authored at a larger scale than the silhouette they are
 * meant to read at. These categories are shrunk so their world size (and
 * collider) matches how small they look on screen.
 */
const CATEGORY_SIZE_SCALE: Record<string, number> = {
  cute: 0.8,
  head: 0.8,
}

/** Cute models that should keep their authored size (large landmarks). */
const SIZE_SCALE_EXCEPTIONS = new Set(['cute-tree'])

const toId = (file: string) =>
  file
    .replace(/_/g, '-')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()

const toName = (file: string) =>
  file
    .replace(/[-_]/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())

const generated = MONSTER_FILES.map(({ path }): MonsterDefinition => {
  const category = path.split('/')[0]
  const file = (path.split('/').pop() ?? path).replace(/\.[^.]+$/, '')
  let id = toId(file)
  let name = toName(file)

  if (category === 'flying') {
    if (!id.startsWith('flying-')) {
      id = `flying-${id}`
    }

    if (!name.toLowerCase().startsWith('flying')) {
      name = `Flying ${name}`
    }
  } else if (category === 'head') {
    id = 'yeti-head'
    name = 'Yeti Head'
  }

  const definition: MonsterDefinition = {
    id,
    name,
    modelPath: `./assets/monsters/${path}`,
    animations: MONSTER_ANIMATIONS,
    size: 1.4,
    hp: 25,
    poise: 30,
    damage: 8,
    speed: 1.5,
    hitboxScale: 1.2,
    behavior: 'chaser',
    stationary: false,
    tier: 'normal',
    staggerResistance: 0,
    knockbackResistance: 0,
    ...OVERRIDES[id],
  }

  const scale = SIZE_SCALE_EXCEPTIONS.has(id) ? 1 : (CATEGORY_SIZE_SCALE[category] ?? 1)

  return scale === 1 ? definition : { ...definition, size: definition.size * scale }
})

const HUMANOID_MONSTERS: MonsterDefinition[] = [
  {
    id: 'humanoid-adventurer',
    name: 'Humanoid Adventurer',
    modelPath: './assets/characters/men/adventurer.gltf',
    modelPaths: ['./assets/characters/men/adventurer.gltf', './assets/characters/women/adventurer.gltf'],
    animations: HUMANOID_MELEE_ANIMATIONS,
    size: 1.8,
    hp: 42,
    poise: 38,
    damage: 10,
    speed: 1.65,
    hitboxScale: 1.1,
    behavior: 'chaser',
    weaponId: 'sword',
    playerClass: 'adventurer',
    tier: 'normal',
    staggerResistance: 0.15,
    knockbackResistance: 0.1,
  },
  {
    id: 'humanoid-warrior',
    name: 'Humanoid Warrior',
    modelPath: './assets/characters/men/king.gltf',
    modelPaths: ['./assets/characters/men/king.gltf', './assets/characters/women/soldier.gltf'],
    animations: HUMANOID_MELEE_ANIMATIONS,
    size: 1.95,
    hp: 55,
    poise: 50,
    damage: 9,
    speed: 1.45,
    hitboxScale: 1.2,
    behavior: 'chaser',
    weaponId: 'axe',
    playerClass: 'warrior',
    tier: 'normal',
    staggerResistance: 0.3,
    knockbackResistance: 0.35,
  },
  {
    id: 'humanoid-rogue',
    name: 'Humanoid Rogue',
    modelPath: './assets/characters/men/punk.gltf',
    modelPaths: ['./assets/characters/men/punk.gltf', './assets/characters/women/punk.gltf'],
    animations: HUMANOID_MELEE_ANIMATIONS,
    size: 1.8,
    hp: 38,
    poise: 36,
    damage: 12,
    speed: 1.7,
    hitboxScale: 1.15,
    behavior: 'chaser',
    weaponId: 'dagger',
    playerClass: 'rogue',
    tier: 'normal',
    staggerResistance: 0.15,
    knockbackResistance: 0.1,
  },
  {
    id: 'humanoid-archer',
    name: 'Humanoid Archer',
    modelPath: './assets/characters/women/medieval.gltf',
    modelPaths: ['./assets/characters/men/casual-hoodie.gltf', './assets/characters/women/medieval.gltf'],
    animations: HUMANOID_RANGED_ANIMATIONS,
    size: 1.8,
    hp: 30,
    poise: 28,
    damage: 7,
    speed: 1.45,
    hitboxScale: 1.05,
    behavior: 'ranged',
    preferredRange: 7,
    weaponId: 'bow',
    playerClass: 'archer',
    tier: 'normal',
    staggerResistance: 0.1,
    knockbackResistance: 0.1,
  },
  {
    id: 'humanoid-mage',
    name: 'Humanoid Mage',
    modelPath: './assets/characters/women/witch.gltf',
    modelPaths: ['./assets/characters/men/suit.gltf', './assets/characters/women/witch.gltf'],
    animations: HUMANOID_RANGED_ANIMATIONS,
    size: 1.8,
    hp: 28,
    poise: 26,
    damage: 8,
    speed: 1.35,
    hitboxScale: 1.05,
    behavior: 'ranged',
    preferredRange: 6.5,
    weaponId: 'staff',
    playerClass: 'mage',
    tier: 'normal',
    staggerResistance: 0.1,
    knockbackResistance: 0.1,
  },
  {
    id: 'humanoid-worker',
    name: 'Humanoid Worker',
    modelPath: './assets/characters/men/worker.gltf',
    modelPaths: ['./assets/characters/men/worker.gltf', './assets/characters/women/worker.gltf'],
    animations: HUMANOID_RANGED_ANIMATIONS,
    size: 1.8,
    hp: 32,
    poise: 30,
    damage: 8,
    speed: 1.55,
    hitboxScale: 1.05,
    behavior: 'ranged',
    preferredRange: 7,
    weaponId: 'gun',
    playerClass: 'worker',
    tier: 'normal',
    staggerResistance: 0.1,
    knockbackResistance: 0.1,
  },
  {
    id: 'humanoid-astronaut',
    name: 'Humanoid Astronaut',
    modelPath: './assets/characters/women/scifi.gltf',
    modelPaths: ['./assets/characters/men/spacesuit.gltf', './assets/characters/women/scifi.gltf'],
    animations: HUMANOID_RANGED_ANIMATIONS,
    size: 1.85,
    hp: 46,
    poise: 42,
    damage: 5,
    speed: 1.5,
    hitboxScale: 1.1,
    behavior: 'ranged',
    preferredRange: 6.5,
    weaponId: 'shotgun',
    playerClass: 'astronaut',
    tier: 'normal',
    staggerResistance: 0.15,
    knockbackResistance: 0.15,
  },
  {
    id: 'humanoid-soldier',
    name: 'Humanoid Soldier',
    modelPath: './assets/characters/men/swat.gltf',
    modelPaths: ['./assets/characters/men/swat.gltf', './assets/characters/women/soldier.gltf'],
    animations: HUMANOID_RANGED_ANIMATIONS,
    size: 1.85,
    hp: 42,
    poise: 40,
    damage: 8,
    speed: 1.6,
    hitboxScale: 1.1,
    behavior: 'ranged',
    preferredRange: 7.5,
    weaponId: 'smg',
    playerClass: 'soldier',
    tier: 'normal',
    staggerResistance: 0.15,
    knockbackResistance: 0.1,
  },
]

export const MONSTERS: Record<string, MonsterDefinition> = Object.fromEntries(
  [...generated, ...HUMANOID_MONSTERS].map((monster) => [monster.id, monster]),
)

export function getMonster(id: string): MonsterDefinition {
  const monster = MONSTERS[id]

  if (!monster) {
    throw new Error(`Unknown monster "${id}" — add its model to src/enemies/monsters.ts`)
  }

  return monster
}

export function getMonsterIds(): string[] {
  return Object.keys(MONSTERS)
}
