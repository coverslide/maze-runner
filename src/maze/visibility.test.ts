import { describe, expect, it } from 'vitest'
import { generateMaze } from './generator'
import { calculateFogCells } from './visibility'
import { CELL_SIZE } from './movement'

describe('wall-obstructed radial fog', () => {
  it('reveals nearby passages but does not reveal through a closed wall', () => {
    const maze = generateMaze(5, 5, 0, () => 0.31)
    const center = 2 * maze.columns + 2
    const east = center + 1
    for (const cell of maze.cells) {
      cell.walls = { north: true, east: true, south: true, west: true }
      cell.passages = { north: 0, east: 0, south: 0, west: 0 }
    }
    maze.cells[center]!.walls.west = false
    maze.cells[center - 1]!.walls.east = false
    const fog = calculateFogCells(maze, center, { x: 2 * CELL_SIZE, z: 2 * CELL_SIZE }, 6, 1)

    expect(fog.visible.has(center)).toBe(true)
    expect(fog.visible.has(center - 1)).toBe(true)
    expect(fog.visible.has(east)).toBe(false)
    expect(fog.newlyExplored.has(center - 1)).toBe(true)
  })

  it('shows a neighboring blocked cell as a wall without marking it explored', () => {
    const maze = generateMaze(5, 5, 0, () => 0.31)
    const center = 2 * maze.columns + 2
    const blocked = center + 1
    maze.cells[blocked]!.blocked = true
    maze.cells[center]!.walls.east = true
    const fog = calculateFogCells(maze, center, { x: 2 * CELL_SIZE, z: 2 * CELL_SIZE }, 6, 1)

    expect(fog.visible.has(blocked)).toBe(true)
    expect(fog.newlyExplored.has(blocked)).toBe(false)
  })
})
