import { CAVE_GRID_SIZE, distanceToCaveFootprint } from './caveMap'
import { CELL_SIZE } from './movement'

export const CAVE_BLOCK_HALF_EXTENT = CELL_SIZE * 1.8
const BLOCK_BOTTOM = -3.2
export const CAVE_WALL_TOP = 3
export const CAVE_FLOOR_HEIGHT = 0.2

type CavePoint3 = { x: number; y: number; z: number }

function boxDistance(point: CavePoint3, center: CavePoint3, half: CavePoint3) {
  const x = Math.abs(point.x - center.x) - half.x
  const y = Math.abs(point.y - center.y) - half.y
  const z = Math.abs(point.z - center.z) - half.z
  return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0)
}

/** Negative is solid rock, positive is carved air. */
export function caveSolidDistance(point: CavePoint3, noiseOffset = 0) {
  const centerX = ((CAVE_GRID_SIZE - 1) * CELL_SIZE) / 2
  const blockCenterY = (CAVE_WALL_TOP + BLOCK_BOTTOM) / 2
  const blockHalfY = (CAVE_WALL_TOP - BLOCK_BOTTOM) / 2
  const block = boxDistance(
    point,
    { x: centerX, y: blockCenterY, z: centerX },
    { x: CAVE_BLOCK_HALF_EXTENT, y: blockHalfY, z: CAVE_BLOCK_HALF_EXTENT },
  )
  const footprintDistance = distanceToCaveFootprint(point.x, point.z) - noiseOffset
  const carveDistance = Math.max(footprintDistance, CAVE_FLOOR_HEIGHT - point.y)
  return Math.max(block, -carveDistance)
}
