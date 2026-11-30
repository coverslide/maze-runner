import type { Maze } from './generator'
import { CELL_SIZE, type Position2D } from './movement'

const edges = [
  { wall: 'north' as const, row: -1, column: 0 },
  { wall: 'east' as const, row: 0, column: 1 },
  { wall: 'south' as const, row: 1, column: 0 },
  { wall: 'west' as const, row: 0, column: -1 },
]

export interface FogCells {
  visible: Set<number>
  newlyExplored: Set<number>
}

/** Find a radial, wall-obstructed reveal region and cells newly explored by it. */
export function calculateFogCells(
  maze: Maze,
  start: number,
  position: Position2D,
  radius = 5.5,
  softness = 2,
): FogCells {
  const pathLimit = radius + softness + CELL_SIZE
  const pathDistances = new Array<number>(maze.cells.length).fill(Number.POSITIVE_INFINITY)
  const queue = [start]
  pathDistances[start] = 0

  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor]!
    const cell = maze.cells[index]!
    const pathDistance = pathDistances[index]!
    for (const edge of edges) {
      if (cell.walls[edge.wall]) continue
      const row = cell.row + edge.row
      const column = cell.column + edge.column
      if (row < 0 || row >= maze.rows || column < 0 || column >= maze.columns) continue
      const next = row * maze.columns + column
      if (pathDistances[next]! <= pathDistance + CELL_SIZE) continue
      pathDistances[next] = pathDistance + CELL_SIZE
      if (pathDistances[next]! <= pathLimit) queue.push(next)
    }
  }

  const visible = new Set<number>()
  const newlyExplored = new Set<number>()
  for (let index = 0; index < pathDistances.length; index++) {
    const pathDistance = pathDistances[index]!
    if (!Number.isFinite(pathDistance)) continue
    const cell = maze.cells[index]!
    const radialDistance = Math.hypot(cell.column * CELL_SIZE - position.x, cell.row * CELL_SIZE - position.z)
    if (pathDistance <= pathLimit && radialDistance <= radius + softness + CELL_SIZE * 0.4) visible.add(index)
    if (pathDistance <= radius + CELL_SIZE * 0.4 && radialDistance <= radius) newlyExplored.add(index)
  }
  for (const index of [...visible]) {
    const cell = maze.cells[index]!
    for (const edge of edges) {
      const row = cell.row + edge.row
      const column = cell.column + edge.column
      if (row < 0 || row >= maze.rows || column < 0 || column >= maze.columns) continue
      const neighbor = row * maze.columns + column
      if (maze.cells[neighbor]!.blocked && cell.walls[edge.wall]) visible.add(neighbor)
    }
  }
  visible.add(start)
  newlyExplored.add(start)
  return { visible, newlyExplored }
}
