import { ARENAS, MERCHANT_ARENA, SKY_ARENAS } from './configs'
import { createRng, randomInt } from './random'
import type { ArenaConfig, EnemySpawn } from './types'
import { getMonsterIds } from '../enemies/monsters'
import { createDungeonMask, generateDungeonObstacles, pickDungeonShape } from './dungeon'
import { levelTypeForStreak, streakForArena, type LevelType } from './levelTypes'

// Balance reference: BALANCE.md — enemy count, wave pacing and merchant spacing.
let startingLevelType: LevelType | undefined

function shuffled<T>(values: readonly T[], rng: () => number) {
  const pool = [...values]

  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1))
    ;[pool[index], pool[swap]] = [pool[swap], pool[index]]
  }

  return pool
}

/** The menu's starting-arena choice also sets the first streak's type. */
export function setStartingLevelType(type: LevelType | undefined) {
  startingLevelType = type
}

/**
 * Merchant stops are chosen in advance, with a fresh 3-5 arena gap between
 * each one. The first stop can be arena 3, 4 or 5.
 */
export function isMerchantArena(seed: number, index: number): boolean {
  if (index < 2) {
    return false
  }

  if (index === 2) {
    return true
  }

  let next = 2
  let step = 0

  while (true) {
    const rng = createRng(seed ^ Math.imul(step + 1, 0x27d4eb2d))
    next += 3 + Math.floor(rng() * 3)
    step += 1

    if (next === index) {
      return true
    }

    if (next > index) {
      return false
    }
  }
}

/**
 * Builds the arena for a given depth. Templates and monster types are shuffled
 * in cycles, so the order varies by seed but stays stable for the run. Each
 * arena uses one or two monster types, and the cycle eventually covers every
 * monster in the registry. There is no final arena.
 */
