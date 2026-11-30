import type { ArenaConfig } from './types'
import type { LevelData, RectData, TileData, EntityData } from '../levels/types'
import { LEVEL_FORMAT, LEVEL_VERSION } from '../levels/types'
import { createDungeonMask } from './dungeon'

/**
 * Expands a hand-authored arena config into the grid data the 3D scene builds.
 *
 * Accent geometry is emitted before the base floor/walls because the level
 * parser lets the first claim on a cell win. That keeps the layout cheap: the
 * floor and walls stay big rectangles while brick patterns replace only the
 * cells they cover.
 */
export function buildArena(arena: ArenaConfig): LevelData {
  if (arena.layout) {
    return buildProceduralArena(arena)
  }

  const rects: RectData[] = []
  const tiles: TileData[] = []
  const entities: EntityData[] = []

  const insideX = arena.width - 4
  const insideZ = arena.depth - 4
  const midX = Math.floor(arena.width / 2)
  const midZ = Math.floor(arena.depth / 2)

  // Floor accents.
  if (arena.pattern === 'border') {
    accentRect(rects, 1, 1, insideX, 1, arena.accent)
    accentRect(rects, 1, arena.depth - 2, insideX, 1, arena.accent)
    accentRect(rects, 1, 2, 1, insideZ - 2, arena.accent)
    accentRect(rects, arena.width - 2, 2, 1, insideZ - 2, arena.accent)
  } else if (arena.pattern === 'runner') {
    accentRect(rects, 2, midZ - 1, arena.width - 4, 2, arena.accent)
  } else if (arena.pattern === 'checker') {
    for (let x = 2; x < arena.width - 3; x += 4) {
      for (let z = 2; z < arena.depth - 3; z += 4) {
        accentRect(rects, x, z, 2, 2, arena.accent)
      }
    }
  } else if (arena.pattern === 'cross') {
    accentRect(rects, 2, midZ - 1, arena.width - 4, 2, arena.accent)
    accentRect(rects, midX - 1, 2, 2, arena.depth - 4, arena.accent)
  }

  // Base floor.
  rects.push({ x: 0, y: 0, z: 0, w: arena.width, h: 1, d: arena.depth, type: arena.floor })

  // Brick pilasters on the walls, then the plain wall blocks around them.
  for (let x = 2; x < arena.width - 2; x += 3) {
    rects.push({ x, y: 1, z: 0, w: 1, h: arena.wallHeight, d: 1, type: arena.accent })
    rects.push({ x, y: 1, z: arena.depth - 1, w: 1, h: arena.wallHeight, d: 1, type: arena.accent })
  }

  for (let z = 2; z < arena.depth - 2; z += 3) {
    rects.push({ x: 0, y: 1, z, w: 1, h: arena.wallHeight, d: 1, type: arena.accent })
    rects.push({ x: arena.width - 1, y: 1, z, w: 1, h: arena.wallHeight, d: 1, type: arena.accent })
  }

  rects.push({ x: 0, y: 1, z: 0, w: arena.width, h: arena.wallHeight, d: 1, type: arena.wall })
  rects.push({ x: 0, y: 1, z: arena.depth - 1, w: arena.width, h: arena.wallHeight, d: 1, type: arena.wall })
  rects.push({ x: 0, y: 1, z: 1, w: 1, h: arena.wallHeight, d: arena.depth - 2, type: arena.wall })
  rects.push({
    x: arena.width - 1,
    y: 1,
    z: 1,
    w: 1,
    h: arena.wallHeight,
    d: arena.depth - 2,
    type: arena.wall,
  })

  // Columns and their caps.
  for (const column of arena.columns) {
    rects.push({
      x: column.x,
      y: 1,
      z: column.z,
      w: 1,
      h: column.height,
      d: 1,
      type: column.type ?? arena.accent,
    })

    if (column.cap) {
      rects.push({ x: column.x, y: 1 + column.height, z: column.z, w: 1, h: 1, d: 1, type: column.cap })
    }
  }

  // Wider structures: pillars, low walls, L-shapes and raised blocks.
  for (const obstacle of arena.structures ?? []) {
    rects.push({
      x: obstacle.x,
      y: 1,
      z: obstacle.z,
      w: obstacle.width,
      h: obstacle.height,
      d: obstacle.depth,
      type: obstacle.type ?? arena.accent,
    })

    if (obstacle.cap) {
      rects.push({
        x: obstacle.x,
        y: 1 + obstacle.height,
        z: obstacle.z,
        w: obstacle.width,
        h: 1,
        d: obstacle.depth,
        type: obstacle.cap,
      })
    }
  }

  // The player stands on the floor (y = 1). Enemies are spawned in waves by
  // ArenaScene from the arena's enemy pool.
  const spawn = arena.spawn ?? { x: midX, z: arena.depth - 3 }
  entities.push({ type: 'player', x: spawn.x, y: 1, z: spawn.z })

  return {
    format: LEVEL_FORMAT,
    version: LEVEL_VERSION,
    name: arena.name,
    tileSize: 1,
    background: arena.background,
    rects,
    tiles,
    entities,
  }
}

