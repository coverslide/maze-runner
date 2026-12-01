import { describe, expect, it } from 'vitest'
import { generateMaze, openMazeGate, reachableCells } from './generator'

const seededRandom = () => {
  let value = 0x12345678
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0
    return value / 0x100000000
  }
}

const randomForSeed = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 0x100000000
}

describe('room-and-passage cave generation', () => {
  it('keeps blocked cells walled off and randomizes start and exit inside walkable space', () => {
    const maze = generateMaze(10, 12, 20, seededRandom(), 3)
    const blocked = maze.cells.filter((cell) => cell.blocked)

    expect(blocked.length).toBeGreaterThan(0)
    expect(blocked.length).toBeLessThanOrEqual(Math.floor((10 * 12 * 20) / 100))
    expect(maze.cells[maze.start]?.blocked).toBe(false)
    expect(maze.cells[maze.exit]?.blocked).toBe(false)
    expect(maze.start).not.toBe(0)
    expect(maze.exit).not.toBe(maze.rows * maze.columns - 1)
    expect(blocked.every((cell) => Object.values(cell.walls).every(Boolean))).toBe(true)
  })

  it('places each colored-key progression inside the preceding section', () => {
    const maze = generateMaze(12, 12, 15, seededRandom(), 5)
    expect(maze.gates).toHaveLength(5)
    expect(maze.keys).toHaveLength(5)

    let reached = reachableCells(maze)
    for (const gate of maze.gates) {
      const key = maze.keys.find((candidate) => candidate.id === gate.keyId)
      expect(key).toBeDefined()
      expect(maze.cells[key!.cell]?.section).toBe(gate.keyId)
      expect(reached.has(key!.cell)).toBe(true)
      expect(reached.has(gate.from)).toBe(true)
      expect(reached.has(gate.to)).toBe(false)
      expect(openMazeGate(maze, gate.id)).toBe(true)
      expect(openMazeGate(maze, gate.id)).toBe(false)
      reached = reachableCells(maze)
    }
    expect(reached.has(maze.exit)).toBe(true)
  })

  it('creates variable-width corridors and rooms larger than one cell', () => {
    const maze = generateMaze(15, 15, 5, seededRandom(), 2)
    const passages = maze.cells.flatMap((cell) => Object.values(cell.passages).filter((width) => width > 0))
    expect(new Set(passages).size).toBeGreaterThan(1)
    expect(maze.rooms.length).toBeGreaterThan(0)
    expect(maze.rooms.some((room) => room.width > 1 && room.height > 1)).toBe(true)
    expect(new Set(maze.rooms.map((room) => room.cells.length)).size).toBeGreaterThan(1)
    for (const room of maze.rooms) {
      const reached = new Set([room.cells[0]!])
      const queue = [room.cells[0]!]
      while (queue.length) {
        const index = queue.pop()!
        const cell = maze.cells[index]!
        for (const [direction, neighbor] of [
          ['north', index - maze.columns],
          ['east', index + 1],
          ['south', index + maze.columns],
          ['west', index - 1],
        ] as const) {
          if (cell.walls[direction] || maze.cells[neighbor]?.roomId !== room.id || reached.has(neighbor)) continue
          reached.add(neighbor)
          queue.push(neighbor)
        }
      }
      expect(reached.size).toBe(room.cells.length)
    }
  })

  it('keeps every key reachable in order across varied organic layouts', () => {
    for (let seed = 1; seed <= 24; seed++) {
      const maze = generateMaze(9, 13, 20, randomForSeed(seed), 5)
      expect(maze.keys).toHaveLength(5)
      let reached = reachableCells(maze)
      for (const gate of maze.gates) {
        const key = maze.keys.find((candidate) => candidate.id === gate.keyId)!
        expect(reached.has(key.cell), `seed ${seed}, key ${key.id}`).toBe(true)
        expect(reached.has(gate.from), `seed ${seed}, gate ${gate.id}`).toBe(true)
        expect(reached.has(gate.to), `seed ${seed}, gate ${gate.id}`).toBe(false)
        openMazeGate(maze, gate.id)
        reached = reachableCells(maze)
      }
      expect(reached.has(maze.exit), `seed ${seed}, exit`).toBe(true)
    }
  })

  it('supports five sequential keys in the smallest, most obstructed maze size', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const maze = generateMaze(5, 5, 30, randomForSeed(seed), 5)
      expect(maze.gates, `seed ${seed}, ${maze.rooms.length} rooms, gate count`).toHaveLength(5)
      let reached = reachableCells(maze)
      for (const gate of maze.gates) {
        const key = maze.keys.find((candidate) => candidate.id === gate.keyId)!
        expect(reached.has(key.cell), `seed ${seed}, key ${key.id}`).toBe(true)
        openMazeGate(maze, gate.id)
        reached = reachableCells(maze)
      }
      expect(reached.has(maze.exit), `seed ${seed}, exit`).toBe(true)
    }
  })
})
