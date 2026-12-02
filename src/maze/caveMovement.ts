import { isCavePositionWalkable, type CaveFootprint } from './caveMap'
import { movePlayer, PLAYER_RADIUS, WALL_THICKNESS, type Position2D } from './movement'
import type { Maze } from './generator'

/** Apply collision-aware steps against both the grid links and carved cave boundary. */
export function moveCavePlayer(
  maze: Maze,
  footprint: CaveFootprint,
  position: Position2D,
  delta: Position2D,
  radius = PLAYER_RADIUS,
  wallThickness = WALL_THICKNESS,
) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(delta.x), Math.abs(delta.z)) / 0.12))
  const step = { x: delta.x / steps, z: delta.z / steps }
  let current = { ...position }
  let cell = movePlayer(maze, current, { x: 0, z: 0 }, radius, wallThickness).cell

  for (let index = 0; index < steps; index++) {
    const direct = movePlayer(maze, current, step, radius, wallThickness)
    if (isCavePositionWalkable(footprint, direct.position.x, direct.position.z, radius)) {
      current = direct.position
      cell = direct.cell
      continue
    }

    const slideX = movePlayer(maze, current, { x: step.x, z: 0 }, radius, wallThickness)
    if (isCavePositionWalkable(footprint, slideX.position.x, slideX.position.z, radius)) {
      current = slideX.position
      cell = slideX.cell
    }
    const slideZ = movePlayer(maze, current, { x: 0, z: step.z }, radius, wallThickness)
    if (isCavePositionWalkable(footprint, slideZ.position.x, slideZ.position.z, radius)) {
      current = slideZ.position
      cell = slideZ.cell
    }
  }

  return { position: current, cell }
}