function buildProceduralArena(arena: ArenaConfig): LevelData {
  const rects: RectData[] = []
  const tiles: TileData[] = []
  const entities: EntityData[] = []
  const mask = createDungeonMask(arena.width, arena.depth, arena.layout!.shape)
  const key = (x: number, z: number) => `${x},${z}`
  const has = (x: number, z: number) => mask.has(key(x, z))
  const boundary = new Set<string>()

  for (const cell of mask) {
    const [x, z] = cell.split(',').map(Number)

    if (
      x <= 1 ||
      x >= arena.width - 2 ||
      z <= 1 ||
      z >= arena.depth - 2 ||
      !has(x - 1, z) ||
      !has(x + 1, z) ||
      !has(x, z - 1) ||
      !has(x, z + 1)
    ) {
      boundary.add(cell)
    }
  }

  // Floor runs. Cells along the carved outline use the accent tile.
  for (let z = 1; z < arena.depth - 1; z += 1) {
    let x = 1

    while (x < arena.width - 1) {
      if (!has(x, z)) {
        x += 1
        continue
      }

      const type = boundary.has(key(x, z)) ? arena.accent : arena.floor
      let end = x + 1

      while (end < arena.width - 1 && has(end, z)) {
        const nextType = boundary.has(key(end, z)) ? arena.accent : arena.floor

        if (nextType !== type) {
          break
        }

        end += 1
      }

      rects.push({ x, y: 0, z, w: end - x, h: 1, d: 1, type })
      x = end
    }
  }

  // Enclose the carved floor with a one-cell-thick wall skin. Filling every
  // void cell would create thousands of extra block meshes; the walls only need
  // to exist where the player can actually see or touch them.
  const wallCells = new Set<string>()

  for (const cell of mask) {
    const [x, z] = cell.split(',').map(Number)

    for (const [dx, dz] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      const wallX = x + dx
      const wallZ = z + dz

      if (wallX >= 0 && wallX < arena.width && wallZ >= 0 && wallZ < arena.depth && !has(wallX, wallZ)) {
        wallCells.add(key(wallX, wallZ))
      }
    }
  }

  for (let z = 0; z < arena.depth; z += 1) {
    let x = 0

    while (x < arena.width) {
      if (!wallCells.has(key(x, z))) {
        x += 1
        continue
      }

      let end = x + 1

      while (end < arena.width && wallCells.has(key(end, z))) {
        end += 1
      }

      rects.push({
        x,
        y: 1,
        z,
        w: end - x,
        h: arena.wallHeight,
        d: 1,
        type: arena.wall,
      })
      x = end
    }
  }

  // The wall skin includes the map border, so floor cells touching x=1 or z=1
  // still get a visible wall at x=0 or z=0. No extra rectangular outer shell is
  // needed: the skin follows the carved circle/corridor/cross shape.

  for (const column of arena.columns) {
    if (!has(column.x, column.z)) {
      continue
    }

    rects.push({
      x: column.x,
      y: 1,
      z: column.z,
      w: 1,
      h: column.height,
      d: 1,
      type: column.type ?? arena.accent,
    })

    if (column.cap) {
      rects.push({ x: column.x, y: 1 + column.height, z: column.z, w: 1, h: 1, d: 1, type: column.cap })
    }
  }

  for (const structure of arena.structures ?? []) {
    let fits = true

    for (let x = structure.x; x < structure.x + structure.width && fits; x += 1) {
      for (let z = structure.z; z < structure.z + structure.depth; z += 1) {
        if (!has(x, z)) {
          fits = false
          break
        }
      }
    }

    if (!fits) {
      continue
    }

    rects.push({
      x: structure.x,
      y: 1,
      z: structure.z,
      w: structure.width,
      h: structure.height,
      d: structure.depth,
      type: structure.type ?? arena.accent,
    })

    if (structure.cap) {
      rects.push({
        x: structure.x,
        y: 1 + structure.height,
        z: structure.z,
        w: structure.width,
        h: 1,
        d: structure.depth,
        type: structure.cap,
      })
    }
  }

  let spawn = arena.spawn ?? { x: Math.floor(arena.width / 2), z: arena.depth - 3 }

  if (!has(spawn.x, spawn.z)) {
    const midX = Math.floor(arena.width / 2)
    const midZ = Math.floor(arena.depth / 2)

    for (let radius = 0; radius < Math.max(arena.width, arena.depth); radius += 1) {
      let found = false

      for (let x = midX - radius; x <= midX + radius && !found; x += 1) {
        for (let z = midZ - radius; z <= midZ + radius; z += 1) {
          if (has(x, z)) {
            spawn = { x, z }
            found = true
            break
          }
        }
      }

      if (found) {
        break
      }
    }
  }

  entities.push({ type: 'player', x: spawn.x, y: 1, z: spawn.z })

  return {
    format: LEVEL_FORMAT,
    version: LEVEL_VERSION,
    name: arena.name,
    tileSize: 1,
    background: arena.background,
    rects,
    tiles,
    entities,
  }
}

function accentRect(rects: RectData[], x: number, z: number, w: number, d: number, type: string) {
  rects.push({ x, y: 0, z, w, h: 1, d, type })
}
