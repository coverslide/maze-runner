import { THREE } from '@enable3d/phaser-extension'
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js'
import { createPerlin3D } from './noise'
import { CELL_SIZE } from './movement'
import { CAVE_GRID_SIZE } from './caveMap'

const RESOLUTION = 72
const ISOLATION = 80
const WALL_BLOCK_HALF_EXTENT = CELL_SIZE * 1.8
const BLOCK_TOP = 5.8
const FIELD_BOTTOM = -1
const FIELD_TOP = 7.4
const ROOM_RADIUS = CELL_SIZE * 0.43
const ROOM_VERTICAL_RADIUS = 3.5
const PASSAGE_RADIUS = 1.35
const PASSAGE_CENTER_Y = 1.75

type Point3 = { x: number; y: number; z: number }

function boxDistance(point: Point3, center: Point3, half: Point3) {
  const x = Math.abs(point.x - center.x) - half.x
  const y = Math.abs(point.y - center.y) - half.y
  const z = Math.abs(point.z - center.z) - half.z
  return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0)
}

function roomDistance(point: Point3, center: Point3) {
  const x = (point.x - center.x) / ROOM_RADIUS
  const y = (point.y - center.y) / ROOM_VERTICAL_RADIUS
  const z = (point.z - center.z) / ROOM_RADIUS
  return (Math.hypot(x, y, z) - 1) * ROOM_RADIUS
}

function bumpySphereDistance(point: Point3, center: Point3, bump: number) {
  return Math.hypot(point.x - center.x, point.y - center.y, point.z - center.z) - PASSAGE_RADIUS - bump
}

function passageCutters() {
  const centers: Point3[] = []
  for (let row = 0; row < CAVE_GRID_SIZE; row++) {
    for (let column = 0; column < CAVE_GRID_SIZE; column++) {
      const from = { x: column * CELL_SIZE, z: row * CELL_SIZE }
      const neighbors = [
        ...(column < CAVE_GRID_SIZE - 1 ? [{ x: from.x + CELL_SIZE, z: from.z }] : []),
        ...(row < CAVE_GRID_SIZE - 1 ? [{ x: from.x, z: from.z + CELL_SIZE }] : []),
      ]
      for (const to of neighbors) {
        const distance = Math.hypot(to.x - from.x, to.z - from.z)
        const steps = Math.ceil(distance / (PASSAGE_RADIUS * 0.72))
        for (let step = 0; step <= steps; step++) {
          const t = step / steps
          centers.push({
            x: from.x + (to.x - from.x) * t,
            y: PASSAGE_CENTER_Y,
            z: from.z + (to.z - from.z) * t,
          })
        }
      }
    }
  }
  return centers
}

/** Start as one solid block; subtract noisy chamber and icosphere-chain SDFs. */
export function createCaveSurface(material: THREE.Material) {
  const noise = createPerlin3D(() => 0.371)
  const cutters = passageCutters()
  const blockCenter = {
    x: ((CAVE_GRID_SIZE - 1) * CELL_SIZE) / 2,
    y: BLOCK_TOP / 2,
    z: ((CAVE_GRID_SIZE - 1) * CELL_SIZE) / 2,
  }
  const blockHalf = { x: WALL_BLOCK_HALF_EXTENT, y: BLOCK_TOP / 2, z: WALL_BLOCK_HALF_EXTENT }
  const halfWidth = WALL_BLOCK_HALF_EXTENT
  const centerX = blockCenter.x
  const centerZ = blockCenter.z
  const fieldHeight = FIELD_TOP - FIELD_BOTTOM
  const caveBump = (point: Point3) =>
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
        let voidDistance = Number.POSITIVE_INFINITY
        for (let row = 0; row < CAVE_GRID_SIZE; row++) {
          for (let column = 0; column < CAVE_GRID_SIZE; column++) {
            voidDistance = Math.min(
              voidDistance,
              roomDistance(point, {
                x: column * CELL_SIZE,
                y: ROOM_VERTICAL_RADIUS,
                z: row * CELL_SIZE,
              }),
            )
          }
        }
        const bump = caveBump(point)
        for (const cutter of cutters) {
          voidDistance = Math.min(voidDistance, bumpySphereDistance(point, cutter, bump))
        }
        voidDistance -= bump
        const block = boxDistance(point, blockCenter, blockHalf)
        const carvedSolid = Math.max(block, -voidDistance)
        const fieldIndex = zIndex * resolutionSquared + yIndex * RESOLUTION + xIndex
        surface.field[fieldIndex] = ISOLATION + carvedSolid * 48
      }
    }
  }
  surface.blur(0.3)
  surface.update()
  surface.scale.set(halfWidth, fieldHeight / 2, halfWidth)
  surface.position.set(centerX, (FIELD_TOP + FIELD_BOTTOM) / 2, centerZ)
  surface.castShadow = true
  surface.receiveShadow = true
  return surface
}
