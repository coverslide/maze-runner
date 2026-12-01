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

type RoomLink = { a: number; b: number; from: number; to: number; direction: Direction }

function carveRoomGroups(
  cells: MazeCell[],
  rows: number,
  columns: number,
  random: () => number,
  maximumRoomSize: number,
) {
  const rooms: MazeRoom[] = []
  const unassigned = new Set(cells.flatMap((cell, index) => (cell.blocked ? [] : [index])))
  while (unassigned.size) {
    const available = [...unassigned]
    const seed = available[Math.floor(random() * available.length)]!
    const id = rooms.length
    const desiredSize = Math.min([1, 2, 2, 3, 3, 4, 5][Math.floor(random() * 7)]!, maximumRoomSize)
    const roomCells = [seed]
    cells[seed]!.roomId = id
    unassigned.delete(seed)
    while (roomCells.length < desiredSize) {
      const frontier = new Set<number>()
      for (const index of roomCells) {
        const cell = cells[index]!
        for (const edge of directions) {
          const row = cell.row + edge.row
          const column = cell.column + edge.column
          const candidate = row * columns + column
          if (row >= 0 && row < rows && column >= 0 && column < columns && unassigned.has(candidate)) {
            frontier.add(candidate)
          }
        }
      }
      if (!frontier.size) break
      const candidates = [...frontier]
      const next = candidates[Math.floor(random() * candidates.length)]!
      cells[next]!.roomId = id
      unassigned.delete(next)
      roomCells.push(next)
    }
    const roomRows = roomCells.map((index) => cells[index]!.row)
    const roomColumns = roomCells.map((index) => cells[index]!.column)
    const top = Math.min(...roomRows)
    const left = Math.min(...roomColumns)
    const bottom = Math.max(...roomRows)
    const right = Math.max(...roomColumns)
    rooms.push({
      id,
      section: 0,
      row: top,
      column: left,
      width: right - left + 1,
      height: bottom - top + 1,
      cells: roomCells,
    })
    for (const index of roomCells) {
      const cell = cells[index]!
      for (const edge of directions) {
        const row = cell.row + edge.row
        const column = cell.column + edge.column
        const neighbor = row * columns + column
        if (row >= 0 && row < rows && column >= 0 && column < columns && cells[neighbor]!.roomId === id) {
          carve(cells, index, edge.direction, neighbor, CELL_SIZE)
        }
      }
    }
  }
  return rooms
}

function roomConnections(rooms: MazeRoom[], cells: MazeCell[], rows: number, columns: number) {
  const links = new Map<string, RoomLink>()
  for (let index = 0; index < cells.length; index++) {
    const cell = cells[index]!
    if (cell.blocked) continue
    for (const edge of directions) {
      const row = cell.row + edge.row
      const column = cell.column + edge.column
      if (row < 0 || row >= rows || column < 0 || column >= columns) continue
      const next = row * columns + column
      const other = cells[next]!
      if (other.blocked || other.roomId === cell.roomId) continue
      const low = Math.min(cell.roomId!, other.roomId!)
      const high = Math.max(cell.roomId!, other.roomId!)
      const key = `${low}:${high}`
      if (!links.has(key)) {
        links.set(key, {
          a: cell.roomId!,
          b: other.roomId!,
          from: index,
          to: next,
          direction: edge.direction,
        })
      }
    }
  }
  const adjacency = rooms.map(() => [] as RoomLink[])
  for (const link of links.values()) {
    adjacency[link.a]!.push(link)
    adjacency[link.b]!.push(link)
  }
  return adjacency
}

function roomTreePath(adjacency: RoomLink[][], start: number, target: number) {
  const parent = new Int32Array(adjacency.length).fill(-2)
  const parentLink = new Array<RoomLink | undefined>(adjacency.length)
  parent[start] = -1
  const queue = [start]
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const room = queue[cursor]!
    for (const link of adjacency[room]!) {
      const next = link.a === room ? link.b : link.a
      if (parent[next] !== -2) continue
      parent[next] = room
      parentLink[next] = link
      queue.push(next)
    }
  }
  const path = [target]
  const links: RoomLink[] = []
  let cursor = target
  while (cursor !== start && parent[cursor] !== -2) {
    links.push(parentLink[cursor]!)
    cursor = parent[cursor]!
    path.push(cursor)
  }
  return { rooms: path.reverse(), links: links.reverse() }
}

