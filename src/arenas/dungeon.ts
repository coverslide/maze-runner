import type { ColumnConfig, StructureConfig } from './types'
import { createRng, randomInt } from './random'

export type DungeonShape = 'rectangle' | 'circle' | 't' | 'l' | 'cross' | 'corridor'

export interface DungeonLayout {
  shape: DungeonShape
  seed: number
}

export const DUNGEON_SHAPES: DungeonShape[] = ['circle', 't', 'l', 'cross', 'corridor', 'rectangle']

const key = (x: number, z: number) => `${x},${z}`

/**
 * Builds the walkable-cell mask for a dungeon. Everything outside the mask is
 * filled with wall blocks by the arena builder, so each shape is carved out of
 * a solid rectangle while keeping the outer wall intact.
 */
export function createDungeonMask(width: number, depth: number, shape: DungeonShape): Set<string> {
  const cells = new Set<string>()
  const minX = 1
  const maxX = width - 2
  const minZ = 1
  const maxZ = depth - 2
  const midX = Math.floor(width / 2)
  const midZ = Math.floor(depth / 2)
  const spawnZ = Math.max(4, depth - 11)

  const add = (x: number, z: number) => {
    if (x < minX || x > maxX || z < minZ || z > maxZ) {
      return
    }

    cells.add(key(x, z))
  }

  const rect = (x: number, z: number, w: number, d: number) => {
    for (let cellX = x; cellX < x + w; cellX += 1) {
      for (let cellZ = z; cellZ < z + d; cellZ += 1) {
        add(cellX, cellZ)
      }
    }
  }

  const chamber = (x: number, z: number, radius: number) => {
    for (let cellX = x - radius; cellX <= x + radius; cellX += 1) {
      for (let cellZ = z - radius; cellZ <= z + radius; cellZ += 1) {
        if (Math.hypot(cellX - x, cellZ - z) <= radius + 0.35) {
          add(cellX, cellZ)
        }
      }
    }
  }

  const corridor = (x1: number, z1: number, x2: number, z2: number, halfWidth: number) => {
    if (x1 === x2) {
      const start = Math.min(z1, z2)
      const end = Math.max(z1, z2)
      rect(x1 - halfWidth, start, halfWidth * 2 + 1, end - start + 1)
    } else {
      const start = Math.min(x1, x2)
      const end = Math.max(x1, x2)
      rect(start, z1 - halfWidth, end - start + 1, halfWidth * 2 + 1)
    }
  }

  const connectSpawn = (toZ: number) => {
    chamber(midX, spawnZ, 3)
    // Keep a shallow chamber behind the spawn so the third-person camera has
    // room to sit without being pushed out of the wall.
    rect(midX - 3, spawnZ, 7, depth - spawnZ - 1)
    corridor(midX, spawnZ, midX, toZ, 3)
  }

  const connectExit = (fromZ: number) => {
    // A seven-wide, three-deep door alcove keeps the arch mesh and camera clear
    // of the carved wall skin and the generated prop reservations.
    rect(midX - 3, 1, 7, 3)
    corridor(midX, fromZ, midX, 1, 3)
  }

  switch (shape) {
    case 'circle': {
      const radius = Math.max(5, Math.min(width, depth) * 0.34)
      const centerX = midX
      const centerZ = midZ - 1
      for (let x = minX; x <= maxX; x += 1) {
        for (let z = minZ; z <= maxZ; z += 1) {
          if (Math.hypot(x - centerX, z - centerZ) <= radius) {
            add(x, z)
          }
        }
      }
      connectExit(centerZ)
      connectSpawn(centerZ)
      break
    }
    case 't': {
      const barDepth = Math.max(5, Math.floor(depth * 0.28))
      const stemWidth = Math.max(7, Math.floor(width * 0.28))
      rect(2, 2, width - 4, barDepth)
      rect(midX - Math.floor(stemWidth / 2), 2, stemWidth, depth - 5)
      connectSpawn(2 + barDepth)
      break
    }
    case 'l': {
      const arm = Math.max(6, Math.floor(Math.min(width, depth) * 0.32))
      rect(2, 2, arm, depth - 4)
      rect(2, depth - 2 - arm, width - 4, arm)
      // The L's vertical arm does not reach the north-centre exit, so bridge it.
      corridor(midX, 2, 2 + arm, 2, 3)
      connectExit(2)
      connectSpawn(depth - 2 - arm)
      break
    }
    case 'cross': {
      const bar = Math.max(7, Math.floor(Math.min(width, depth) * 0.28))
      rect(2, midZ - Math.floor(bar / 2), width - 4, bar)
      rect(midX - Math.floor(bar / 2), 2, bar, depth - 4)
      connectSpawn(midZ + Math.floor(bar / 2))
      break
    }
    case 'corridor': {
      const halfWidth = Math.max(3, Math.floor(Math.min(width, depth) * 0.12))
      rect(midX - halfWidth, 2, halfWidth * 2 + 1, depth - 4)
      const roomSize = Math.max(6, Math.floor(Math.min(width, depth) * 0.24))
      const roomGap = Math.max(4, Math.floor(depth * 0.14))

      for (let index = 0; index < 2; index += 1) {
        const roomZ = Math.min(depth - roomSize - 3, 7 + index * (roomSize + roomGap))
        const roomX = index % 2 === 0 ? 2 : width - 2 - roomSize
        rect(roomX, roomZ, roomSize, roomSize)
        corridor(
          midX,
          roomZ + Math.floor(roomSize / 2),
          roomX + Math.floor(roomSize / 2),
          roomZ + Math.floor(roomSize / 2),
          1,
        )
      }
      connectSpawn(2)
      break
    }
    case 'rectangle':
    default:
      rect(1, 1, width - 2, depth - 2)
      break
  }

  if (!cells.has(key(midX, spawnZ))) {
    connectSpawn(midZ)
  }

  if (!cells.has(key(midX, 1))) {
    connectExit(midZ)
  }

  return cells
}

