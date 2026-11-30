import type { GameScene3D } from '../scenes/GameScene3D'
import type { ModelEntity } from '../entities/ModelEntity'
import { BlockEntity } from '../entities/BlockEntity'
import { BrickEntity } from '../entities/BrickEntity'
import { EnemyBase } from '../entities/EnemyBase'
import { PlayerBase } from '../entities/PlayerBase'
import type { ModelAnchor, ModelKind } from './types'

/** The static side of an entity class, as used by the arena builder. */
export interface EntityClass {
  prepare(): Promise<unknown>
  spawn(scene: GameScene3D): ModelEntity
}

export interface ModelType {
  entity: EntityClass
  /** World size for ground/center models, or a multiplier of `tileSize` for tile models. */
  size: number
  anchor: ModelAnchor
  kind: ModelKind
}

/**
 * Every type an arena can place. Add an entry here (and a spawn to an arena
 * config) to make an object type usable.
 */
export const MODEL_TYPES: Record<string, ModelType> = {
  block: { entity: BlockEntity, size: 1, anchor: 'tile', kind: 'static' },
  brick: { entity: BrickEntity, size: 1, anchor: 'tile', kind: 'static' },
  enemy: { entity: EnemyBase, size: 1.4, anchor: 'ground', kind: 'enemy' },
  player: { entity: PlayerBase, size: 1.8, anchor: 'ground', kind: 'player' },
}

export function getModelType(type: string): ModelType {
  const model = MODEL_TYPES[type]

  if (!model) {
    throw new Error(`Unknown arena type "${type}" — add it to src/levels/models.ts`)
  }

  return model
}

/** True when a tile type blocks movement. */
export function isSolidType(type: string): boolean {
  return getModelType(type).anchor === 'tile'
}
