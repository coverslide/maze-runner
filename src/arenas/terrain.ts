import { THREE } from '@enable3d/phaser-extension'
import type { ArenaTheme } from './types'
import { createNoise } from './noise'
import { createSkySurface, SKY_VOID_Y, type SkySafeZone } from './sky'
import { outdoorBowlHeight, outdoorTunnelBlend } from './bowl'

const TERRAIN_SIZE = 520
const TERRAIN_SEGMENTS = 260
const SKY_RADIUS = 520

export interface TestTerrain {
  heightAt: (x: number, z: number) => number
  /** False where terrain has a hole or void; outdoor rolling terrain omits this. */
  hasGroundAt?: (x: number, z: number) => boolean
  /**
   * Levels the ground under a footprint, blending back into the natural
   * landscape over a gradient. Returns the flattened height at the center.
   */
  flatten: (x: number, z: number, radius: number) => number
  dispose: () => void
}

interface FlattenZone {
  x: number
  z: number
  radius: number
  height: number
}

export interface TerrainCylinder {
  x: number
  z: number
  radius: number
}

export interface TerrainBounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  /** Circular playable boundary; the bowl and invisible wall share it. */
  cylinder?: TerrainCylinder
  /** Exit aligned corridor cut through the raised outdoor rim. */
  tunnel?: { x: number; z: number; width: number; flatWidth: number }
  /** Sky islands keep these spots solid cloud. */
  safeZones?: SkySafeZone[]
}

const smoothstep = (t: number) => t * t * (3 - 2 * t)
// The bowl starts rising from its center; the shallow continuation beyond the
// playable rim keeps the terrain mesh from ending at the invisible wall.
const BOWL_RAMP = 26

/**
 * Sky arena: a finite white cloud shelf carved by noise. Quads whose corners
 * fall inside a hole or outside the island are omitted from the mesh, leaving
 * empty space around and through the cloud.
 */
