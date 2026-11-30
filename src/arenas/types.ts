import type { PropPlacement, PropRule } from '../props/types'
import type { DungeonLayout } from './dungeon'

/** Tile models the arena builder can use. */
export type ArenaTile = 'block' | 'brick'

/** How the builder decorates the arena floor with the accent tile. */
export type FloorPattern = 'plain' | 'border' | 'runner' | 'checker' | 'cross'

export interface ColumnConfig {
  x: number
  z: number
  height: number
  type?: ArenaTile
  cap?: ArenaTile
}

/** A rectangular static obstacle, optionally with a one-cell cap layer. */
export interface StructureConfig {
  x: number
  z: number
  width: number
  depth: number
  height: number
  type?: ArenaTile
  cap?: ArenaTile
}

export interface EnemySpawn {
  /** Monster definition id, e.g. `ghost` or `demon`. */
  monster: string
  x: number
  z: number
  /** Facing/patrol angle in degrees. */
  rotation?: number
  /** Optional per-spawn health override. */
  health?: number
}

export type ArenaKind = 'combat' | 'merchant' | 'test'
/** Outdoor terrain palette and sky. */
export type ArenaTheme = 'verdant' | 'infernal' | 'sky' | 'city'

export interface ArenaConfig {
  id: string
  name: string
  /** Combat arenas clear when their enemies are dead; merchant arenas hold a table of wares. */
  kind?: ArenaKind
  /** Uses the open-air terrain instead of tile geometry. */
  outdoor?: boolean
  /** Palette for outdoor arenas. Defaults to verdant. */
  theme?: ArenaTheme
  background: string
  width: number
  depth: number
  wallHeight: number
  floor: ArenaTile
  wall: ArenaTile
  accent: ArenaTile
  pattern: FloorPattern
  columns: ColumnConfig[]
  structures?: StructureConfig[]
  enemies: EnemySpawn[]
  /** How many monsters may be alive at once. Undefined spawns the whole pool. */
  maxAlive?: number
  /** Hand-placed props. Rule-based props are added on top of these. */
  props?: PropPlacement[]
  /** Grid cell where the exit door appears. Defaults to the north wall centre. */
  exit?: { x: number; z: number }
  /** Rules used to generate a varied prop layout for each run. */
  propRules?: PropRule[]
  spawn?: { x: number; z: number }
  /** Procedural floor mask; when present the arena is carved into this shape. */
  layout?: DungeonLayout
}
