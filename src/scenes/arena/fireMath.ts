import { cellKey } from '../../levels/types'

export interface FireZone {
  x: number
  z: number
  radius: number
}

export interface FireSizedTarget {
  x: number
  z: number
  halfWidth: number
}

export const FIRE_AVOID_PADDING = 0.55

/** Nearest hazard whose edge is within `halfWidth + 0.9` of the target. */
export function nearestFireThreat<T extends FireZone>(hazards: readonly T[], x: number, z: number, halfWidth: number) {
  let nearest: T | undefined
  let nearestDistance = Infinity
  const margin = halfWidth + 0.9

  for (const hazard of hazards) {
    const distance = Math.hypot(x - hazard.x, z - hazard.z) - hazard.radius

    if (distance < margin && distance < nearestDistance) {
      nearest = hazard
      nearestDistance = distance
    }
  }

  return nearest
}

/**
 * True when a step would enter a hazard without moving closer to its exit.
 * Moving outward from a hazard is allowed so trapped enemies can escape.
 */
export function fireAvoidsStep(
  hazards: readonly FireZone[],
  fromX: number,
  fromZ: number,
  nextX: number,
  nextZ: number,
  halfWidth: number,
  padding = FIRE_AVOID_PADDING,
) {
  for (const hazard of hazards) {
    const nextDistance = Math.hypot(nextX - hazard.x, nextZ - hazard.z)
    const threshold = hazard.radius + halfWidth + padding

    if (nextDistance >= threshold) {
      continue
    }

    const currentDistance = Math.hypot(fromX - hazard.x, fromZ - hazard.z)

    // Allow movement that clearly increases clearance; block steps deeper in or
    // sideways while still inside the danger radius.
    if (nextDistance <= currentDistance + 0.01) {
      return true
    }
  }

  return false
}

/** A grid cell is safe only when it clears every hazard plus padding. */
export function fireCellSafe(
  hazards: readonly FireZone[],
  target: FireSizedTarget,
  x: number,
  z: number,
  tileSize: number,
  padding = FIRE_AVOID_PADDING,
) {
  const centerX = (x + 0.5) * tileSize
  const centerZ = (z + 0.5) * tileSize

  for (const hazard of hazards) {
    const clearance = hazard.radius + target.halfWidth + padding

    if (Math.hypot(centerX - hazard.x, centerZ - hazard.z) < clearance) {
      return false
    }
  }

  return true
}

/**
 * Breadth-first search for the nearest cell outside every fire patch. Paths may
 * cross fire, but the caller's walkability test handles walls and arena bounds.
 */
export function findFireEscapeTarget(
  hazards: readonly FireZone[],
  target: FireSizedTarget,
  tileSize: number,
  isWalkable: (x: number, z: number) => boolean,
) {
  const startX = Math.floor(target.x / tileSize)
  const startZ = Math.floor(target.z / tileSize)
  const visited = new Set<string>([cellKey(startX, 1, startZ)])
  const queue: Array<{ x: number; z: number; firstX: number; firstZ: number }> = []
  const directions = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const

  for (const [dx, dz] of directions) {
    const x = startX + dx
    const z = startZ + dz

    if (!isWalkable(x, z)) {
      continue
    }

    const key = cellKey(x, 1, z)
    visited.add(key)
    queue.push({ x, z, firstX: x, firstZ: z })
  }

  for (let head = 0; head < queue.length && visited.size < 900; head += 1) {
    const cell = queue[head]

    if (fireCellSafe(hazards, target, cell.x, cell.z, tileSize)) {
      return { x: (cell.firstX + 0.5) * tileSize, z: (cell.firstZ + 0.5) * tileSize }
    }

    for (const [dx, dz] of directions) {
      const x = cell.x + dx
      const z = cell.z + dz

      if (!isWalkable(x, z)) {
        continue
      }

      const key = cellKey(x, 1, z)

      if (visited.has(key)) {
        continue
      }

      visited.add(key)
      queue.push({ x, z, firstX: cell.firstX, firstZ: cell.firstZ })
    }
  }

  return undefined
}