/** Deterministic per-run shape pick that still varies arena by arena. */
export function pickDungeonShape(index: number, seed: number): DungeonShape {
  const cycle = Math.floor(index / DUNGEON_SHAPES.length)
  const rng = createRng(seed ^ Math.imul(cycle + 1, 0x9e3779b9))
  const pool = [...DUNGEON_SHAPES]

  for (let swapIndex = pool.length - 1; swapIndex > 0; swapIndex -= 1) {
    const swap = Math.floor(rng() * (swapIndex + 1))
    ;[pool[swapIndex], pool[swap]] = [pool[swap], pool[swapIndex]]
  }

  return pool[index % DUNGEON_SHAPES.length]
}

/**
 * Ordered obstacles for the carved floor. These are intentionally regular
 * (rings, lanes, symmetric blocks) but their positions and density vary with
 * the run seed.
 */
export function generateDungeonObstacles(
  shape: DungeonShape,
  width: number,
  depth: number,
  mask: Set<string>,
  spawn: { x: number; z: number },
  seed: number,
): { structures: StructureConfig[]; columns: ColumnConfig[] } {
  const rng = createRng(seed ^ 0xd1b54a35)
  const structures: StructureConfig[] = []
  const columns: ColumnConfig[] = []
  const occupied = new Set<string>()
  const key = (x: number, z: number) => `${x},${z}`
  const has = (x: number, z: number) => mask.has(key(x, z))
  const midX = Math.floor(width / 2)
  const midZ = Math.floor(depth / 2)
  const nearSpawn = (x: number, z: number, w = 1, d = 1) => Math.hypot(x + w / 2 - spawn.x, z + d / 2 - spawn.z) < 5
  const nearDoor = (x: number, z: number, w = 1) => z < 5 && Math.abs(x + w / 2 - width / 2) < 4 + w / 2

  const fits = (x: number, z: number, w: number, d: number) => {
    if (x < 1 || z < 1 || x + w > width - 1 || z + d > depth - 1) {
      return false
    }

    if (nearSpawn(x, z, w, d) || nearDoor(x, z, w)) {
      return false
    }

    for (let cellX = x; cellX < x + w; cellX += 1) {
      for (let cellZ = z; cellZ < z + d; cellZ += 1) {
        if (!has(cellX, cellZ)) {
          return false
        }
      }
    }

    return true
  }

  const addColumn = (x: number, z: number, height = 3) => {
    if (!fits(x, z, 1, 1)) {
      return
    }

    columns.push({ x, z, height, type: 'block', cap: 'brick' })
    occupied.add(key(x, z))
  }

  const addWall = (x: number, z: number, w: number, d: number, height = 2) => {
    if (!fits(x, z, w, d)) {
      return
    }

    structures.push({ x, z, width: w, depth: d, height, type: 'brick', cap: 'block' })

    for (let cellX = x; cellX < x + w; cellX += 1) {
      for (let cellZ = z; cellZ < z + d; cellZ += 1) {
        occupied.add(key(cellX, cellZ))
      }
    }
  }

  if (shape === 'circle') {
    const radius = Math.min(width, depth) * 0.34
    const ring = radius * (0.55 + rng() * 0.1)
    const count = 10 + Math.floor(rng() * 3) * 2

    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2
      addColumn(Math.round(midX + Math.cos(angle) * ring), Math.round(midZ - 1 + Math.sin(angle) * ring), 3)
    }

    addWall(midX - 2, midZ - 2, 4, 1, 1)
    addWall(midX - 1, midZ, 2, 2, 1)
  } else if (shape === 'corridor') {
    const halfWidth = Math.max(3, Math.floor(Math.min(width, depth) * 0.12))
    const laneX = [midX - halfWidth - 1, midX + halfWidth + 1]

    for (let z = 6; z < depth - 8; z += 8) {
      for (const x of laneX) {
        addWall(x, z, 1, 3, 1)
      }
    }

    for (let z = 8; z < depth - 8; z += 10) {
      addColumn(midX - halfWidth, z, 3)
      addColumn(midX + halfWidth, z + 3, 3)
    }
  } else if (shape === 't') {
    const barDepth = Math.max(5, Math.floor(depth * 0.28))
    const stemWidth = Math.max(7, Math.floor(width * 0.28))
    const leftWidth = Math.max(2, midX - Math.floor(stemWidth / 2) - 4)
    const rightWidth = Math.max(2, width - midX - Math.ceil(stemWidth / 2) - 4)

    addWall(3, 2 + Math.floor(barDepth / 2), leftWidth, 1, 1)
    addWall(midX + Math.ceil(stemWidth / 2) + 1, 2 + Math.floor(barDepth / 2), rightWidth, 1, 1)
    addWall(midX - Math.floor(stemWidth / 2) - 2, barDepth + 2, 1, 3, 2)
    addWall(midX + Math.ceil(stemWidth / 2) + 1, barDepth + 2, 1, 3, 2)
    addColumn(midX - Math.floor(stemWidth / 2), barDepth, 3)
    addColumn(midX + Math.ceil(stemWidth / 2), barDepth, 3)
  } else if (shape === 'l') {
    const arm = Math.max(6, Math.floor(Math.min(width, depth) * 0.32))
    addWall(arm + 2, 4, 1, Math.max(3, depth - arm - 8), 2)
    addWall(4, depth - arm - 4, Math.max(3, width - arm - 8), 1, 2)
    addColumn(arm, depth - arm, 3)
    addColumn(arm + 2, depth - arm - 3, 3)
  } else if (shape === 'cross') {
    const bar = Math.max(7, Math.floor(Math.min(width, depth) * 0.28))
    addWall(midX - 2, Math.max(3, midZ - bar - 4), 4, 1, 1)
    addWall(midX - 2, Math.min(depth - 5, midZ + bar + 3), 4, 1, 1)
    addWall(Math.max(3, midX - bar - 4), midZ - 2, 1, 4, 1)
    addWall(Math.min(width - 5, midX + bar + 3), midZ - 2, 1, 4, 1)
    addColumn(midX - 3, midZ - 3, 3)
    addColumn(midX + 3, midZ + 3, 3)
  } else {
    const spacing = 6 + randomInt(rng, 0, 2)

    for (let x = 4; x < width - 4; x += spacing) {
      for (let z = 5; z < depth - 8; z += spacing) {
        addColumn(x, z, 2 + randomInt(rng, 0, 1))
      }
    }
  }

  // Fill the rest of the playable shape with an orderly grid of pillars.
  const spacing = shape === 'circle' ? 9 : 7

  for (let x = 4; x < width - 4; x += spacing) {
    for (let z = 6; z < depth - 8; z += spacing) {
      if (!occupied.has(key(x, z))) {
        addColumn(x, z, 2 + randomInt(rng, 0, 1))
      }
    }
  }

  return { structures, columns }
}
