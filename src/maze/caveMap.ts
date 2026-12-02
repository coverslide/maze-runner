import { CELL_SIZE } from './movement'
import type { Maze } from './generator'

export const CAVE_GRID_SIZE = 3
export const CAVE_PASSAGE_WIDTH = CELL_SIZE * 0.46
export const CAVE_ROOM_RADIUS = CELL_SIZE * 0.43
export const CAVE_TUNNEL_RADIUS = 1.35
export const CAVE_NOISE_MARGIN = 0.3

/** Fixed 3×3 chamber lattice for the first cave-carving prototype. */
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
  const links: Array<[number, number, 'east' | 'south']> = []
  for (let row = 0; row < CAVE_GRID_SIZE; row++) {
    for (let column = 0; column < CAVE_GRID_SIZE; column++) {
      const cell = row * CAVE_GRID_SIZE + column
      if (column < CAVE_GRID_SIZE - 1) links.push([cell, cell + 1, 'east'])
      if (row < CAVE_GRID_SIZE - 1) links.push([cell, cell + CAVE_GRID_SIZE, 'south'])
    }
  }
  for (const [from, to, direction] of links) {
    const opposite = direction === 'east' ? 'west' : 'north'
    cells[from]!.walls[direction] = false
    cells[to]!.walls[opposite] = false
    cells[from]!.passages[direction] = CAVE_PASSAGE_WIDTH
    cells[to]!.passages[opposite] = CAVE_PASSAGE_WIDTH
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

/** Signed distance to the union of cave rooms and connector centerlines. */
export function distanceToCaveFootprint(x: number, z: number) {
  let distance = Number.POSITIVE_INFINITY
  for (let row = 0; row < CAVE_GRID_SIZE; row++) {
    for (let column = 0; column < CAVE_GRID_SIZE; column++) {
      const centerX = column * CELL_SIZE
      const centerZ = row * CELL_SIZE
      distance = Math.min(distance, Math.hypot(x - centerX, z - centerZ) - CAVE_ROOM_RADIUS)
      if (column < CAVE_GRID_SIZE - 1) {
        const eastDistance =
          distanceToSegment(x, z, centerX, centerZ, centerX + CELL_SIZE, centerZ) - CAVE_TUNNEL_RADIUS
        distance = Math.min(distance, eastDistance)
      }
      if (row < CAVE_GRID_SIZE - 1) {
        const southDistance =
          distanceToSegment(x, z, centerX, centerZ, centerX, centerZ + CELL_SIZE) - CAVE_TUNNEL_RADIUS
        distance = Math.min(distance, southDistance)
      }
    }
  }
  return distance
}

/** Ground-plane clearance includes player size and the maximum wall roughness. */
export function isCavePositionWalkable(x: number, z: number, playerRadius = 0.45) {
  return distanceToCaveFootprint(x, z) <= -(playerRadius + CAVE_NOISE_MARGIN)
}

function distanceToSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax
  const dz = bz - az
  const lengthSquared = dx * dx + dz * dz
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lengthSquared))
  return Math.hypot(x - (ax + t * dx), z - (az + t * dz))
}
