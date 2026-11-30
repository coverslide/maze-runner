import * as THREE from 'three'
import type { ArenaConfig } from '../../arenas/types'
import type { TestTerrain, TerrainCylinder } from '../../arenas/terrain'
import { createRng, hashString } from '../../arenas/random'
import { cellKey } from '../../levels/types'
import type { PropDefinition } from '../../props/types'
import { getArenaIndex, getRunSeed } from '../../run/state'
import { groundHeightAt } from './geometry'
import { ParticleSystem } from './particles'
import { getParticleTexture } from './textures'
import { FIRE_AVOID_PADDING, findFireEscapeTarget, fireAvoidsStep, nearestFireThreat } from './fireMath'

const FIRE_TICK_INTERVAL = 0.5
const FIRE_PLAYER_DAMAGE = 6
const FIRE_ENEMY_DAMAGE_RATIO = 0.05

interface FireHazard {
  x: number
  z: number
  /** Visual origin; building fires can sit above the ground. */
  y: number
  radius: number
  phase: number
  emitTimer: number
  glow: THREE.Sprite
  core: THREE.Sprite
  flame: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>
  flameCore: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>
}

export interface FireProp {
  x: number
  z: number
  definition: PropDefinition
}

export interface FireEnemy {
  x: number
  z: number
  halfWidth: number
  maxHp: number
  dying: boolean
}

/** Damaging infernal fire patches, their visuals and enemy avoidance queries. */
export class FireSystem {
  private readonly scene: THREE.Scene
  private readonly particles: ParticleSystem
  private readonly hazards: FireHazard[] = []
  private readonly blockedCells = new Set<string>()
  private readonly vents: Array<{ x: number; y: number; z: number }> = []
  private ventTimer = 0
  private damageTimer = 0
  private detailGlows = true

  constructor(scene: THREE.Scene, particles: ParticleSystem) {
    this.scene = scene
    this.particles = particles
  }

  hasBlockedCell(key: string) {
    return this.blockedCells.has(key)
  }

  /** Snapshot of damaging fire patches for the debug overlay. */
  debugHazards() {
    return this.hazards.map((hazard) => ({
      x: hazard.x,
      y: hazard.y,
      z: hazard.z,
      radius: hazard.radius,
    }))
  }

  setDetailGlows(enabled: boolean) {
    this.detailGlows = enabled
  }

  async spawn(
    arena: ArenaConfig,
    terrain: TestTerrain,
    props: readonly FireProp[],
    tileSize: number,
    cylinder: TerrainCylinder | undefined,
    isBuilding: (id: string) => boolean,
    isSolid: (x: number, z: number) => boolean,
    spawnBonfire: (x: number, z: number) => Promise<void>,
  ) {
    const margin = 6
    const midX = Math.round(arena.width / 2)
    const midZ = Math.round(arena.depth / 2)
    const spawn = arena.spawn ?? { x: midX, z: arena.depth - 3 }
    const exit = arena.exit ?? { x: midX, z: 2 }
    const points = [
      { x: margin, z: margin },
      { x: midX, z: margin },
      { x: arena.width - margin, z: margin },
      { x: margin, z: midZ },
      { x: arena.width - margin, z: midZ },
      { x: margin, z: arena.depth - margin },
      { x: midX, z: arena.depth - margin },
      { x: arena.width - margin, z: arena.depth - margin },
    ]

    for (const point of points) {
      if (Math.hypot(point.x - spawn.x, point.z - spawn.z) < 5) {
        continue
      }

      if (Math.hypot(point.x - exit.x, point.z - exit.z) < 5) {
        continue
      }

      if (isSolid(point.x, point.z)) {
        continue
      }

      const crowded = props.some(
        (prop) =>
          Math.hypot(prop.x + prop.definition.width / 2 - point.x, prop.z + prop.definition.depth / 2 - point.z) < 2,
      )

      if (crowded) {
        continue
      }

      await spawnBonfire(point.x, point.z)
      this.vents.push({
        x: point.x,
        y: groundHeightAt(terrain, point.x, point.z) + 0.5,
        z: point.z,
      })
    }

    this.spawnBuildingFires(arena, terrain, props, tileSize, cylinder, isBuilding)
    if (arena.kind !== 'merchant') {
      this.spawnRandomFireHazards(arena, terrain, props, tileSize, isSolid)
    }
  }