export function createSkyTerrain(scene: THREE.Scene, seed = 0x51f15e, bounds?: TerrainBounds): TestTerrain {
  const cylinder = bounds?.cylinder
  const centerX = cylinder?.x ?? (bounds ? (bounds.minX + bounds.maxX) / 2 : 0)
  const centerZ = cylinder?.z ?? (bounds ? (bounds.minZ + bounds.maxZ) / 2 : 0)
  const radius =
    cylinder?.radius ??
    (bounds ? Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / 2 : TERRAIN_SIZE * 0.05)
  const surface = createSkySurface(seed >>> 0, centerX, centerZ, radius, bounds?.safeZones)
  const size = surface.radius * 2 + 12
  const segments = 160
  const row = segments + 1
  const step = size / segments
  const vertexCount = row * row
  const topPositions = new Float32Array(vertexCount * 3)
  const bottomPositions = new Float32Array(vertexCount * 3)
  const solid = new Uint8Array(vertexCount)

  for (let iz = 0; iz <= segments; iz += 1) {
    for (let ix = 0; ix <= segments; ix += 1) {
      const index = iz * row + ix
      const x = centerX - size / 2 + ix * step
      const z = centerZ - size / 2 + iz * step
      const hasGround = surface.hasGroundAt(x, z)
      solid[index] = hasGround ? 1 : 0
      topPositions[index * 3] = x
      topPositions[index * 3 + 1] = hasGround ? surface.heightAt(x, z) : SKY_VOID_Y
      topPositions[index * 3 + 2] = z
      bottomPositions[index * 3] = x
      bottomPositions[index * 3 + 1] = hasGround ? surface.bottomHeightAt(x, z) : SKY_VOID_Y
      bottomPositions[index * 3 + 2] = z
    }
  }

  const cellSolid = (ix: number, iz: number) => {
    if (ix < 0 || ix >= segments || iz < 0 || iz >= segments) {
      return false
    }

    const a = iz * row + ix
    return Boolean(solid[a] && solid[a + 1] && solid[a + row] && solid[a + row + 1])
  }

  const topIndices: number[] = []
  const bottomIndices: number[] = []

  for (let iz = 0; iz < segments; iz += 1) {
    for (let ix = 0; ix < segments; ix += 1) {
      if (!cellSolid(ix, iz)) {
        continue
      }

      const a = iz * row + ix
      const b = a + 1
      const c = a + row
      const d = c + 1

      topIndices.push(a, c, b, b, c, d)
      bottomIndices.push(a, b, c, b, d, c)
    }
  }

  const sidePositions: number[] = []
  const sideIndices: number[] = []
  const bevel = Math.max(0.32, step * 1.2)

  const addQuad = (points: ReadonlyArray<readonly [number, number, number]>) => {
    const offset = sidePositions.length / 3

    for (const [x, y, z] of points) {
      sidePositions.push(x, y, z)
    }

    sideIndices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3)
  }

  const addTriangle = (points: ReadonlyArray<readonly [number, number, number]>) => {
    const offset = sidePositions.length / 3

    for (const [x, y, z] of points) {
      sidePositions.push(x, y, z)
    }

    sideIndices.push(offset, offset + 1, offset + 2)
  }

  const addWall = (first: number, second: number, outX: number, outZ: number) => {
    const firstOffsetX = outX * bevel
    const firstOffsetZ = outZ * bevel
    const topDrop = bevel * 0.55
    const topFirst = [topPositions[first * 3], topPositions[first * 3 + 1], topPositions[first * 3 + 2]] as const
    const topSecond = [topPositions[second * 3], topPositions[second * 3 + 1], topPositions[second * 3 + 2]] as const
    const bottomFirst = [topFirst[0], bottomPositions[first * 3 + 1], topFirst[2]] as const
    const bottomSecond = [topSecond[0], bottomPositions[second * 3 + 1], topSecond[2]] as const
    const topLipFirst = [topFirst[0] + firstOffsetX, topFirst[1] - topDrop, topFirst[2] + firstOffsetZ] as const
    const topLipSecond = [topSecond[0] + firstOffsetX, topSecond[1] - topDrop, topSecond[2] + firstOffsetZ] as const
    const bottomLipFirst = [
      bottomFirst[0] + firstOffsetX,
      bottomFirst[1] + topDrop,
      bottomFirst[2] + firstOffsetZ,
    ] as const
    const bottomLipSecond = [
      bottomSecond[0] + firstOffsetX,
      bottomSecond[1] + topDrop,
      bottomSecond[2] + firstOffsetZ,
    ] as const

    addQuad([topFirst, topSecond, topLipSecond, topLipFirst])
    addQuad([topLipFirst, topLipSecond, bottomLipSecond, bottomLipFirst])
    addQuad([bottomLipFirst, bottomLipSecond, bottomSecond, bottomFirst])
  }

  const addCorner = (vertex: number, outAX: number, outAZ: number, outBX: number, outBZ: number) => {
    const top = [topPositions[vertex * 3], topPositions[vertex * 3 + 1], topPositions[vertex * 3 + 2]] as const
    const bottomY = bottomPositions[vertex * 3 + 1]
    const drop = bevel * 0.55
    const topA = [top[0] + outAX * bevel, top[1] - drop, top[2] + outAZ * bevel] as const
    const topB = [top[0] + outBX * bevel, top[1] - drop, top[2] + outBZ * bevel] as const
    const bottomA = [topA[0], bottomY + drop, topA[2]] as const
    const bottomB = [topB[0], bottomY + drop, topB[2]] as const

    addTriangle([top, topA, topB])
    addQuad([topA, topB, bottomB, bottomA])
    addTriangle([[top[0], bottomY, top[2]], bottomB, bottomA])
  }

  for (let iz = 0; iz < segments; iz += 1) {
    for (let ix = 0; ix < segments; ix += 1) {
      if (!cellSolid(ix, iz)) {
        continue
      }

      const a = iz * row + ix
      const b = a + 1
      const c = a + row
      const d = c + 1
      const west = !cellSolid(ix - 1, iz)
      const east = !cellSolid(ix + 1, iz)
      const north = !cellSolid(ix, iz - 1)
      const south = !cellSolid(ix, iz + 1)

      if (east) addWall(b, d, 1, 0)
      if (west) addWall(a, c, -1, 0)
      if (south) addWall(c, d, 0, 1)
      if (north) addWall(a, b, 0, -1)

      if (west && north) addCorner(a, -1, 0, 0, -1)
      if (east && north) addCorner(b, 1, 0, 0, -1)
      if (west && south) addCorner(c, -1, 0, 0, 1)
      if (east && south) addCorner(d, 1, 0, 0, 1)
    }
  }

  const topGeometry = new THREE.BufferGeometry()
  topGeometry.setAttribute('position', new THREE.BufferAttribute(topPositions, 3))
  topGeometry.setIndex(topIndices)
  topGeometry.computeVertexNormals()

  const bottomGeometry = new THREE.BufferGeometry()
  bottomGeometry.setAttribute('position', new THREE.BufferAttribute(bottomPositions, 3))
  bottomGeometry.setIndex(bottomIndices)
  bottomGeometry.computeVertexNormals()

  const sideGeometry = new THREE.BufferGeometry()
  sideGeometry.setAttribute('position', new THREE.Float32BufferAttribute(sidePositions, 3))
  sideGeometry.setIndex(sideIndices)
  sideGeometry.computeVertexNormals()

  const topMaterial = new THREE.MeshStandardMaterial({
    color: '#f7fbff',
    roughness: 0.95,
    metalness: 0,
    side: THREE.DoubleSide,
    emissive: '#dff4ff',
    emissiveIntensity: 0.08,
  })
  const bottomMaterial = new THREE.MeshStandardMaterial({
    color: '#d8edff',
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
    emissive: '#bfe3ff',
    emissiveIntensity: 0.05,
  })
  const sideMaterial = new THREE.MeshStandardMaterial({
    color: '#e8f6ff',
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  })

  const top = new THREE.Mesh(topGeometry, topMaterial)
  const bottom = new THREE.Mesh(bottomGeometry, bottomMaterial)
  const sides = new THREE.Mesh(sideGeometry, sideMaterial)
  top.receiveShadow = true
  bottom.receiveShadow = true

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(SKY_RADIUS, 24, 12),
    new THREE.MeshBasicMaterial({ color: '#c8ebff', side: THREE.BackSide, depthWrite: false, fog: false }),
  )
  sky.renderOrder = -10

  const group = new THREE.Group()
  group.add(top, bottom, sides, sky)
  scene.add(group)

  return {
    heightAt: surface.heightAt,
    hasGroundAt: surface.hasGroundAt,
    flatten: (x, z, flattenRadius) => {
      surface.addSafeZone(x, z, flattenRadius)
      return surface.heightAt(x, z)
    },
    dispose: () => {
      scene.remove(group)
      topGeometry.dispose()
      bottomGeometry.dispose()
      sideGeometry.dispose()
      topMaterial.dispose()
      bottomMaterial.dispose()
      sideMaterial.dispose()
      ;(sky.geometry as THREE.BufferGeometry).dispose()
      ;(sky.material as THREE.Material).dispose()
    },
  }
}

