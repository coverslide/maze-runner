import { THREE } from '@enable3d/phaser-extension'
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js'
import { CAVE_GRID_SIZE } from './caveMap'
import { caveSolidDistance, CAVE_BLOCK_HALF_EXTENT, CAVE_WALL_TOP } from './caveGeometry'
import { CELL_SIZE } from './movement'
import { createPerlin3D } from './noise'

const RESOLUTION = 80
const ISOLATION = 80
const FIELD_HALF_WIDTH = CAVE_BLOCK_HALF_EXTENT + 2
const FIELD_BOTTOM = -4.2
const FIELD_TOP = CAVE_WALL_TOP + 1

/** Extruded, open-top carve from a deep solid block; the uncut base is the floor. */
export function createCaveSurface(material: THREE.Material) {
  const noise = createPerlin3D(() => 0.371)
  const centerX = ((CAVE_GRID_SIZE - 1) * CELL_SIZE) / 2
  const centerZ = centerX
  const fieldHeight = FIELD_TOP - FIELD_BOTTOM
  const halfWidth = FIELD_HALF_WIDTH
  const caveBump = (point: { x: number; y: number; z: number }) =>
    noise(point.x * 0.62, point.y * 0.62, point.z * 0.62) * 0.2 +
    noise(point.x * 1.31 + 7.3, point.y * 1.31, point.z * 1.31 - 4.1) * 0.07

  const surface = new MarchingCubes(RESOLUTION, material, false, false, 180_000) as MarchingCubes & {
    field: Float32Array
    isolation: number
    blur(intensity?: number): void
    update(): void
  }
  surface.isolation = ISOLATION
  const resolutionSquared = RESOLUTION * RESOLUTION

  for (let zIndex = 0; zIndex < RESOLUTION; zIndex++) {
    const z = centerZ + ((zIndex / (RESOLUTION - 1)) * 2 - 1) * halfWidth
    for (let yIndex = 0; yIndex < RESOLUTION; yIndex++) {
      const y = FIELD_BOTTOM + (yIndex / (RESOLUTION - 1)) * fieldHeight
      for (let xIndex = 0; xIndex < RESOLUTION; xIndex++) {
        const x = centerX + ((xIndex / (RESOLUTION - 1)) * 2 - 1) * halfWidth
        const point = { x, y, z }
        const bump = caveBump(point)
        // The cut is vertically unbounded above the floor, so every chamber is
        // open to the sky. The solid block below the cut leaves a continuous,
        // deliberately thick floor instead of sphere-cut holes.
        const carvedSolid = caveSolidDistance(point, bump)
        const fieldIndex = zIndex * resolutionSquared + yIndex * RESOLUTION + xIndex
        surface.field[fieldIndex] = ISOLATION + carvedSolid * 48
      }
    }
  }
  surface.blur(0.25)
  surface.update()
  surface.scale.set(halfWidth, fieldHeight / 2, halfWidth)
  surface.position.set(centerX, (FIELD_TOP + FIELD_BOTTOM) / 2, centerZ)
  surface.castShadow = true
  surface.receiveShadow = true
  return surface
}
