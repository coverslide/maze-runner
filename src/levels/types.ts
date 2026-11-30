/** Where a model's origin sits relative to its tile cell. */
export type ModelAnchor = 'tile' | 'ground' | 'center'

/** Static entities are props; the player is controllable; enemies fight back. */
export type ModelKind = 'static' | 'player' | 'enemy'

/** Current on-disk arena format. */
export const LEVEL_FORMAT = 'mcguffins-quest-3d'
export const LEVEL_VERSION = 2

/**
 * A single grid cell.
 *
 * `x` grows right, `y` grows up and `z` grows away from the default camera.
 */
export interface TileData {
  x: number
  y: number
  type: string
  z?: number
  /** Rotation around the vertical axis, in degrees (multiples of 90). */
  rotation?: number
}

/** A box of solid cells, expanded into individual tiles when parsing. */
export interface RectData {
  x: number
  y: number
  w: number
  h: number
  type: string
  z?: number
  d?: number
  /** Rotation around the vertical axis, in degrees (multiples of 90). */
  rotation?: number
}

export interface EntityData {
  type: string
  x: number
  y: number
  z?: number
  /** Monster definition id when `type` is `enemy`. */
  monster?: string
  /** Optional world-size override. */
  size?: number
  /** Optional health override for enemy entities. */
  health?: number
  /** Rotation around the vertical axis, in degrees (multiples of 90). */
  rotation?: number
}

export interface LevelData {
  format?: string
  version?: number
  name?: string
  /** World units per grid cell. Defaults to 1. */
  tileSize?: number
  background?: string
  /** Individual cells, listed by grid coordinate. */
  tiles?: TileData[]
  /** Bulk solid boxes, expanded into cells. */
  rects?: RectData[]
  entities?: EntityData[]
}

/** Stable key for a grid cell. */
export function cellKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`
}
