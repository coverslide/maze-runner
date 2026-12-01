import { CELL_SIZE } from './movement'
import { createPerlin2D } from './noise'

export type Direction = 'north' | 'east' | 'south' | 'west'
export type Walls = Record<Direction, boolean>
export type Passages = Record<Direction, number>

export interface MazeCell {
  row: number
  column: number
  walls: Walls
  passages: Passages
  blocked: boolean
  section: number
  roomId?: number
}

export interface MazeRoom {
  id: number
  section: number
  row: number
  column: number
  width: number
  height: number
  cells: number[]
}

export interface MazeGate {
  id: number
  keyId: number
  from: number
  to: number
  direction: Direction
  openingWidth: number
  opened: boolean
}

export interface MazeKeyPlacement {
  id: number
  cell: number
}

export interface Maze {
  rows: number
  columns: number
  cells: MazeCell[]
  start: number
  exit: number
  rooms: MazeRoom[]
  gates: MazeGate[]
  keys: MazeKeyPlacement[]
}

const directions: Array<{ direction: Direction; opposite: Direction; row: number; column: number }> = [
  { direction: 'north', opposite: 'south', row: -1, column: 0 },
  { direction: 'east', opposite: 'west', row: 0, column: 1 },
  { direction: 'south', opposite: 'north', row: 1, column: 0 },
  { direction: 'west', opposite: 'east', row: 0, column: -1 },
]

const widths = [CELL_SIZE * 0.6, CELL_SIZE * 0.75, CELL_SIZE * 0.9]
const clampInt = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)
const opposite = (direction: Direction) => directions.find((edge) => edge.direction === direction)!.opposite

function shuffle<T>(items: T[], random: () => number) {
  for (let index = items.length - 1; index > 0; index--) {
    const next = Math.floor(random() * (index + 1))
    ;[items[index], items[next]] = [items[next]!, items[index]!]
  }
  return items
}

function isWalkableConnected(rows: number, columns: number, blocked: Set<number>) {
  const start = Array.from({ length: rows * columns }, (_, index) => index).find((index) => !blocked.has(index))
  if (start === undefined) return false
  const seen = new Set([start])
  const queue = [start]
  while (queue.length) {
    const index = queue.pop()!
    const row = Math.floor(index / columns)
    const column = index % columns
    for (const edge of directions) {
      const nextRow = row + edge.row
      const nextColumn = column + edge.column
      const next = nextRow * columns + nextColumn
      if (
        nextRow >= 0 &&
        nextRow < rows &&
        nextColumn >= 0 &&
        nextColumn < columns &&
        !blocked.has(next) &&
        !seen.has(next)
      ) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return seen.size === rows * columns - blocked.size
}

function selectBlockedCells(rows: number, columns: number, percent: number, keyCount: number, random: () => number) {
  const total = rows * columns
  const target = Math.min(Math.floor((total * percent) / 100), total - Math.max(keyCount + 2, 4))
  const blocked = new Set<number>()
  const candidates = shuffle(
    Array.from({ length: total }, (_, index) => index).filter((index) => index !== 0 && index !== total - 1),
    random,
  )
  for (const candidate of candidates) {
    if (blocked.size >= target) break
    blocked.add(candidate)
    if (!isWalkableConnected(rows, columns, blocked)) blocked.delete(candidate)
  }
  return blocked
}

function carve(cells: MazeCell[], a: number, direction: Direction, b: number, width: number) {
  cells[a]!.walls[direction] = false
  cells[b]!.walls[opposite(direction)] = false
  cells[a]!.passages[direction] = width
  cells[b]!.passages[opposite(direction)] = width
}

function treePathsFrom(cells: MazeCell[], start: number, rows: number, columns: number) {
  const parent = new Int32Array(cells.length).fill(-2)
  const distance = new Int32Array(cells.length).fill(-1)
  parent[start] = -1
  distance[start] = 0
  const queue = [start]
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor]!
    const cell = cells[index]!
    for (const edge of directions) {
      if (cell.walls[edge.direction]) continue
      const row = cell.row + edge.row
      const column = cell.column + edge.column
      if (row < 0 || row >= rows || column < 0 || column >= columns) continue
      const next = row * columns + column
      if (!cells[next] || cells[next]!.blocked || parent[next] !== -2) continue
      parent[next] = index
      distance[next] = distance[index]! + 1
      queue.push(next)
    }
  }
  return { parent, distance }
}

function rebuildPath(start: number, target: number, parents: Int32Array) {
  const path = [target]
  let cursor = target
  while (cursor !== start) {
    cursor = parents[cursor]!
    path.push(cursor)
  }
  return path.reverse()
}

