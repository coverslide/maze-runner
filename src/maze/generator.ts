export type Direction = 'north' | 'east' | 'south' | 'west'

export interface MazeCell {
  row: number
  column: number
  walls: Record<Direction, boolean>
}

export interface Maze {
  rows: number
  columns: number
  cells: MazeCell[]
}

const directions: Array<{ direction: Direction; opposite: Direction; row: number; column: number }> = [
  { direction: 'north', opposite: 'south', row: -1, column: 0 },
  { direction: 'east', opposite: 'west', row: 0, column: 1 },
  { direction: 'south', opposite: 'north', row: 1, column: 0 },
  { direction: 'west', opposite: 'east', row: 0, column: -1 },
]

const clampInt = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.floor(value)))

/** Recursive backtracker creates a connected perfect maze; blankPercent opens extra walls. */
export function generateMaze(rows: number, columns: number, blankPercent = 0, random = Math.random): Maze {
  rows = clampInt(rows, 1, 20)
  columns = clampInt(columns, 1, 20)
  blankPercent = clampInt(blankPercent, 0, 30)
  const cells: MazeCell[] = Array.from({ length: rows * columns }, (_, index) => ({
    row: Math.floor(index / columns),
    column: index % columns,
    walls: { north: true, east: true, south: true, west: true },
  }))
  const visited = new Set<number>([0])
  const stack = [0]
  while (stack.length) {
    const current = stack[stack.length - 1]!
    const cell = cells[current]!
    const neighbors = directions.flatMap((item) => {
      const row = cell.row + item.row
      const column = cell.column + item.column
      const index = row * columns + column
      return row >= 0 && row < rows && column >= 0 && column < columns && !visited.has(index)
        ? [{ ...item, index }]
        : []
    })
    if (!neighbors.length) {
      stack.pop()
      continue
    }
    const next = neighbors[Math.floor(random() * neighbors.length)]!
    cell.walls[next.direction] = false
    cells[next.index]!.walls[next.opposite] = false
    visited.add(next.index)
    stack.push(next.index)
  }

  const candidates = cells.flatMap((cell) => {
    const edges: Array<[number, Direction, number, Direction]> = []
    if (cell.column < columns - 1 && cell.walls.east)
      edges.push([cell.row * columns + cell.column, 'east', cell.row * columns + cell.column + 1, 'west'])
    if (cell.row < rows - 1 && cell.walls.south)
      edges.push([cell.row * columns + cell.column, 'south', (cell.row + 1) * columns + cell.column, 'north'])
    return edges
  })
  const extraOpenings = Math.floor((candidates.length * blankPercent) / 100)
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[candidates[i], candidates[j]] = [candidates[j]!, candidates[i]!]
  }
  for (const [a, wallA, b, wallB] of candidates.slice(0, extraOpenings)) {
    cells[a]!.walls[wallA] = false
    cells[b]!.walls[wallB] = false
  }
  return { rows, columns, cells }
}

export function reachableCells(maze: Maze, start = 0): Set<number> {
  const seen = new Set([start])
  const queue = [start]
  while (queue.length) {
    const index = queue.shift()!
    const cell = maze.cells[index]!
    for (const item of directions) {
      if (cell.walls[item.direction]) continue
      const row = cell.row + item.row
      const column = cell.column + item.column
      const next = row * maze.columns + column
      if (row >= 0 && row < maze.rows && column >= 0 && column < maze.columns && !seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return seen
}
