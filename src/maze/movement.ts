import type { Maze } from './generator'

export const CELL_SIZE = 5
export const WALL_THICKNESS = 0.7
export const PLAYER_RADIUS = 0.45

export interface Position2D {
  x: number
  z: number
}

const cellAt = (maze: Maze, position: Position2D) => {
  const column = Math.min(maze.columns - 1, Math.max(0, Math.floor((position.x + CELL_SIZE / 2) / CELL_SIZE)))
  const row = Math.min(maze.rows - 1, Math.max(0, Math.floor((position.z + CELL_SIZE / 2) / CELL_SIZE)))
  return { row, column, index: row * maze.columns + column }
}

function moveX(maze: Maze, position: Position2D, amount: number, radius: number, wallThickness: number) {
  if (!amount) return position.x
  const cell = cellAt(maze, position)
  const x = position.x + amount
  const cellData = maze.cells[cell.index]!
  const opening = cellData.passages.east
  const fitsOpening = Math.abs(position.z - cell.row * CELL_SIZE) + radius <= opening / 2
  if (amount > 0 && (cellData.walls.east || !fitsOpening)) {
    const wallNearEdge = (cell.column + 0.5) * CELL_SIZE - wallThickness / 2
    return Math.min(x, wallNearEdge - radius)
  }
  const westOpening = cellData.passages.west
  const fitsWestOpening = Math.abs(position.z - cell.row * CELL_SIZE) + radius <= westOpening / 2
  if (amount < 0 && (cellData.walls.west || !fitsWestOpening)) {
    const wallNearEdge = (cell.column - 0.5) * CELL_SIZE + wallThickness / 2
    return Math.max(x, wallNearEdge + radius)
  }
  return x
}

function moveZ(maze: Maze, position: Position2D, amount: number, radius: number, wallThickness: number) {
  if (!amount) return position.z
  const cell = cellAt(maze, position)
  const z = position.z + amount
  const cellData = maze.cells[cell.index]!
  const opening = cellData.passages.south
  const fitsOpening = Math.abs(position.x - cell.column * CELL_SIZE) + radius <= opening / 2
  if (amount > 0 && (cellData.walls.south || !fitsOpening)) {
    const wallNearEdge = (cell.row + 0.5) * CELL_SIZE - wallThickness / 2
    return Math.min(z, wallNearEdge - radius)
  }
  const northOpening = cellData.passages.north
  const fitsNorthOpening = Math.abs(position.x - cell.column * CELL_SIZE) + radius <= northOpening / 2
  if (amount < 0 && (cellData.walls.north || !fitsNorthOpening)) {
    const wallNearEdge = (cell.row - 0.5) * CELL_SIZE + wallThickness / 2
    return Math.max(z, wallNearEdge + radius)
  }
  return z
}

/** Move freely on two axes, stopping the player's circular body at closed walls. */
export function movePlayer(
  maze: Maze,
  position: Position2D,
  delta: Position2D,
  radius = PLAYER_RADIUS,
  wallThickness = WALL_THICKNESS,
): { position: Position2D; cell: number } {
  const next = { ...position }
  next.x = moveX(maze, next, delta.x, radius, wallThickness)
  next.z = moveZ(maze, next, delta.z, radius, wallThickness)
  const { index } = cellAt(maze, next)
  return { position: next, cell: index }
}