function connectedComponents(cells: MazeCell[], rows: number, columns: number) {
  const component = new Array<number>(cells.length).fill(-1)
  let nextComponent = 0
  for (let start = 0; start < cells.length; start++) {
    if (cells[start]!.blocked || component[start] !== -1) continue
    component[start] = nextComponent
    const queue = [start]
    while (queue.length) {
      const index = queue.pop()!
      const cell = cells[index]!
      for (const edge of directions) {
        if (cell.walls[edge.direction]) continue
        const row = cell.row + edge.row
        const column = cell.column + edge.column
        if (row < 0 || row >= rows || column < 0 || column >= columns) continue
        const next = row * columns + column
        if (component[next] !== -1) continue
        component[next] = nextComponent
        queue.push(next)
      }
    }
    nextComponent++
  }
  return component
}

function placeRooms(
  maze: Maze,
  random: () => number,
  specialCells: Set<number>,
  noise: (x: number, y: number) => number,
) {
  const rooms: MazeRoom[] = []
  const used = new Set<number>()
  const dimensions = shuffle(
    [
      [2, 2],
      [3, 2],
      [2, 3],
      [3, 3],
      [4, 2],
      [2, 4],
      [4, 3],
      [3, 4],
      [5, 3],
      [3, 5],
      [5, 4],
      [4, 5],
      [6, 4],
      [4, 6],
      [6, 6],
    ] as Array<[number, number]>,
    random,
  )
  const sectionIds = [...new Set(maze.cells.filter((cell) => !cell.blocked).map((cell) => cell.section))]
  for (const section of sectionIds) {
    const candidates: Array<{ row: number; column: number; width: number; height: number; cells: number[] }> = []
    for (const [width, height] of dimensions) {
      if (width > maze.columns || height > maze.rows) continue
      for (let row = 0; row <= maze.rows - height; row++) {
        for (let column = 0; column <= maze.columns - width; column++) {
          // A noisy superellipse yields rounded, lobe-like room outlines. The
          // coarse cell mask keeps the topology compatible with the grid walker.
          const indexes: number[] = []
          for (let localRow = 0; localRow < height; localRow++) {
            for (let localColumn = 0; localColumn < width; localColumn++) {
              const nx = ((localColumn + 0.5) / width) * 2 - 1
              const ny = ((localRow + 0.5) / height) * 2 - 1
              const edgeNoise = noise((column + localColumn) * 0.72, (row + localRow) * 0.72) * 0.18
              if (Math.hypot(nx, ny) <= 1.18 + edgeNoise) {
                indexes.push((row + localRow) * maze.columns + column + localColumn)
              }
            }
          }
          if (
            indexes.some((index) => {
              const cell = maze.cells[index]!
              return cell.blocked || cell.section !== section || used.has(index) || specialCells.has(index)
            })
          ) {
            continue
          }
          candidates.push({ row, column, width, height, cells: indexes })
        }
      }
    }
    if (!candidates.length) continue
    const room = candidates[Math.floor(random() * candidates.length)]!
    const id = rooms.length
    for (const index of room.cells) {
      maze.cells[index]!.roomId = id
      used.add(index)
    }
    const roomCells = new Set(room.cells)
    for (const index of room.cells) {
      const { row, column } = maze.cells[index]!
      const east = index + 1
      const south = index + maze.columns
      if (column < room.column + room.width - 1 && roomCells.has(east)) {
        carve(maze.cells, index, 'east', east, CELL_SIZE)
      }
      if (row < room.row + room.height - 1 && roomCells.has(south)) {
        carve(maze.cells, index, 'south', south, CELL_SIZE)
      }
    }
    rooms.push({
      id,
      section,
      row: room.row,
      column: room.column,
      width: room.width,
      height: room.height,
      cells: room.cells,
    })
  }
  return rooms
}

