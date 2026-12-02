import { CELL_SIZE } from './movement'
import type { Maze } from './generator'

/** Kept as a convenient deterministic fixture for geometry and movement tests. */
export const CAVE_GRID_SIZE = 3
// Keep a robust rock rib between adjacent chambers that have no passage.
export const CAVE_ROOM_RADIUS = CELL_SIZE * 0.31
export const CAVE_TUNNEL_RADIUS = 1.35
// Small clearance buffer for surface roughness; most of the cutter noise is
// already included in the visible cave boundary.
export const CAVE_NOISE_MARGIN = 0.12
const CAVE_OUTER_WALL = 1.5

export interface CaveFootprint {
  rows: number
  columns: number
  rooms: Array<number | undefined>
  eastPassages: number[]
  southPassages: number[]
}

export interface CavePrismBounds {
  centerX: number
  centerZ: number
  halfWidth: number
  halfDepth: number
}

/** Convert generated room cells and open links into the cave's shared carving/collision mask. */
export function createCaveFootprint(maze: Maze): CaveFootprint {
  const rooms = maze.cells.map((cell) => (cell.blocked ? undefined : CAVE_ROOM_RADIUS))
  const eastPassages = new Array<number>(maze.cells.length).fill(0)
  const southPassages = new Array<number>(maze.cells.length).fill(0)
  for (const [index, cell] of maze.cells.entries()) {
    if (cell.blocked) continue
    if (cell.column < maze.columns - 1) {
      const neighbor = maze.cells[index + 1]!
      if (!neighbor.blocked && cell.passages.east > 0) {
        eastPassages[index] = Math.min(CELL_SIZE * 0.33, Math.max(CAVE_TUNNEL_RADIUS, cell.passages.east / 2))
      }
    }
    if (cell.row < maze.rows - 1) {
      const neighbor = maze.cells[index + maze.columns]!
      if (!neighbor.blocked && cell.passages.south > 0) {
        southPassages[index] = Math.min(CELL_SIZE * 0.33, Math.max(CAVE_TUNNEL_RADIUS, cell.passages.south / 2))
      }
    }
  }
  return { rows: maze.rows, columns: maze.columns, rooms, eastPassages, southPassages }
}

/** Bounding prism encloses the grid plus a thick exterior wall on every side. */
export function getCavePrismBounds(maze: Maze): CavePrismBounds {
  return {
    centerX: ((maze.columns - 1) * CELL_SIZE) / 2,
    centerZ: ((maze.rows - 1) * CELL_SIZE) / 2,
    halfWidth: (maze.columns * CELL_SIZE) / 2 + CAVE_OUTER_WALL,
    halfDepth: (maze.rows * CELL_SIZE) / 2 + CAVE_OUTER_WALL,
  }
}

/** Signed distance to the union of generated chamber blobs and passage centerlines. */
export function distanceToCaveFootprint(x: number, z: number, footprint: CaveFootprint) {
  let distance = Number.POSITIVE_INFINITY
  const column = Math.round(x / CELL_SIZE)
  const row = Math.round(z / CELL_SIZE)
  for (let rowOffset = -1; rowOffset <= 1; rowOffset++) {
    const candidateRow = row + rowOffset
    if (candidateRow < 0 || candidateRow >= footprint.rows) continue
    for (let columnOffset = -1; columnOffset <= 1; columnOffset++) {
      const candidateColumn = column + columnOffset
      if (candidateColumn < 0 || candidateColumn >= footprint.columns) continue
      const index = candidateRow * footprint.columns + candidateColumn
      const roomRadius = footprint.rooms[index]
      if (roomRadius !== undefined) {
        distance = Math.min(
          distance,
          Math.hypot(x - candidateColumn * CELL_SIZE, z - candidateRow * CELL_SIZE) - roomRadius,
        )
      }
      const eastRadius = footprint.eastPassages[index]!
      if (eastRadius > 0) {
        distance = Math.min(
          distance,
          distanceToSegment(
            x,
            z,
            candidateColumn * CELL_SIZE,
            candidateRow * CELL_SIZE,
            (candidateColumn + 1) * CELL_SIZE,
            candidateRow * CELL_SIZE,
          ) - eastRadius,
        )
      }
      const southRadius = footprint.southPassages[index]!
      if (southRadius > 0) {
        distance = Math.min(
          distance,
          distanceToSegment(
            x,
            z,
            candidateColumn * CELL_SIZE,
            candidateRow * CELL_SIZE,
            candidateColumn * CELL_SIZE,
            (candidateRow + 1) * CELL_SIZE,
          ) - southRadius,
        )
      }
    }
  }
  return distance
}

/** Ground-plane clearance includes player size and the maximum wall roughness. */
export function isCavePositionWalkable(footprint: CaveFootprint, x: number, z: number, playerRadius = 0.45) {
  return distanceToCaveFootprint(x, z, footprint) <= -(playerRadius + CAVE_NOISE_MARGIN)
}

/** Full 3×3 map used by geometry and collision unit tests. */
export function createStarterCaveMap(): Maze {
  const cells: Maze['cells'] = Array.from({ length: CAVE_GRID_SIZE * CAVE_GRID_SIZE }, (_, index) => ({
    row: Math.floor(index / CAVE_GRID_SIZE),
    column: index % CAVE_GRID_SIZE,
    walls: { north: true, east: true, south: true, west: true },
    passages: { north: 0, east: 0, south: 0, west: 0 },
    blocked: false,
    section: 1,
    roomId: index,
  }))
  for (let row = 0; row < CAVE_GRID_SIZE; row++) {
    for (let column = 0; column < CAVE_GRID_SIZE; column++) {
      const index = row * CAVE_GRID_SIZE + column
      if (column < CAVE_GRID_SIZE - 1) {
        cells[index]!.walls.east = false
        cells[index + 1]!.walls.west = false
        cells[index]!.passages.east = CAVE_TUNNEL_RADIUS * 2
        cells[index + 1]!.passages.west = CAVE_TUNNEL_RADIUS * 2
      }
      if (row < CAVE_GRID_SIZE - 1) {
        cells[index]!.walls.south = false
        cells[index + CAVE_GRID_SIZE]!.walls.north = false
        cells[index]!.passages.south = CAVE_TUNNEL_RADIUS * 2
        cells[index + CAVE_GRID_SIZE]!.passages.north = CAVE_TUNNEL_RADIUS * 2
      }
    }
  }
  const rooms: Maze['rooms'] = cells.map((_, index) => ({
    id: index,
    section: 1,
    row: Math.floor(index / CAVE_GRID_SIZE),
    column: index % CAVE_GRID_SIZE,
    width: 1,
    height: 1,
    cells: [index],
  }))
  return {
    rows: CAVE_GRID_SIZE,
    columns: CAVE_GRID_SIZE,
    cells,
    start: 4,
    exit: 4,
    rooms,
    gates: [],
    keys: [],
  }
}

function distanceToSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax
  const dz = bz - az
  const lengthSquared = dx * dx + dz * dz
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lengthSquared))
  return Math.hypot(x - (ax + t * dx), z - (az + t * dz))
}