  clear() {
    for (const hazard of this.hazards) {
      hazard.glow.removeFromParent()
      ;(hazard.glow.material as THREE.Material).dispose()
      hazard.core.removeFromParent()
      ;(hazard.core.material as THREE.Material).dispose()
      hazard.flame.removeFromParent()
      hazard.flame.geometry.dispose()
      hazard.flame.material.dispose()
      hazard.flameCore.removeFromParent()
      hazard.flameCore.geometry.dispose()
      hazard.flameCore.material.dispose()
    }

    this.hazards.length = 0
    this.blockedCells.clear()
    this.vents.length = 0
    this.ventTimer = 0
    this.damageTimer = 0
  }

  update<T extends FireEnemy>(
    dt: number,
    elapsed: number,
    playing: boolean,
    playerX: number,
    playerZ: number,
    enemies: readonly T[],
    burnPlayer: (amount: number) => void,
    damageEnemy: (enemy: T, damage: number) => void,
  ) {
    for (const hazard of this.hazards) {
      const pulse =
        0.8 + Math.sin(elapsed * 7 + hazard.phase) * 0.13 + Math.sin(elapsed * 19 + hazard.phase * 2.1) * 0.07
      const glowMaterial = hazard.glow.material as THREE.SpriteMaterial
      const coreMaterial = hazard.core.material as THREE.SpriteMaterial
      glowMaterial.opacity = 0.3 + pulse * 0.22
      coreMaterial.opacity = (this.detailGlows ? 0.65 : 0.55) + pulse * 0.25
      hazard.glow.scale.set(hazard.radius * 3.8 * pulse, hazard.radius * 3.1 * pulse, 1)
      hazard.core.scale.set(hazard.radius * 1.2 * pulse, hazard.radius * 1.8 * pulse, 1)
      hazard.flame.scale.set(0.85 + pulse * 0.2, 0.9 + pulse * 0.18, 0.85 + pulse * 0.2)
      hazard.flameCore.scale.set(0.8 + pulse * 0.22, 0.9 + pulse * 0.2, 0.8 + pulse * 0.22)
      hazard.flame.rotation.z = Math.sin(elapsed * 6 + hazard.phase) * 0.08
      hazard.flameCore.rotation.z = -hazard.flame.rotation.z * 1.4

      if (!playing || Math.hypot(hazard.x - playerX, hazard.z - playerZ) > 30) {
        continue
      }

      hazard.emitTimer -= dt

      if (hazard.emitTimer <= 0) {
        hazard.emitTimer = 0.24 + Math.random() * 0.1
        this.spawnFireBurst(hazard.x, hazard.y, hazard.z, 10)
      }
    }

    if (!playing) {
      return
    }

    if (this.vents.length) {
      this.ventTimer -= dt

      if (this.ventTimer <= 0) {
        this.ventTimer = 0.45

        for (const vent of this.vents) {
          if (Math.hypot(vent.x - playerX, vent.z - playerZ) > 34) {
            continue
          }

          this.spawnFireBurst(vent.x, vent.y, vent.z, 4)
        }
      }
    }

    this.damageTimer = Math.max(0, this.damageTimer - dt)

    if (this.damageTimer > 0 || !this.hazards.length) {
      return
    }

    this.damageTimer = FIRE_TICK_INTERVAL
    const playerHazard = this.hazards.find(
      (hazard) => Math.hypot(playerX - hazard.x, playerZ - hazard.z) <= hazard.radius,
    )

    if (playerHazard) {
      burnPlayer(FIRE_PLAYER_DAMAGE)
    }

    for (const enemy of enemies) {
      if (enemy.dying) {
        continue
      }

      const hazard = this.hazards.find(
        (candidate) =>
          Math.hypot(enemy.x - candidate.x, enemy.z - candidate.z) <= candidate.radius + enemy.halfWidth * 0.5,
      )

      if (hazard) {
        damageEnemy(enemy, Math.max(3, Math.round(enemy.maxHp * FIRE_ENEMY_DAMAGE_RATIO)))
      }
    }
  }