export function createRunArena(seed: number, index: number): ArenaConfig {
  const streak = streakForArena(index, (candidate) => isMerchantArena(seed, candidate))
  const levelType = levelTypeForStreak(seed, streak, startingLevelType)

  if (isMerchantArena(seed, index)) {
    // Merchant stops are safe outdoor ground; sky and dungeon streaks fall back
    // to the verdant palette for the shop.
    return {
      ...MERCHANT_ARENA,
      id: `${MERCHANT_ARENA.id}-${index + 1}`,
      outdoor: true,
      theme: levelType === 'infernal' ? 'infernal' : 'verdant',
      enemies: [],
      maxAlive: 0,
    }
  }

  const templates = levelType === 'sky' ? SKY_ARENAS : levelType === 'city' ? CITY_ARENAS : ARENAS
  const cycle = Math.floor(index / templates.length)
  const position = index % templates.length
  const templateRng = createRng(seed ^ Math.imul(cycle + 1, 0x9e3779b9))
  const pool = shuffled(templates, templateRng)
  const template = pool[position]
  const outdoor = levelType !== 'dungeon' && levelType !== 'city'
  const bowlArena = levelType === 'verdant' || levelType === 'infernal'
  const typeRng = createRng(seed ^ 0x517cc1b7)
  const monsterTypes = getMonsterIds()

  for (let swapIndex = monsterTypes.length - 1; swapIndex > 0; swapIndex -= 1) {
    const swap = Math.floor(typeRng() * (swapIndex + 1))
    ;[monsterTypes[swapIndex], monsterTypes[swap]] = [monsterTypes[swap], monsterTypes[swapIndex]]
  }

  let combatIndex = 0

  for (let previous = 0; previous < index; previous += 1) {
    if (!isMerchantArena(seed, previous)) {
      combatIndex += 1
    }
  }

  const first = monsterTypes[(combatIndex * 2) % monsterTypes.length]
  const second = monsterTypes[(combatIndex * 2 + 1) % monsterTypes.length]
  // Start light and add bodies steadily; waves split this total below.
  const targetCount = Math.min(14, 3 + Math.floor(index * 0.7))
  const layoutRng = createRng(seed ^ Math.imul(index + 1, 0x85ebca6b))
  const width = template.width + (bowlArena ? randomInt(layoutRng, 12, 18) : randomInt(layoutRng, 4, 10))
  const depth = template.depth + (bowlArena ? randomInt(layoutRng, 16, 22) : randomInt(layoutRng, 8, 14))
  const cameraMargin = 11
  const spawn = { x: Math.round(width / 2), z: depth - cameraMargin }
  const shape = pickDungeonShape(combatIndex, seed)
  const layoutSeed = (seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0
  const mask = createDungeonMask(width, depth, shape)
  const { structures, columns } = generateDungeonObstacles(shape, width, depth, mask, spawn, layoutSeed)
  const blocked = new Set<string>()

  for (const column of columns) {
    blocked.add(`${column.x},${column.z}`)
  }

  for (const structure of structures) {
    for (let x = structure.x; x < structure.x + structure.width; x += 1) {
      for (let z = structure.z; z < structure.z + structure.depth; z += 1) {
        blocked.add(`${x},${z}`)
      }
    }
  }

  if (levelType === 'city') {
    for (const structure of template.structures ?? []) {
      for (let x = structure.x; x < structure.x + structure.width; x += 1) {
        for (let z = structure.z; z < structure.z + structure.depth; z += 1) {
          blocked.add(`${x},${z}`)
        }
      }
    }
  }

  const propScale = Math.max(1, (width * depth) / (26 * 23))
  const propRules = template.propRules?.map((rule) => ({
    ...rule,
    count: Math.max(1, Math.ceil(rule.count * propScale)),
  }))
  const enemyRng = createRng(seed ^ Math.imul(index + 1, 0xc2b2ae35))
  const candidates = [...mask]
    .map((cell) => {
      const [x, z] = cell.split(',').map(Number)
      return { x, z }
    })
    .filter(({ x, z }) => z < spawn.z - 2 && Math.hypot(x - spawn.x, z - spawn.z) > 4 && !blocked.has(`${x},${z}`))

  for (let swapIndex = candidates.length - 1; swapIndex > 0; swapIndex -= 1) {
    const swap = Math.floor(enemyRng() * (swapIndex + 1))
    ;[candidates[swapIndex], candidates[swap]] = [candidates[swap], candidates[swapIndex]]
  }

  const enemyCells = candidates.length ? candidates : [{ x: Math.floor(width / 2), z: 4 }]
  const enemies: EnemySpawn[] = Array.from({ length: targetCount }, (_, spawnIndex) => {
    const cell = enemyCells[spawnIndex % enemyCells.length]
    return {
      monster: spawnIndex % 3 === 2 ? second : first,
      x: cell.x,
      z: cell.z,
      rotation: randomInt(enemyRng, 0, 3) * 90,
    }
  })

  return {
    ...template,
    id: `${template.id}-${index + 1}`,
    outdoor,
    theme: levelType === 'city' ? 'city' : outdoor ? levelType : undefined,
    width,
    depth,
    spawn,
    exit: { x: spawn.x, z: 2 },
    layout: levelType === 'city' ? undefined : { shape, seed: layoutSeed },
    enemies,
    structures: levelType === 'city' ? (template.structures ?? []) : structures,
    columns: levelType === 'city' ? (template.columns ?? []) : columns,
    props: [],
    propRules,
    maxAlive: Math.min(8, (template.maxAlive ?? 3) + Math.floor(index / 2)),
  }
}

/** Open city blocks framed by skyscrapers built from oversized brick stacks. */
const CITY_ARENAS: ArenaConfig[] = [
  {
    id: 'brick-metropolis',
    name: 'Brick Metropolis',
    theme: 'city',
    background: '#8399aa',
    width: 32,
    depth: 28,
    wallHeight: 3,
    floor: 'block',
    wall: 'brick',
    accent: 'brick',
    pattern: 'plain',
    columns: [],
    structures: [
      { x: 2, z: 3, width: 5, depth: 5, height: 14, type: 'brick', cap: 'brick' },
      { x: 25, z: 3, width: 5, depth: 5, height: 18, type: 'brick', cap: 'brick' },
      { x: 2, z: 19, width: 6, depth: 6, height: 20, type: 'brick', cap: 'brick' },
      { x: 24, z: 19, width: 6, depth: 6, height: 13, type: 'brick', cap: 'brick' },
      { x: 12, z: 3, width: 7, depth: 4, height: 10, type: 'brick', cap: 'brick' },
      { x: 12, z: 21, width: 7, depth: 4, height: 16, type: 'brick', cap: 'brick' },
    ],
    enemies: [],
    maxAlive: 4,
    propRules: [],
    spawn: { x: 16, z: 24 },
    exit: { x: 16, z: 2 },
  },
]
