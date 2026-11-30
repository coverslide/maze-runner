import { createNoise } from './noise'

export const SKY_BASE_HEIGHT = 4.2
export const SKY_CLOUD_THICKNESS = 2.6
export const SKY_VOID_Y = -24
export const SKY_FALL_DAMAGE_RATIO = 0.2
const ISLAND_MARGIN = 7
const HOLE_THRESHOLD = 0.38

export interface SkySafeZone {
  x: number
  z: number
  radius: number
}

export interface SkySurface {
  centerX: number
  centerZ: number
  radius: number
  heightAt: (x: number, z: number) => number
  /** Underside of the cloud slab, slightly uneven so it does not read as a plane. */
  bottomHeightAt: (x: number, z: number) => number
  hasGroundAt: (x: number, z: number) => boolean
  addSafeZone: (x: number, z: number, radius: number) => void
}

export function skyFallDamage(maxHealth: number) {
  return Math.max(1, Math.round(maxHealth * SKY_FALL_DAMAGE_RATIO))
}

/**
 * A finite cloud platform carved from two noise octaves. Holes are where the
 * combined noise crosses the threshold; outside the island there is no ground
 * at all. Safe zones keep spawns, exits and flattened props on solid cloud.
 */
export function createSkySurface(
  seed: number,
  centerX: number,
  centerZ: number,
  radius: number,
  safeZones: SkySafeZone[] = [],
): SkySurface {
  const shapeNoise = createNoise((seed ^ 0x9e3779b9) >>> 0)
  const detailNoise = createNoise((seed ^ 0x85ebca6b) >>> 0)
  const edgeNoise = createNoise((seed ^ 0xc2b2ae35) >>> 0)
  const islandRadius = Math.max(12, radius + ISLAND_MARGIN)
  const zones = safeZones.map((zone) => ({ ...zone }))

  const hasGroundAt = (x: number, z: number) => {
    for (const zone of zones) {
      if (Math.hypot(x - zone.x, z - zone.z) <= zone.radius) {
        return true
      }
    }

    const distance = Math.hypot(x - centerX, z - centerZ)
    const edge = islandRadius + edgeNoise(x * 0.08, z * 0.08) * 2.4

    if (distance > edge) {
      return false
    }

    const cloud = shapeNoise(x * 0.11, z * 0.11) * 0.7 + shapeNoise(x * 0.27, z * 0.27) * 0.3

    return cloud < HOLE_THRESHOLD
  }

  const heightAt = (x: number, z: number) => {
    if (!hasGroundAt(x, z)) {
      return SKY_VOID_Y
    }

    return SKY_BASE_HEIGHT + detailNoise(x * 0.16, z * 0.16) * 0.5 + detailNoise(x * 0.4, z * 0.4) * 0.16
  }

  const bottomHeightAt = (x: number, z: number) => {
    if (!hasGroundAt(x, z)) {
      return SKY_VOID_Y
    }

    return SKY_BASE_HEIGHT - SKY_CLOUD_THICKNESS + detailNoise(x * 0.13 + 4.7, z * 0.13 - 2.1) * 0.16
  }

  return {
    centerX,
    centerZ,
    radius: islandRadius,
    heightAt,
    bottomHeightAt,
    hasGroundAt,
    addSafeZone: (x, z, zoneRadius) => {
      zones.push({ x, z, radius: zoneRadius })
    },
  }
}
