import { THREE } from '@enable3d/phaser-extension'
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js'
import { createCaveFootprint, distanceToCaveFootprint, getCavePrismBounds } from './caveMap'
import { caveSolidDistance, CAVE_WALL_TOP } from './caveGeometry'
import { createPerlin3D } from './noise'
import type { Maze } from './generator'

const ISOLATION = 80
const FIELD_MARGIN = 2
const FIELD_BOTTOM = -4.2
const FIELD_TOP = CAVE_WALL_TOP + 1

/** Carve only generated rooms and links from one noisy, open-top solid prism. */
export function createCaveSurface(maze: Maze, material: THREE.Material) {
  const noise = createPerlin3D(() => 0.371)
  const footprint = createCaveFootprint(maze)
  const bounds = getCavePrismBounds(maze)
  const centerX = bounds.centerX
  const centerZ = bounds.centerZ
  const fieldHeight = FIELD_TOP - FIELD_BOTTOM
  const halfWidth = bounds.halfWidth + FIELD_MARGIN
  const halfDepth = bounds.halfDepth + FIELD_MARGIN
  const resolution = Math.min(160, Math.max(80, Math.ceil(Math.max(halfWidth, halfDepth) * 3.3)))
  // Cave interiors add substantially more triangles than the prism's exterior;
  // scale the MarchingCubes buffers with the field or update() truncates the mesh.
  const maxPolyCount = Math.max(180_000, Math.ceil(resolution * resolution * 24))
  const caveBump = (point: { x: number; y: number; z: number }) =>
    noise(point.x * 0.62, point.y * 0.62, point.z * 0.62) * 0.2 +
    noise(point.x * 1.31 + 7.3, point.y * 1.31, point.z * 1.31 - 4.1) * 0.07

  const surface = new MarchingCubes(resolution, material, false, false, maxPolyCount) as MarchingCubes & {
    field: Float32Array
    isolation: number
    blur(intensity?: number): void
    update(): void
  }
  surface.isolation = ISOLATION
  const resolutionSquared = resolution * resolution

  for (let zIndex = 0; zIndex < resolution; zIndex++) {
    const z = centerZ + ((zIndex / (resolution - 1)) * 2 - 1) * halfDepth
    for (let yIndex = 0; yIndex < resolution; yIndex++) {
      const y = FIELD_BOTTOM + (yIndex / (resolution - 1)) * fieldHeight
      for (let xIndex = 0; xIndex < resolution; xIndex++) {
        const x = centerX + ((xIndex / (resolution - 1)) * 2 - 1) * halfWidth
        const point = { x, y, z }
        const bump = caveBump(point)
        const carvedSolid = caveSolidDistance(point, footprint, bounds, bump)
        const fieldIndex = zIndex * resolutionSquared + yIndex * resolution + xIndex
        surface.field[fieldIndex] = ISOLATION + carvedSolid * 48
      }
    }
  }
  // Heavy blur can wash away thin solid ribs between neighboring cutters.
  surface.blur(0.06)
  surface.update()
  const positions = surface.geometry.getAttribute('position')
  const vertexCount = surface.geometry.drawRange.count
  const colors = new Float32Array(vertexCount * 3)
  const rock = new THREE.Color(0x69432e)
  const local = new THREE.Vector3()
  for (let index = 0; index < vertexCount; index++) {
    local.fromBufferAttribute(positions, index)
    const x = centerX + local.x * halfWidth
    const z = centerZ + local.z * halfDepth
    const isCave = distanceToCaveFootprint(x, z, footprint) < 0.9
    const grain = noise(x * 1.7, 0.4, z * 1.7) * 0.14
    const factor = isCave ? 1 + grain : 0
    colors[index * 3] = rock.r * factor
    colors[index * 3 + 1] = rock.g * factor
    colors[index * 3 + 2] = rock.b * factor
  }
  surface.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  surface.scale.set(halfWidth, fieldHeight / 2, halfDepth)
  surface.position.set(centerX, (FIELD_TOP + FIELD_BOTTOM) / 2, centerZ)
  surface.castShadow = false
  surface.receiveShadow = false
  return surface
}