  nearestThreat(x: number, z: number, halfWidth: number) {
    return nearestFireThreat(this.hazards, x, z, halfWidth)
  }

  /**
   * AI steering keeps monsters out of fire, but knockback and separation use the
   * normal wall check so the player can still punt them into a hazard.
   */
  avoidStep(fromX: number, fromZ: number, x: number, z: number, halfWidth: number) {
    return fireAvoidsStep(this.hazards, fromX, fromZ, x, z, halfWidth)
  }

  /**
   * Breadth-first search for the nearest cell outside every fire patch. Paths
   * may cross fire, but walls and arena bounds come from the caller's walkability
   * test, so this finds the quickest way out instead of guessing an angle.
   */
  escapeTarget(enemy: FireEnemy, tileSize: number, isWalkable: (x: number, z: number) => boolean) {
    return findFireEscapeTarget(this.hazards, enemy, tileSize, isWalkable)
  }

  private spawnBuildingFires(
    arena: ArenaConfig,
    terrain: TestTerrain,
    props: readonly FireProp[],
    tileSize: number,
    cylinder: TerrainCylinder | undefined,
    isBuilding: (id: string) => boolean,
  ) {
    for (const prop of props) {
      if (!isBuilding(prop.definition.id)) {
        continue
      }

      const width = prop.definition.width * tileSize
      const depth = prop.definition.depth * tileSize
      const centerX = prop.x + width / 2
      const centerZ = prop.z + depth / 2

      if (centerX < 1 || centerX > arena.width - 1 || centerZ < 1 || centerZ > arena.depth - 1) {
        continue
      }

      const footprint = Math.hypot(width, depth) / 2
      const phase = (centerX * 0.73 + centerZ * 1.17) % (Math.PI * 2)

      this.addFireHazard(
        terrain,
        tileSize,
        centerX,
        centerZ,
        Math.min(2.4, Math.max(1.5, footprint * 0.45)),
        prop.definition.height * 0.5,
      )

      const count = 2
      const perimeter = footprint + 0.8

      for (let index = 0; index < count; index += 1) {
        const angle = phase + (index / count) * Math.PI * 2
        const x = centerX + Math.cos(angle) * perimeter
        const z = centerZ + Math.sin(angle) * perimeter

        if (x < 1 || x > arena.width - 1 || z < 1 || z > arena.depth - 1) {
          continue
        }

        if (cylinder && Math.hypot(x - cylinder.x, z - cylinder.z) > cylinder.radius - 0.5) {
          continue
        }

        this.addFireHazard(terrain, tileSize, x, z, 1.1, 0.35)
      }
    }
  }

