export type PropBehavior = 'static' | 'destructible' | 'movable' | 'decor' | 'container' | 'rack' | 'coin-pile'

export interface PropDefinition {
  id: string
  name: string
  modelPath: string
  /** World units for the model's largest dimension. */
  size: number
  /** Approximate world height, used for hit tests. */
  height: number
  /** Grid footprint in cells. */
  width: number
  depth: number
  behavior: PropBehavior
  /** Health for destructible props. */
  hp?: number
  /** Extra melee/projectile hit radius for chunky props. Defaults to 1. */
  hitboxScale?: number
}

export interface PropPlacement {
  prop: string
  x: number
  z: number
  /** Visual rotation in degrees. */
  rotation?: number
}

export type PropPlacementStyle = 'random' | 'near-wall' | 'cluster'

export interface PropRule {
  ids: string[]
  count: number
  placement: PropPlacementStyle
}
