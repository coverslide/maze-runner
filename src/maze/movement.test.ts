import { describe, expect, it } from 'vitest'
import { generateMaze } from './generator'
import { CELL_SIZE, PLAYER_RADIUS, WALL_THICKNESS, movePlayer } from './movement'

const random = () => 0.37

describe('free maze movement', () => {
  it('moves smoothly through a carved corridor', () => {
    const maze = generateMaze(5, 5, 0, random)
    const index = maze.cells.findIndex(
      (cell) => !cell.walls.east && !maze.cells[indexOfEast(maze, cell.row, cell.column)]?.blocked,
    )
    const cell = maze.cells[index]!
    const start = { x: cell.column * CELL_SIZE, z: cell.row * CELL_SIZE }
    const moved = movePlayer(maze, start, { x: 0.2, z: 0.15 })
    expect(moved.position.x).toBeCloseTo(start.x + 0.2)
    expect(moved.position.z).toBeCloseTo(start.z + 0.15)
  })

  it('prevents the player body from squeezing through an undersized offset opening', () => {
    const maze = generateMaze(5, 5, 0, random)
    const row = 2
    const column = 2
    const cell = maze.cells[row * maze.columns + column]!
    const neighbor = maze.cells[row * maze.columns + column + 1]!
    cell.walls.east = false
    neighbor.walls.west = false
    cell.passages.east = 1.8
    neighbor.passages.west = 1.8
    const start = { x: column * CELL_SIZE, z: row * CELL_SIZE + 0.6 }
    const moved = movePlayer(maze, start, { x: 1, z: 0 }, PLAYER_RADIUS, WALL_THICKNESS)
    expect(moved.position.x).toBeLessThan(column * CELL_SIZE + CELL_SIZE / 2 - WALL_THICKNESS / 2)
  })
})

function indexOfEast(maze: ReturnType<typeof generateMaze>, row: number, column: number) {
  return row * maze.columns + column + 1
}