  private spawnRandomFireHazards(
    arena: ArenaConfig,
    terrain: TestTerrain,
    props: readonly FireProp[],
    tileSize: number,
    isSolid: (x: number, z: number) => boolean,
  ) {
    const rng = createRng(hashString(`${getRunSeed()}:${getArenaIndex()}:infernal-fire`))
    const spawn = arena.spawn ?? { x: arena.width / 2, z: arena.depth - 3 }
    const exit = arena.exit ?? { x: arena.width / 2, z: 2 }
    const margin = 2.5
    const target = Math.min(8, 4 + Math.floor((arena.width * arena.depth) / 300))
    const placed: Array<{ x: number; z: number; radius: number }> = []
    let attempts = 0

    while (placed.length < target && attempts < target * 40) {
      attempts += 1
      const radius = 1 + rng() * 0.55
      const x = margin + rng() * (arena.width - margin * 2)
      const z = margin + rng() * (arena.depth - margin * 2)

      if (Math.hypot(x - spawn.x, z - spawn.z) < 6) {
        continue
      }

      if (Math.hypot(x - exit.x, z - exit.z) < 5) {
        continue
      }

      if (isSolid(x, z)) {
        continue
      }

      if (
        props.some((prop) => {
          const width = prop.definition.width * tileSize
          const depth = prop.definition.depth * tileSize
          const distance = Math.hypot(prop.x + width / 2 - x, prop.z + depth / 2 - z)
          return distance < Math.hypot(width, depth) / 2 + radius + 1
        })
      ) {
        continue
      }

      if (placed.some((other) => Math.hypot(other.x - x, other.z - z) < other.radius + radius + 2.2)) {
        continue
      }

      this.addFireHazard(terrain, tileSize, x, z, radius, 0.35)
      placed.push({ x, z, radius })
    }
  }

  private addFireHazard(terrain: TestTerrain, tileSize: number, x: number, z: number, radius: number, yOffset: number) {
    const y = groundHeightAt(terrain, x, z, 0) + yOffset
    const glowMaterial = new THREE.SpriteMaterial({
      map: getParticleTexture(),
      color: '#ff4a00',
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    const glow = new THREE.Sprite(glowMaterial)
    glow.position.set(x, y + radius * 0.3, z)
    glow.scale.set(radius * 3.4, radius * 2.8, 1)
    this.scene.add(glow)

    const coreMaterial = new THREE.SpriteMaterial({
      map: getParticleTexture(),
      color: '#ffd166',
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    const core = new THREE.Sprite(coreMaterial)
    core.position.set(x, y + radius * 0.55, z)
    core.scale.set(radius * 1.2, radius * 1.8, 1)
    core.visible = true
    this.scene.add(core)

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.38, radius * 1.25, 8),
      new THREE.MeshBasicMaterial({
        color: '#ff5a0a',
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    )
    flame.position.set(x, y + radius * 0.42, z)
    this.scene.add(flame)

    const flameCore = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.2, radius * 0.72, 7),
      new THREE.MeshBasicMaterial({
        color: '#ffe17a',
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    )
    flameCore.position.set(x, y + radius * 0.27, z)
    this.scene.add(flameCore)

    this.hazards.push({
      x,
      z,
      y,
      radius,
      phase: Math.random() * Math.PI * 2,
      emitTimer: Math.random() * 0.18,
      glow,
      core,
      flame,
      flameCore,
    })

    const reach = radius + FIRE_AVOID_PADDING
    const minCellX = Math.floor((x - reach) / tileSize)
    const maxCellX = Math.floor((x + reach) / tileSize)
    const minCellZ = Math.floor((z - reach) / tileSize)
    const maxCellZ = Math.floor((z + reach) / tileSize)

    for (let cellX = minCellX; cellX <= maxCellX; cellX += 1) {
      for (let cellZ = minCellZ; cellZ <= maxCellZ; cellZ += 1) {
        const centerX = (cellX + 0.5) * tileSize
        const centerZ = (cellZ + 0.5) * tileSize

        if (Math.hypot(centerX - x, centerZ - z) <= reach) {
          this.blockedCells.add(cellKey(cellX, 1, cellZ))
        }
      }
    }
  }

  private spawnFireBurst(x: number, y: number, z: number, count: number) {
    const colors = ['#ff3b00', '#ff7a1a', '#ffd166', '#ffa31a']
    const color = colors[Math.floor(Math.random() * colors.length)]
    this.particles.spawn(x, y + 0.25, z, color, count, 1.35, 0.9, 3.2)

    if (Math.random() < 0.35) {
      this.particles.spawn(x, y + 0.5, z, '#fff2a8', Math.max(3, Math.floor(count * 0.35)), 2.2, 0.55, 2.4)
    }
  }
}