/**
 * Outdoor test landscape: a single Perlin mesh with a wide, shallow cylindrical
 * bowl and an invisible wall sharing the same circle, plus a sky dome. Heights
 * are sampled by the player controller.
 */
export function createTestTerrain(
  scene: THREE.Scene,
  seed = 0x51f15e,
  theme: ArenaTheme = 'verdant',
  bounds?: TerrainBounds,
): TestTerrain {
  if (theme === 'sky') {
    return createSkyTerrain(scene, seed, bounds)
  }

  const infernal = theme === 'infernal'
  const city = theme === 'city'
  const noise = createNoise(seed >>> 0)
  const group = new THREE.Group()

  const cylinder = bounds?.cylinder

  const baseHeightAt = (x: number, z: number) => {
    let height = 0
    let amplitude = 1
    let frequency = 0.012

    for (let octave = 0; octave < 4; octave += 1) {
      height += noise(x * frequency, z * frequency) * amplitude
      amplitude *= 0.5
      frequency *= 2.1
    }

    // Mild rolling ground stays independent from the steep exterior wall.
    return 1.5 + height * 3.2
  }

  const flattenZones: FlattenZone[] = []

  const flattenInfluence = (zone: FlattenZone, x: number, z: number) => {
    const distance = Math.hypot(x - zone.x, z - zone.z)

    if (distance >= zone.radius) {
      return 0
    }

    // Flat under the structure, then a smooth ramp back into the hills.
    const inner = zone.radius * 0.62

    if (distance <= inner) {
      return 1
    }

    return smoothstep((zone.radius - distance) / Math.max(0.001, zone.radius - inner))
  }

  const flattenHeightAt = (x: number, z: number) => {
    const height = baseHeightAt(x, z)
    let strongest = 0
    let target = height

    for (const zone of flattenZones) {
      const influence = flattenInfluence(zone, x, z)

      if (influence > strongest) {
        strongest = influence
        target = zone.height
      }
    }

    return height + (target - height) * strongest
  }

  const tunnelCoordinatesAt = (x: number, z: number) => {
    const tunnel = bounds?.tunnel

    if (!cylinder || !tunnel) {
      return undefined
    }

    const exitX = tunnel.x - cylinder.x
    const exitZ = tunnel.z - cylinder.z
    const exitLength = Math.hypot(exitX, exitZ)

    if (exitLength <= 0.001) {
      return undefined
    }

    const directionX = exitX / exitLength
    const directionZ = exitZ / exitLength
    const dx = x - cylinder.x
    const dz = z - cylinder.z
    return {
      along: dx * directionX + dz * directionZ,
      across: dx * directionZ - dz * directionX,
    }
  }

  const tunnelBlendAt = (x: number, z: number) => {
    const tunnel = bounds?.tunnel
    const coordinates = tunnelCoordinatesAt(x, z)

    if (!cylinder || !tunnel || !coordinates) {
      return 0
    }

    return outdoorTunnelBlend(coordinates.along, coordinates.across, cylinder.radius, tunnel.width, tunnel.flatWidth)
  }

  const bowlHeightAt = (x: number, z: number) => {
    if (!bounds) {
      return 0
    }

    if (cylinder) {
      const dx = x - cylinder.x
      const dz = z - cylinder.z
      const distance = Math.hypot(dx, dz)
      const tunnel = bounds?.tunnel

      if (tunnel) {
        const coordinates = tunnelCoordinatesAt(x, z)

        if (coordinates) {
          return outdoorBowlHeight(
            distance,
            cylinder.radius,
            coordinates.along,
            coordinates.across,
            tunnel.width,
            tunnel.flatWidth,
          )
        }
      }

      return outdoorBowlHeight(distance, cylinder.radius, -1, Infinity, 0, 0)
    }

    // Fallback for callers without a cylinder: a rounded rectangular rim keeps
    // the old behaviour available while the arena boundary is being prepared.
    const dx = Math.max(bounds.minX - x, x - bounds.maxX, 0)
    const dz = Math.max(bounds.minZ - z, z - bounds.maxZ, 0)

    if (dx <= 0 && dz <= 0) {
      return 0
    }

    return smoothstep(Math.min(1, Math.hypot(dx, dz) / BOWL_RAMP)) * 6
  }

  // The exterior wall is added after building pads are flattened so a pad near
  // the playable edge can never flatten terrain beyond the invisible boundary.
  const tunnelFloorHeight = bounds?.tunnel ? baseHeightAt(bounds.tunnel.x, bounds.tunnel.z) : 0
  const heightAt = (x: number, z: number) => {
    const terrainHeight = flattenHeightAt(x, z)
    const tunnelBlend = tunnelBlendAt(x, z)
    const levelledHeight = terrainHeight + (tunnelFloorHeight - terrainHeight) * tunnelBlend
    return levelledHeight + bowlHeightAt(x, z)
  }

  // One terrain mesh only: the old implementation layered a second, coarser
  // plane underneath this one, which read as two overlapping terrains.
  const terrainGeometry = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS)
  terrainGeometry.rotateX(-Math.PI / 2)
  const terrainPositions = terrainGeometry.getAttribute('position') as THREE.BufferAttribute

  for (let index = 0; index < terrainPositions.count; index += 1) {
    terrainPositions.setY(index, heightAt(terrainPositions.getX(index), terrainPositions.getZ(index)))
  }

  terrainGeometry.computeVertexNormals()

  const textureCanvas = document.createElement('canvas')
  textureCanvas.width = 512
  textureCanvas.height = 512
  const textureCtx = textureCanvas.getContext('2d')

  if (textureCtx) {
    const image = textureCtx.createImageData(512, 512)
    const colors = infernal
      ? [
          { at: 0, color: [46, 18, 16] },
          { at: 0.35, color: [72, 25, 20] },
          { at: 0.62, color: [95, 34, 25] },
          { at: 0.82, color: [122, 48, 32] },
          { at: 1, color: [168, 74, 48] },
        ]
      : city
        ? [
            { at: 0, color: [78, 83, 88] },
            { at: 0.35, color: [105, 111, 116] },
            { at: 0.62, color: [126, 130, 133] },
            { at: 0.82, color: [146, 148, 149] },
            { at: 1, color: [190, 192, 193] },
          ]
        : [
            { at: 0, color: [88, 104, 57] },
            { at: 0.35, color: [105, 126, 66] },
            { at: 0.62, color: [112, 116, 92] },
            { at: 0.82, color: [126, 126, 126] },
            { at: 1, color: [230, 235, 240] },
          ]

    const colorAt = (height: number) => {
      const t = Math.max(0, Math.min(1, (height + 3) / 16))

      for (let index = 1; index < colors.length; index += 1) {
        const previous = colors[index - 1]
        const next = colors[index]

        if (t <= next.at) {
          const local = (t - previous.at) / Math.max(0.001, next.at - previous.at)
          return previous.color.map((channel, channelIndex) => channel + (next.color[channelIndex] - channel) * local)
        }
      }

      return colors[colors.length - 1].color
    }

    for (let y = 0; y < 512; y += 1) {
      for (let x = 0; x < 512; x += 1) {
        const worldX = (x / 511 - 0.5) * TERRAIN_SIZE
        const worldZ = (y / 511 - 0.5) * TERRAIN_SIZE
        const color = colorAt(heightAt(worldX, worldZ))
        const grain = (noise(worldX * 0.35, worldZ * 0.35) * 0.5 + 0.5) * 18 - 9
        const offset = (y * 512 + x) * 4
        image.data[offset] = Math.max(0, Math.min(255, color[0] + grain))
        image.data[offset + 1] = Math.max(0, Math.min(255, color[1] + grain))
        image.data[offset + 2] = Math.max(0, Math.min(255, color[2] + grain))
        image.data[offset + 3] = 255
      }
    }

    textureCtx.putImageData(image, 0, 0)
  }

  const terrainTexture = new THREE.CanvasTexture(textureCanvas)
  terrainTexture.colorSpace = THREE.SRGBColorSpace
  terrainTexture.wrapS = THREE.RepeatWrapping
  terrainTexture.wrapT = THREE.RepeatWrapping

  const terrainMaterial = new THREE.MeshStandardMaterial({
    map: terrainTexture,
    roughness: 0.96,
    metalness: 0,
  })
  const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial)
  terrain.receiveShadow = true
  group.add(terrain)

  const skyCanvas = document.createElement('canvas')
  skyCanvas.width = 2
  skyCanvas.height = 256
  const skyCtx = skyCanvas.getContext('2d')

  if (skyCtx) {
    const gradient = skyCtx.createLinearGradient(0, 0, 0, 256)

    if (infernal) {
      gradient.addColorStop(0, '#230303')
      gradient.addColorStop(0.55, '#6d120c')
      gradient.addColorStop(0.78, '#c2410c')
      gradient.addColorStop(1, '#2b0a07')
    } else if (city) {
      gradient.addColorStop(0, '#263747')
      gradient.addColorStop(0.55, '#8095a4')
      gradient.addColorStop(0.78, '#c4c6c0')
      gradient.addColorStop(1, '#555d63')
    } else {
      gradient.addColorStop(0, '#477bb5')
      gradient.addColorStop(0.55, '#a9cbe3')
      gradient.addColorStop(0.78, '#e4d7c6')
      gradient.addColorStop(1, '#716a62')
    }
    skyCtx.fillStyle = gradient
    skyCtx.fillRect(0, 0, 2, 256)
  }

  const skyTexture = new THREE.CanvasTexture(skyCanvas)
  skyTexture.colorSpace = THREE.SRGBColorSpace
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(SKY_RADIUS, 32, 16),
    new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide, depthWrite: false, fog: false }),
  )
  sky.renderOrder = -10
  group.add(sky)

  scene.add(group)

  return {
    heightAt,
    flatten: (x: number, z: number, radius: number) => {
      // Sample the pad height without the boundary bowl; the bowl is added back
      // afterwards so flattening near the edge cannot lower the cliff.
      const height = flattenHeightAt(x, z)
      flattenZones.push({ x, z, radius, height })

      for (let index = 0; index < terrainPositions.count; index += 1) {
        const vertexX = terrainPositions.getX(index)
        const vertexZ = terrainPositions.getZ(index)

        if (Math.hypot(vertexX - x, vertexZ - z) < radius) {
          terrainPositions.setY(index, heightAt(vertexX, vertexZ))
        }
      }

      terrainPositions.needsUpdate = true
      terrainGeometry.computeVertexNormals()
      return heightAt(x, z)
    },
    dispose: () => {
      scene.remove(group)
      terrainGeometry.dispose()
      terrainMaterial.dispose()
      terrainTexture.dispose()
      ;(sky.geometry as THREE.BufferGeometry).dispose()
      ;(sky.material as THREE.Material).dispose()
      skyTexture.dispose()
    },
  }
}
