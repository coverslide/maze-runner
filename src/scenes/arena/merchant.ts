export interface MerchantPoint {
  x: number
  z: number
}

export interface MerchantFitPoint extends MerchantPoint {
  radius: number
}

export interface MerchantArenaBounds {
  width: number
  depth: number
  spawn?: MerchantPoint
  exit?: MerchantPoint
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/** Choose a four-table stall row that stays clear of the spawn and exit. */
export const chooseOutdoorMerchantSpot = ({ width, depth, spawn, exit }: MerchantArenaBounds): MerchantPoint => {
  const playerSpawn = spawn ?? { x: Math.floor(width / 2), z: depth - 3 }
  const arenaExit = exit ?? { x: Math.floor(width / 2), z: 2 }
  const maxX = Math.max(4, width - 12)
  const maxZ = Math.max(4, depth - 5)
  const offsets = [
    [-8, -6],
    [5, -6],
    [-8, -4],
    [5, -4],
    [-8, 2],
    [5, 2],
  ]
  let best = { x: 4, z: 4 }
  let bestScore = -Infinity

  for (const [dx, dz] of offsets) {
    const x = clamp(playerSpawn.x + dx, 4, maxX)
    const z = clamp(playerSpawn.z + dz, 4, maxZ)
    const rowCenterX = x + 5
    const rowCenterZ = z + 0.5
    const toExit = Math.hypot(rowCenterX - (arenaExit.x + 0.5), rowCenterZ - (arenaExit.z + 0.5))
    const toSpawn = Math.hypot(rowCenterX - (playerSpawn.x + 0.5), rowCenterZ - (playerSpawn.z + 0.5))
    const score = Math.min(toExit, toSpawn * 1.5)
    if (score > bestScore) {
      bestScore = score
      best = { x, z }
    }
  }

  return best
}

export const merchantMarketLayout = (spot: MerchantPoint, index = 0) => ({
  table: { x: spot.x + index * 3, z: spot.z },
  ware: { x: spot.x + index * 3 + 0.5, z: spot.z + 0.5 },
  rowCenter: { x: spot.x + 5, z: spot.z + 0.5 },
  npc: { x: spot.x + 5, z: spot.z - 1.5 },
})

/** Fit a broad flat merchant floor around its spawn, exit, props and market. */
export const fitMerchantCylinder = (points: MerchantFitPoint[], fallback: MerchantPoint & { radius: number }) => {
  if (!points.length) return fallback

  const minX = Math.min(...points.map((point) => point.x - point.radius))
  const maxX = Math.max(...points.map((point) => point.x + point.radius))
  const minZ = Math.min(...points.map((point) => point.z - point.radius))
  const maxZ = Math.max(...points.map((point) => point.z + point.radius))
  const x = (minX + maxX) / 2
  const z = (minZ + maxZ) / 2
  const radius = Math.max(...points.map((point) => Math.hypot(point.x - x, point.z - z) + point.radius), 1)
  return { x, z, radius: radius + 6 }
}
