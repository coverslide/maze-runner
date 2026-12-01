import { THREE } from '@enable3d/phaser-extension'
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js'
import { CELL_SIZE, WALL_THICKNESS } from './movement'
import { createPerlin2D } from './noise'
import type { Direction, Maze } from './generator'

type CaveSegment = { x: number; z: number; length: number; horizontal: boolean }

const RESOLUTION = 72
const CAVE_HEIGHT = 10
const CAVE_FLOOR_MARGIN = 1
const ISOLATION = 80

function wallSegments(maze: Maze) {
  const segments: CaveSegment[] = []
  const add = (row: number, column: number, direction: Direction, opening: number) => {
    const horizontal = direction === 'north' || direction === 'south'
    const length = opening > 0 ? (CELL_SIZE - opening) / 2 : CELL_SIZE
    const offsets = opening > 0 ? [-1, 1] : [0]
    for (const sign of offsets) {
      const offset = sign === 0 ? 0 : sign * (opening / 2 + length / 2)
      segments.push({
        x: column * CELL_SIZE + (horizontal ? offset : (direction === 'east' ? 0.5 : -0.5) * CELL_SIZE),
        z: row * CELL_SIZE + (horizontal ? (direction === 'south' ? 0.5 : -0.5) * CELL_SIZE : offset),
        length,
        horizontal,
      })
    }
  }
  maze.cells.forEach((cell) => {
    if (cell.walls.east) add(cell.row, cell.column, 'east', cell.passages.east)
    if (cell.walls.south) add(cell.row, cell.column, 'south', cell.passages.south)
    if (cell.row === 0 && cell.walls.north) add(cell.row, cell.column, 'north', cell.passages.north)
    if (cell.column === 0 && cell.walls.west) add(cell.row, cell.column, 'west', cell.passages.west)
  })
  return segments
}

function nearestWallDistance(x: number, z: number, segments: CaveSegment[]) {
  let nearest = Number.POSITIVE_INFINITY
  for (const segment of segments) {
    const along = segment.horizontal ? x - segment.x : z - segment.z
    const across = segment.horizontal ? z - segment.z : x - segment.x
    const dx = Math.max(Math.abs(along) - segment.length / 2, 0)
    const dz = Math.max(Math.abs(across) - WALL_THICKNESS / 2, 0)
    nearest = Math.min(nearest, Math.hypot(dx, dz))
  }
  return nearest
}

/** Build one continuous isosurface from the room-and-passage walkable mask. */
export function createCaveSurface(maze: Maze, material: THREE.Material) {
  const noise = createPerlin2D(() => 0.371)
  const segments = wallSegments(maze)
  const width = maze.columns * CELL_SIZE
  const depth = maze.rows * CELL_SIZE
  const centerX = ((maze.columns - 1) * CELL_SIZE) / 2
  const centerZ = ((maze.rows - 1) * CELL_SIZE) / 2
  const halfWidth = width / 2
  const halfDepth = depth / 2
  const horizontalField = new Float32Array(RESOLUTION * RESOLUTION)
  for (let zIndex = 0; zIndex < RESOLUTION; zIndex++) {
    const worldZ = centerZ + ((zIndex / (RESOLUTION - 1)) * 2 - 1) * halfDepth
    const row = Math.floor((worldZ + CELL_SIZE / 2) / CELL_SIZE)
    for (let xIndex = 0; xIndex < RESOLUTION; xIndex++) {
      const worldX = centerX + ((xIndex / (RESOLUTION - 1)) * 2 - 1) * halfWidth
      const column = Math.floor((worldX + CELL_SIZE / 2) / CELL_SIZE)
      const inside =
        row >= 0 &&
        row < maze.rows &&
        column >= 0 &&
        column < maze.columns &&
        !maze.cells[row * maze.columns + column]!.blocked
      const signedDistance = nearestWallDistance(worldX, worldZ, segments) * (inside ? 1 : -1)
      const broadNoise = noise(worldX * 0.24, worldZ * 0.24) * 0.25
      const detailNoise = noise(worldX * 0.83, worldZ * 0.83) * 0.08
      horizontalField[zIndex * RESOLUTION + xIndex] = signedDistance + broadNoise + detailNoise
    }
  }

  const surface = new MarchingCubes(RESOLUTION, material, false, false, 180_000) as MarchingCubes & {
    field: Float32Array
    isolation: number
    blur(intensity?: number): void
    update(): void
  }
  surface.isolation = ISOLATION
  const resolutionSquared = RESOLUTION * RESOLUTION
  for (let zIndex = 0; zIndex < RESOLUTION; zIndex++) {
    const worldZ = centerZ + ((zIndex / (RESOLUTION - 1)) * 2 - 1) * halfDepth
    for (let yIndex = 0; yIndex < RESOLUTION; yIndex++) {
      const worldY = -CAVE_FLOOR_MARGIN + (yIndex / (RESOLUTION - 1)) * (CAVE_HEIGHT + CAVE_FLOOR_MARGIN)
      for (let xIndex = 0; xIndex < RESOLUTION; xIndex++) {
        const worldX = centerX + ((xIndex / (RESOLUTION - 1)) * 2 - 1) * halfWidth
        const horizontal = horizontalField[zIndex * RESOLUTION + xIndex]!
        const crest = 6.3 + noise(worldX * 0.16, worldZ * 0.16) * 1.35 + noise(worldX * 0.47, worldZ * 0.47) * 0.4
        const fade = Math.max(0, Math.min(1, (worldY - crest + 0.4) / 0.8))
        const openAboveWall = Math.max(horizontal, 0.8)
        const wallClearance = horizontal + (openAboveWall - horizontal) * (fade * fade * (3 - 2 * fade))
        const floor = 0.06 + noise(worldX * 0.35, worldZ * 0.35) * 0.08
        const clearance = Math.min(wallClearance, worldY - floor)
        const fieldIndex = zIndex * resolutionSquared + yIndex * RESOLUTION + xIndex
        surface.field[fieldIndex] = ISOLATION - clearance * 52
      }
    }
  }
  surface.blur(0.65)
  surface.update()
  const verticalRange = CAVE_HEIGHT + CAVE_FLOOR_MARGIN
  surface.scale.set(halfWidth, verticalRange / 2, halfDepth)
  surface.position.set(centerX, (CAVE_HEIGHT - CAVE_FLOOR_MARGIN) / 2, centerZ)
  surface.castShadow = true
  surface.receiveShadow = true
  return surface
}
