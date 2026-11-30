import { getModelType } from './models'
import type { LevelData, ModelAnchor } from './types'

export interface PlacedTile {
  type: string
  /** World size of the model. */
  size: number
  /** Grid cell. */
  x: number
  y: number
  z: number
  worldX: number
  worldY: number
  worldZ: number
  /** Rotation around the vertical axis, in degrees. */
  rotation: number
}

export interface PlacedEntity {
  type: string
  size: number
  anchor: ModelAnchor
  /** Grid cell. */
  x: number
  y: number
  z: number
  worldX: number
  worldY: number
  worldZ: number
  /** Rotation around the vertical axis, in degrees. */
  rotation: number
  /** Monster definition id for enemy entities. */
  monster?: string
  /** Optional enemy health override. */
  health?: number
}

export interface ParsedLevel {
  name: string
  tileSize: number
  background: string
  tiles: PlacedTile[]
  entities: PlacedEntity[]
  minX: number
  minY: number
  minZ: number
  maxX: number
  maxY: number
  maxZ: number
  width: number
  height: number
  depth: number
  centerX: number
  centerY: number
  centerZ: number
}

/**
 * Turns authored grid data into world-space placements.
 *
 * Cell `(x, y, z)` covers world `x * tileSize .. (x + 1) * tileSize` on each
 * axis. Tile models are centred in their cell; ground models rest on the cell
 * floor; centre models sit at the cell centre.
 */
export function parseLevel(data: LevelData): ParsedLevel {
  const tileSize = data.tileSize && data.tileSize > 0 ? data.tileSize : 1
  const tiles: PlacedTile[] = []
  const entities: PlacedEntity[] = []
  const occupied = new Set<string>()
  const rotationOf = (value: number | undefined) => {
    const snapped = Math.round((value ?? 0) / 90) * 90
    return ((snapped % 360) + 360) % 360
  }

  // Tiles and rects both expand into individual cells. The first entry to
  // claim a cell wins, so overlapping rects never produce duplicate models.
  const addTile = (x: number, y: number, z: number, type: string, rotation = 0) => {
    const key = `${x},${y},${z}`

    if (occupied.has(key)) {
      return
    }

    occupied.add(key)
    const model = getModelType(type)
    tiles.push({
      type,
      size: tileSize * model.size,
      x,
      y,
      z,
      worldX: x * tileSize + tileSize / 2,
      worldY: y * tileSize + tileSize / 2,
      worldZ: z * tileSize + tileSize / 2,
      rotation: rotationOf(rotation),
    })
  }

  for (const rect of data.rects ?? []) {
    const z0 = rect.z ?? 0
    const depth = Math.max(1, rect.d ?? 1)
    const rotation = rotationOf(rect.rotation)

    for (let z = z0; z < z0 + depth; z += 1) {
      for (let y = rect.y; y < rect.y + rect.h; y += 1) {
        for (let x = rect.x; x < rect.x + rect.w; x += 1) {
          addTile(x, y, z, rect.type, rotation)
        }
      }
    }
  }

  for (const tile of data.tiles ?? []) {
    addTile(tile.x, tile.y, tile.z ?? 0, tile.type, tile.rotation)
  }

  for (const raw of data.entities ?? []) {
    const model = getModelType(raw.type)
    const baseSize = model.anchor === 'tile' ? tileSize * model.size : model.size
    const size = raw.size ?? baseSize
    const worldX = raw.x * tileSize + tileSize / 2
    const worldY = model.anchor === 'ground' ? raw.y * tileSize : raw.y * tileSize + tileSize / 2
    const worldZ = (raw.z ?? 0) * tileSize + tileSize / 2

    entities.push({
      type: raw.type,
      size,
      anchor: model.anchor,
      x: raw.x,
      y: raw.y,
      z: raw.z ?? 0,
      worldX,
      worldY,
      worldZ,
      rotation: rotationOf(raw.rotation),
      monster: raw.monster,
      health: raw.health,
    })
  }

  // Bounds across everything placed, used by the scene to frame the camera.
  let minX = Infinity
  let minY = Infinity
  let minZ = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let maxZ = -Infinity

  const grow = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    minX = Math.min(minX, x0)
    minY = Math.min(minY, y0)
    minZ = Math.min(minZ, z0)
    maxX = Math.max(maxX, x1)
    maxY = Math.max(maxY, y1)
    maxZ = Math.max(maxZ, z1)
  }

  for (const tile of tiles) {
    const half = tile.size / 2
    grow(
      tile.worldX - half,
      tile.worldY - half,
      tile.worldZ - half,
      tile.worldX + half,
      tile.worldY + half,
      tile.worldZ + half,
    )
  }

  for (const entity of entities) {
    if (entity.anchor === 'ground') {
      grow(
        entity.worldX - entity.size / 2,
        entity.worldY,
        entity.worldZ - entity.size / 2,
        entity.worldX + entity.size / 2,
        entity.worldY + entity.size,
        entity.worldZ + entity.size / 2,
      )
    } else {
      grow(
        entity.worldX - entity.size / 2,
        entity.worldY - entity.size / 2,
        entity.worldZ - entity.size / 2,
        entity.worldX + entity.size / 2,
        entity.worldY + entity.size / 2,
        entity.worldZ + entity.size / 2,
      )
    }
  }

  if (!Number.isFinite(minX)) {
    minX = 0
    minY = 0
    minZ = 0
    maxX = tileSize
    maxY = tileSize
    maxZ = tileSize
  }

  return {
    name: data.name ?? 'Arena',
    tileSize,
    background: data.background ?? '#0d1118',
    tiles,
    entities,
    minX,
    minY,
    minZ,
    maxX,
    maxY,
    maxZ,
    width: maxX - minX,
    height: maxY - minY,
    depth: maxZ - minZ,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
    centerZ: (minZ + maxZ) / 2,
  }
}