function findRoomSpine(adjacency: RoomLink[][], edgeCount: number, random: () => number) {
  if (!edgeCount) return undefined
  for (const start of shuffle(
    adjacency.map((_, index) => index),
    random,
  )) {
    const rooms = [start]
    const links: RoomLink[] = []
    const used = new Set([start])
    const search = (room: number): boolean => {
      if (links.length === edgeCount) return true
      const choices = shuffle(adjacency[room]!.slice(), random)
      for (const link of choices) {
        const next = link.a === room ? link.b : link.a
        if (used.has(next)) continue
        used.add(next)
        rooms.push(next)
        links.push(link)
        if (search(next)) return true
        links.pop()
        rooms.pop()
        used.delete(next)
      }
      return false
    }
    if (search(start)) return { rooms, links }
  }
  return undefined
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

/** Recursive backtracker over connected cave rooms with noisy connecting passages and sequential key gates. */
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
  const walkableCount = cells.length - blocked.size
  const maximumRoomSize = clampInt(Math.floor(walkableCount / (keyCount + 2)), 1, 5)
  const rooms = carveRoomGroups(cells, rows, columns, random, maximumRoomSize)
  const roomEdges = roomConnections(rooms, cells, rows, columns)
  const spine = findRoomSpine(roomEdges, keyCount, random)
  const rootRoom = spine?.rooms[0] ?? Math.floor(random() * rooms.length)
  const visitedRooms = new Set(spine?.rooms ?? [rootRoom])
  const stack = [...visitedRooms]
  const tree = rooms.map(() => [] as RoomLink[])
  spine?.links.forEach((link, index) => {
    const a = spine.rooms[index]!
    const b = spine.rooms[index + 1]!
    const edgeX = (cells[link.from]!.column + cells[link.to]!.column) / 2
    const edgeY = (cells[link.from]!.row + cells[link.to]!.row) / 2
    const widthIndex = clampInt(Math.floor((noise(edgeX * 0.55, edgeY * 0.55) + 1) * 1.5), 0, widths.length - 1)
    carve(cells, link.from, link.direction, link.to, widths[widthIndex]!)
    tree[a]!.push(link)
    tree[b]!.push(link)
  })
  while (stack.length) {
    const current = stack[stack.length - 1]!
    const choices = roomEdges[current]!.filter((link) => {
      const next = link.a === current ? link.b : link.a
      return !visitedRooms.has(next)
    })
    if (!choices.length) {
      stack.pop()
      continue
    }
    const link = choices[Math.floor(random() * choices.length)]!
    const next = link.a === current ? link.b : link.a
    const from = link.a === current ? link.from : link.to
    const to = link.a === current ? link.to : link.from
    const direction = link.a === current ? link.direction : opposite(link.direction)
    const edgeX = (cells[from]!.column + cells[to]!.column) / 2
    const edgeY = (cells[from]!.row + cells[to]!.row) / 2
    const widthIndex = clampInt(Math.floor((noise(edgeX * 0.55, edgeY * 0.55) + 1) * 1.5), 0, widths.length - 1)
    carve(cells, from, direction, to, widths[widthIndex]!)
    tree[current]!.push(link)
    tree[next]!.push(link)
    visitedRooms.add(next)
    stack.push(next)
  }

  const endpointPairs: Array<{ startRoom: number; exitRoom: number }> = []
  let longestDistance = -1
  for (let startRoom = 0; startRoom < rooms.length; startRoom++) {
    const distance = new Int32Array(rooms.length).fill(-1)
    distance[startRoom] = 0
    const queue = [startRoom]
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const room = queue[cursor]!
      for (const link of tree[room]!) {
        const next = link.a === room ? link.b : link.a
        if (distance[next] !== -1) continue
        distance[next] = distance[room]! + 1
        queue.push(next)
      }
    }
    for (let exitRoom = startRoom + 1; exitRoom < rooms.length; exitRoom++) {
      const length = distance[exitRoom]!
      if (length < keyCount) continue
      if (length > longestDistance) {
        longestDistance = length
        endpointPairs.length = 0
      }
      if (length === longestDistance) endpointPairs.push({ startRoom, exitRoom })
    }
  }
  const endpoints = endpointPairs.length
    ? endpointPairs[Math.floor(random() * endpointPairs.length)]!
    : { startRoom: rootRoom, exitRoom: rootRoom }
  const startCells = rooms[endpoints.startRoom]!.cells
  const exitCells = rooms[endpoints.exitRoom]!.cells
  const start = startCells[Math.floor(random() * startCells.length)]!
  const exit = exitCells[Math.floor(random() * exitCells.length)]!
  const path = roomTreePath(tree, endpoints.startRoom, endpoints.exitRoom)
  const gates: MazeGate[] = []
  const gateCount = Math.min(keyCount, path.links.length)
  const usedGateEdges = new Set<number>()
  for (let gateIndex = 1; gateIndex <= gateCount; gateIndex++) {
    let edgeIndex = Math.floor((gateIndex * path.links.length) / (gateCount + 1))
    while (usedGateEdges.has(edgeIndex)) edgeIndex++
    usedGateEdges.add(edgeIndex)
    const link = path.links[edgeIndex]!
    const fromRoom = path.rooms[edgeIndex]!
    const followsLink = link.a === fromRoom
    const from = followsLink ? link.from : link.to
    const to = followsLink ? link.to : link.from
    const direction = followsLink ? link.direction : opposite(link.direction)
    const openingWidth = cells[from]!.passages[direction]
    cells[from]!.walls[direction] = true
    cells[to]!.walls[opposite(direction)] = true
    gates.push({ id: gateIndex, keyId: gateIndex, from, to, direction, openingWidth, opened: false })
  }

  const components = connectedComponents(cells, rows, columns)
  const sectionByComponent = new Map<number, number>([[components[start]!, 1]])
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
  rooms.forEach((room) => {
    room.section = cells[room.cells[0]!]!.section
  })
  return { rows, columns, cells, start, exit, rooms, gates, keys }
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