/** Recursive backtracker with blocked cells, variable-width corridors, rooms, and sequential key gates. */
export function generateMaze(
  rows: number,
  columns: number,
  blankPercent = 0,
  random = Math.random,
  requestedKeys = 0,
): Maze {
  rows = clampInt(rows, 5, 20)
  columns = clampInt(columns, 5, 20)
  blankPercent = clampInt(blankPercent, 0, 30)
  const keyCount = clampInt(requestedKeys, 0, 5)
  const blocked = selectBlockedCells(rows, columns, blankPercent, keyCount, random)
  const cells: MazeCell[] = Array.from({ length: rows * columns }, (_, index) => ({
    row: Math.floor(index / columns),
    column: index % columns,
    walls: { north: true, east: true, south: true, west: true },
    passages: { north: 0, east: 0, south: 0, west: 0 },
    blocked: blocked.has(index),
    section: 0,
  }))
  const noise = createPerlin2D(random)
  const startCandidates = cells.map((_, index) => index).filter((index) => !cells[index]!.blocked)
  const start = startCandidates[Math.floor(random() * startCandidates.length)]!
  const visited = new Set<number>([start])
  const stack = [start]
  while (stack.length) {
    const current = stack[stack.length - 1]!
    const cell = cells[current]!
    const neighbors = directions.flatMap((edge) => {
      const row = cell.row + edge.row
      const column = cell.column + edge.column
      const index = row * columns + column
      return row >= 0 && row < rows && column >= 0 && column < columns && !cells[index]!.blocked && !visited.has(index)
        ? [{ ...edge, index }]
        : []
    })
    if (!neighbors.length) {
      stack.pop()
      continue
    }
    const next = neighbors[Math.floor(random() * neighbors.length)]!
    const edgeX = (cell.column + cells[next.index]!.column) / 2
    const edgeY = (cell.row + cells[next.index]!.row) / 2
    const widthIndex = clampInt(Math.floor((noise(edgeX * 0.55, edgeY * 0.55) + 1) * 1.5), 0, widths.length - 1)
    carve(cells, current, next.direction, next.index, widths[widthIndex]!)
    visited.add(next.index)
    stack.push(next.index)
  }

  const pairs: Array<{ start: number; exit: number }> = []
  let longest: { start: number; exit: number; distance: number } | undefined
  for (const candidateStart of startCandidates) {
    const paths = treePathsFrom(cells, candidateStart, rows, columns)
    for (const candidateExit of startCandidates) {
      const distance = paths.distance[candidateExit]!
      if (distance < 1) continue
      if (!longest || distance > longest.distance) longest = { start: candidateStart, exit: candidateExit, distance }
      if (distance >= keyCount) pairs.push({ start: candidateStart, exit: candidateExit })
    }
  }
  const endpoints = pairs.length ? pairs[Math.floor(random() * pairs.length)]! : longest!
  const pathData = treePathsFrom(cells, endpoints.start, rows, columns)
  const path = rebuildPath(endpoints.start, endpoints.exit, pathData.parent)
  const gates: MazeGate[] = []
  const gateCount = Math.min(keyCount, path.length - 1)
  let previousEdge = -1
  for (let gateIndex = 1; gateIndex <= gateCount; gateIndex++) {
    const edgeIndex = Math.max(previousEdge + 1, Math.floor((gateIndex * (path.length - 1)) / (gateCount + 1)))
    previousEdge = edgeIndex
    const from = path[edgeIndex]!
    const to = path[edgeIndex + 1]!
    const edge = directions.find((candidate) => {
      const cell = cells[from]!
      return cell.row + candidate.row === cells[to]!.row && cell.column + candidate.column === cells[to]!.column
    })!
    const openingWidth = cells[from]!.passages[edge.direction]
    cells[from]!.walls[edge.direction] = true
    cells[to]!.walls[edge.opposite] = true
    gates.push({ id: gateIndex, keyId: gateIndex, from, to, direction: edge.direction, openingWidth, opened: false })
  }

  const components = connectedComponents(cells, rows, columns)
  const sectionByComponent = new Map<number, number>([[components[endpoints.start]!, 1]])
  for (let index = 0; index < gates.length; index++) {
    const gate = gates[index]!
    sectionByComponent.set(components[gate.to]!, index + 2)
  }
  cells.forEach((cell, index) => {
    if (!cell.blocked) cell.section = sectionByComponent.get(components[index]!) ?? 1
  })

  const keys: MazeKeyPlacement[] = gates.map((gate) => {
    const sectionCells = cells
      .map((cell, index) => ({ cell, index }))
      .filter(({ cell }) => !cell.blocked && cell.section === gate.keyId)
      .map(({ index }) => index)
    const saferChoices = sectionCells.filter((index) => index !== gate.from && index !== start)
    const candidates = saferChoices.length ? saferChoices : sectionCells
    return { id: gate.keyId, cell: candidates[Math.floor(random() * candidates.length)]! }
  })
  const specialCells = new Set([
    endpoints.start,
    endpoints.exit,
    ...gates.flatMap((gate) => [gate.from, gate.to]),
    ...keys.map((key) => key.cell),
  ])
  const maze: Maze = { rows, columns, cells, start: endpoints.start, exit: endpoints.exit, rooms: [], gates, keys }
  maze.rooms = placeRooms(maze, random, specialCells, noise)
  return maze
}

export function openMazeGate(maze: Maze, gateId: number) {
  const gate = maze.gates.find((candidate) => candidate.id === gateId)
  if (!gate || gate.opened) return false
  gate.opened = true
  maze.cells[gate.from]!.walls[gate.direction] = false
  const reverse = opposite(gate.direction)
  maze.cells[gate.to]!.walls[reverse] = false
  maze.cells[gate.to]!.passages[reverse] = gate.openingWidth
  return true
}

export function reachableCells(maze: Maze, start = maze.start): Set<number> {
  const seen = new Set([start])
  const queue = [start]
  while (queue.length) {
    const index = queue.shift()!
    const cell = maze.cells[index]!
    for (const edge of directions) {
      if (cell.walls[edge.direction]) continue
      const row = cell.row + edge.row
      const column = cell.column + edge.column
      const next = row * maze.columns + column
      if (
        row >= 0 &&
        row < maze.rows &&
        column >= 0 &&
        column < maze.columns &&
        !maze.cells[next]!.blocked &&
        !seen.has(next)
      ) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return seen
}
