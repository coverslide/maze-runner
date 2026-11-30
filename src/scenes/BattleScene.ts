import { THREE } from '@enable3d/phaser-extension'
import { drawPanel, drawText } from '@coverslide/enable3d-canvasui'
import { PlayerBase } from '../entities/PlayerBase'
import { getPlayerCharacter } from '../players/characters'
import { CanvasUi, canvasUiOptions, type UiFrame } from '../ui/CanvasUi'
import { GameScene3D } from './GameScene3D'
import { hideLoading, setLoadingProgress } from '../ui/loading'
import { ModelEntity } from '../entities/ModelEntity'
import { ItemEntity } from '../entities/ItemEntity'
import { getWeapon } from '../items/weapons'

const FIELD_WIDTH = 64
const FIELD_DEPTH = 40
const BASE_X = FIELD_WIDTH * 0.37
const TERRAIN_WIDTH = 180
const TERRAIN_DEPTH = 144
const BASE_HEALTH = 500
const UNIT_HEALTH = 100
const UNIT_SPEED = 3.2
const WALK_SPEED = 1.65
const WALK_CHANCE = 0.35
const UNIT_DAMAGE = 14
const UNIT_ATTACK_INTERVAL = 0.85
const UNIT_RANGE = 1.55
const ARCHER_CHANCE = 0.2
const ARCHER_RANGE = 10
const ARCHER_DAMAGE = UNIT_HEALTH
const UNIT_GAP = 1.2
const STEERING_RADIUS = 2.5
const UNIT_LIMIT = 50
const SPAWN_INTERVAL = 0.2
const DEATH_POSE_HOLD = 3
const DEATH_FADE_DURATION = 1.25
const CAMERA_FOV = 42
const CAMERA_START_DISTANCE = 58

type Team = 'white' | 'red'

interface BattleUnit {
  actor: PlayerBase
  team: Team
  health: number
  attackTimer: number
  weaponId: 'sword' | 'axe' | 'spear' | 'bow'
  movementStyle: 'walk' | 'run'
  movementSpeed: number
  comboIndex: number
  flankDirection: -1 | 1
  target?: BattleUnit
  deadTimer: number
  shadow: THREE.Mesh
}

interface ArrowProjectile {
  object: THREE.Group
  target: BattleUnit
  start: THREE.Vector3
  elapsed: number
  duration: number
  arcHeight: number
}

interface BattleBase {
  team: Team
  x: number
  health: number
  healthBar: THREE.Mesh
}

const TEAM_COLORS: Record<Team, number> = { white: 0xf4f1e8, red: 0xd84c4c }
const TEAM_NAMES: Record<Team, string> = { white: 'WHITE', red: 'RED' }
const HAIR_COLORS = [0xf0cf72, 0x69452f, 0xb4472e, 0x171717]
const MELEE_COMBO = [
  'UAL2_Sword_Light_A',
  'UAL2_Sword_Light_B',
  'UAL2_Sword_Light_C',
  'UAL2_Sword_Regular_A',
  'UAL2_Sword_Regular_B',
  'UAL2_Sword_Regular_C',
  'UAL2_Sword_Heavy_A',
  'UAL2_Sword_Heavy_B',
  'UAL2_Sword_Heavy_C',
]
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function terrainHeightAt(x: number, z: number) {
  const whiteHill = Math.exp(-(((x + BASE_X) / 13) ** 2))
  const redHill = Math.exp(-(((x - BASE_X) / 13) ** 2))
  const gentleRoll = 0.12 * Math.sin(z * 0.18) * Math.cos(x * 0.09)
  return 0.2 + (whiteHill + redHill) * 7 + gentleRoll
}

/** Two armies run freely across the field and fight their nearest living target. */
export class BattleScene extends GameScene3D {
  private readonly units: BattleUnit[] = []
  private readonly bases = new Map<Team, BattleBase>()
  private readonly arrows: ArrowProjectile[] = []
  private ui: CanvasUi | undefined
  private camera: THREE.PerspectiveCamera | undefined
  private ready = false
  private spawnWhite = 0.5
  private spawnRed = 1.7
  private battleOver: Team | undefined
  private pointerId: number | undefined
  private lastPointerX = 0
  private lastPointerY = 0
  private cameraYaw = 0
  private cameraPitch = 0.82
  private cameraDistance = CAMERA_START_DISTANCE
  private readonly cameraTarget = new THREE.Vector3(0, 0, 0)

  constructor() {
    super({ key: 'battlefield' })
  }

  async create() {
    setLoadingProgress(0.58, 'Building the battlefield…')
    this.spawnWhite = SPAWN_INTERVAL
    this.spawnRed = SPAWN_INTERVAL
    this.battleOver = undefined
    this.ready = false
    this.units.length = 0
    this.bases.clear()
    this.arrows.length = 0

    this.third.scene.background = new THREE.Color('#92b8ca')
    this.third.scene.fog = new THREE.Fog('#92b8ca', 65, 120)
    this.third.renderer.shadowMap.enabled = false
    this.third.lights.hemisphereLight({ skyColor: 0xe5f3ff, groundColor: 0x31412d, intensity: 1.6 })
    const sunlight = this.third.lights.directionalLight({ color: 0xffefd8, intensity: 2.4 })
    sunlight.position.set(-7, 22, 13)

    this.buildGround()
    await this.buildBases()
    setLoadingProgress(0.82, 'Raising the armies…')

    const viewport = this.third.renderer.domElement.getBoundingClientRect()
    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV, viewport.width / Math.max(1, viewport.height), 0.1, 200)
    this.third.camera = this.camera
    this.updateCamera()
    this.attachOrbitControls()
    this.ui = new CanvasUi(this, (frame) => this.drawBattleHud(frame), [], canvasUiOptions())
    this.events.once('shutdown', () => {
      this.detachOrbitControls()
      for (const unit of this.units) {
        unit.actor.removeFromScene()
        this.third.scene.remove(unit.shadow)
        unit.shadow.geometry.dispose()
        ;(unit.shadow.material as THREE.MeshBasicMaterial).dispose()
      }
      while (this.arrows.length > 0) this.removeArrow(0)
      this.ui?.dispose()
      this.ui = undefined
    })

    await Promise.all([
      ...Array.from({ length: 50 }, () => this.spawnUnit('white')),
      ...Array.from({ length: 50 }, () => this.spawnUnit('red')),
    ])
    this.ready = true
    setLoadingProgress(1, 'The battle begins…')
    hideLoading()
  }

  private buildGround() {
    const geometry = new THREE.PlaneGeometry(TERRAIN_WIDTH, TERRAIN_DEPTH, 144, 116)
    const positions = geometry.getAttribute('position')
    const colors: number[] = []
    const grass = new THREE.Color('#8da879')
    const hillside = new THREE.Color('#596d51')
    const distant = new THREE.Color('#9aa9ad')
    for (let index = 0; index < positions.count; index++) {
      const x = positions.getX(index)
      const z = -positions.getY(index)
      const height = terrainHeightAt(x, z)
      positions.setZ(index, height)
      const hillColor = grass.clone().lerp(hillside, clamp((height - 0.7) / 5.8, 0, 0.86))
      const distance = Math.hypot(x * 0.9, z)
      hillColor.lerp(distant, clamp((distance - 24) / 44, 0, 0.85))
      colors.push(hillColor.r, hillColor.g, hillColor.b)
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geometry.rotateX(-Math.PI / 2)
    geometry.computeVertexNormals()
    const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))
    ground.position.y = -0.08
    ground.receiveShadow = true
    this.third.scene.add(ground)

    const mountainColors = [0x657866, 0x78878b, 0x8d9da2]
    const mountainRadii = [58, 76, 94]
    const mountainHeights = [9, 14, 18]
    const mountainFacets = [8, 5, 4]
    const mountainGeometries: THREE.BufferGeometry[] = []
    for (let ring = 0; ring < mountainRadii.length; ring++) {
      const material = new THREE.MeshStandardMaterial({ color: mountainColors[ring], roughness: 1, flatShading: true })
      const count = 12 + ring * 4
      for (let index = 0; index < count; index++) {
        const angle = (index / count) * Math.PI * 2 + ring * 0.17
        const radius = mountainRadii[ring] + Math.sin(index * 2.3 + ring) * 5
        const x = Math.cos(angle) * radius
        const z = Math.sin(angle) * radius * 0.72
        const height = mountainHeights[ring] * (0.62 + ((index * 7 + ring * 3) % 9) / 18)
        const mountainGeometry = new THREE.ConeGeometry(height * 0.58, height, mountainFacets[ring], 1)
        mountainGeometries.push(mountainGeometry)
        const mountain = new THREE.Mesh(mountainGeometry, material)
        mountain.position.set(x, terrainHeightAt(x, z) + height / 2 - 0.15, z)
        mountain.rotation.y = angle + index * 0.31
        this.third.scene.add(mountain)
      }
      this.deconstructor.add(() => material.dispose())
    }
    this.deconstructor.add(() => {
      geometry.dispose()
      for (const mountainGeometry of mountainGeometries) mountainGeometry.dispose()
    })
  }

  private async buildBases() {
    const template = await ModelEntity.loadTemplate('./assets/bases/town-center.glb')
    for (const team of ['white', 'red'] as const) {
      const x = team === 'white' ? -BASE_X : BASE_X
      const group = new THREE.Group()
      const building = template.scene.clone(true)
      const bounds = new THREE.Box3().setFromObject(building)
      const size = bounds.getSize(new THREE.Vector3())
      building.scale.setScalar(5.8 / Math.max(size.x, size.z, size.y))
      building.updateMatrixWorld(true)
      const scaledBounds = new THREE.Box3().setFromObject(building)
      building.position.y -= scaledBounds.min.y
      group.add(building)
      const groundY = terrainHeightAt(x, 0)
      group.position.set(x, groundY, 0)
      this.third.scene.add(group)

      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 1.25, 0.12),
        new THREE.MeshStandardMaterial({ color: TEAM_COLORS[team], roughness: 0.75 }),
      )
      banner.position.set(x + (x < 0 ? 1.6 : -1.6), groundY + 3.1, 0)
      this.third.scene.add(banner)
      this.deconstructor.add(() => {
        banner.geometry.dispose()
        ;(banner.material as THREE.Material).dispose()
      })

      const healthBar = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 0.28, 0.18),
        new THREE.MeshBasicMaterial({ color: TEAM_COLORS[team] }),
      )
      healthBar.position.set(x, groundY + 0.35, 4.5)
      this.third.scene.add(healthBar)
      this.deconstructor.add(() => {
        healthBar.geometry.dispose()
        ;(healthBar.material as THREE.Material).dispose()
      })
      this.bases.set(team, { team, x, health: BASE_HEALTH, healthBar })
    }
  }

  private async spawnUnit(team: Team) {
    if (this.battleOver) return
    const actor = await PlayerBase.loadCharacter(this, getPlayerCharacter('male'))
    if (this.battleOver) {
      actor.removeFromScene()
      return
    }

    const teamColor = TEAM_COLORS[team]
    const hairColor = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)]
    actor.object.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      const originals = Array.isArray(node.material) ? node.material : [node.material]
      const recolored = originals.map((material) => {
        if (material.name !== 'Shirt' && material.name !== 'Hair') return material
        const clone = material.clone()
        if ('color' in clone && clone.color instanceof THREE.Color) {
          clone.color.setHex(material.name === 'Shirt' ? teamColor : hairColor)
        }
        return clone
      })
      if (recolored.some((material, index) => material !== originals[index])) {
        node.material = Array.isArray(node.material) ? recolored : recolored[0]
      }
    })
    actor.groundOnOrigin(1.75)
    const weaponId =
      Math.random() < ARCHER_CHANCE ? 'bow' : (['sword', 'axe', 'spear'] as const)[Math.floor(Math.random() * 3)]
    const spawnX = team === 'white' ? -BASE_X + 4.7 : BASE_X - 4.7
    const spawnZ = (Math.random() - 0.5) * (FIELD_DEPTH - 4)
    actor.setPosition(spawnX, spawnZ, terrainHeightAt(spawnX, spawnZ))
    actor.faceAngle(team === 'white' ? Math.PI / 2 : -Math.PI / 2)
    actor.addToScene()
    const movementStyle = Math.random() < WALK_CHANCE ? 'walk' : 'run'
    if (movementStyle === 'walk') actor.playWalk()
    else actor.playRun()
    const weapon = getWeapon(weaponId)
    const held = await ItemEntity.loadItem(this, weapon.modelPath)
    if (
      !actor.attachToHand(held.container, weapon.handLength, {
        rotation: weapon.rotation,
        offset: weapon.offset,
        holdAngle: weapon.holdAngle,
        holdRoll: weapon.holdRoll,
      })
    ) {
      held.removeFromScene()
    }

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1, 12),
      new THREE.MeshBasicMaterial({
        color: 0x202820,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.scale.set(0.48, 0.68, 1)
    shadow.position.set(actor.position.x, actor.position.y + 0.035, actor.position.z)
    shadow.renderOrder = 1
    this.third.scene.add(shadow)
    this.units.push({
      actor,
      team,
      health: UNIT_HEALTH,
      attackTimer: 0.35,
      weaponId,
      movementStyle,
      movementSpeed: (movementStyle === 'walk' ? WALK_SPEED : UNIT_SPEED) * (0.9 + Math.random() * 0.2),
      comboIndex: Math.floor(Math.random() * MELEE_COMBO.length),
      flankDirection: Math.random() < 0.5 ? -1 : 1,
      deadTimer: 0,
      shadow,
    })
  }

  update(_time: number, delta: number) {
    if (!this.ready) return
    const dt = Math.min(delta / 1000, 0.05)
    if (!this.battleOver) {
      this.spawnWhite -= dt
      this.spawnRed -= dt
      if (
        this.spawnWhite <= 0 &&
        this.units.filter((unit) => unit.team === 'white' && unit.health > 0).length < UNIT_LIMIT
      ) {
        this.spawnWhite = SPAWN_INTERVAL
        void this.spawnUnit('white')
      }
      if (
        this.spawnRed <= 0 &&
        this.units.filter((unit) => unit.team === 'red' && unit.health > 0).length < UNIT_LIMIT
      ) {
        this.spawnRed = SPAWN_INTERVAL
        void this.spawnUnit('red')
      }
      this.updateProjectiles(dt)
      this.updateUnits(dt)
      this.checkVictory()
    }

    this.ui?.update()
  }

  private updateUnits(dt: number) {
    for (let index = this.units.length - 1; index >= 0; index--) {
      const unit = this.units[index]
      if (unit.health <= 0) {
        unit.deadTimer -= dt
        if (unit.deadTimer <= DEATH_FADE_DURATION) {
          const opacity = unit.deadTimer / DEATH_FADE_DURATION
          unit.actor.setOpacity(opacity)
          const shadowMaterial = unit.shadow.material as THREE.MeshBasicMaterial
          shadowMaterial.opacity = 0.28 * opacity
        }
        if (unit.deadTimer <= 0) {
          unit.actor.removeFromScene()
          this.third.scene.remove(unit.shadow)
          unit.shadow.geometry.dispose()
          ;(unit.shadow.material as THREE.MeshBasicMaterial).dispose()
          this.units.splice(index, 1)
        }
        continue
      }

      unit.attackTimer -= dt
      const enemyTeam: Team = unit.team === 'white' ? 'red' : 'white'
      if (!unit.target || unit.target.health <= 0 || unit.target.team === unit.team) {
        let closest: BattleUnit | undefined
        let closestDistance = Infinity
        for (const enemy of this.units) {
          if (enemy.health <= 0 || enemy.team === unit.team) continue
          const candidateDistance = Math.hypot(
            enemy.actor.position.x - unit.actor.position.x,
            enemy.actor.position.z - unit.actor.position.z,
          )
          if (candidateDistance < closestDistance) {
            closest = enemy
            closestDistance = candidateDistance
          }
        }
        unit.target = closest
      }

      const target = unit.target
      const targetX = target?.actor.position.x ?? this.bases.get(enemyTeam)?.x ?? 0
      const targetZ = target?.actor.position.z ?? 0
      const dx = targetX - unit.actor.position.x
      const dz = targetZ - unit.actor.position.z
      const distance = Math.hypot(dx, dz)
      const isArcher = unit.weaponId === 'bow'
      const attackRange = isArcher ? ARCHER_RANGE : UNIT_RANGE
      const inRange = target ? distance <= attackRange : distance <= 3.1
      unit.actor.facePoint(targetX, targetZ)

      if (inRange) {
        if (unit.actor.currentAnimation === 'Run' || unit.actor.currentAnimation === 'Walk') {
          unit.actor.playIdle()
        }
        if (unit.attackTimer <= 0) {
          if (isArcher && target) {
            unit.attackTimer = 1.25
            unit.actor.playAnimation('UAL2_Bow_Shoot', {
              loop: false,
              clampWhenFinished: true,
              restart: true,
            })
            this.fireArrow(unit, target)
          } else {
            const attackName = MELEE_COMBO[unit.comboIndex]
            unit.comboIndex = (unit.comboIndex + 1) % MELEE_COMBO.length
            const attackClip = unit.actor.getAnimationClip(attackName)
            unit.attackTimer = Math.max(UNIT_ATTACK_INTERVAL, (attackClip?.duration ?? 1) * 0.82)
            unit.actor.playAnimation(attackName, {
              loop: false,
              clampWhenFinished: true,
              restart: true,
              fade: 0.1,
            })
            if (target) this.damageUnit(target, UNIT_DAMAGE)
            else this.damageBase(enemyTeam, UNIT_DAMAGE)
          }
        }
      } else if (distance > 0.001) {
        let steerX = dx / distance
        let steerZ = dz / distance
        // Repel nearby allies and enemies so the front ranks do not occupy the same space.
        let avoidX = 0
        let avoidZ = 0
        let blockage = 0
        let leftPressure = 0
        let rightPressure = 0
        const sideX = -steerZ
        const sideZ = steerX
        for (const other of this.units) {
          if (other === unit || other.health <= 0) continue
          const toOtherX = other.actor.position.x - unit.actor.position.x
          const toOtherZ = other.actor.position.z - unit.actor.position.z
          const gap = Math.hypot(toOtherX, toOtherZ)
          if (gap < 0.001 || gap >= STEERING_RADIUS) continue
          const strength = (STEERING_RADIUS - gap) / STEERING_RADIUS
          avoidX -= (toOtherX / gap) * strength
          avoidZ -= (toOtherZ / gap) * strength
          const forward = (toOtherX * steerX + toOtherZ * steerZ) / gap
          if (forward > 0.2) {
            blockage += strength * forward
            const side = (toOtherX * sideX + toOtherZ * sideZ) / gap
            if (side > 0.08) leftPressure += strength * forward
            else if (side < -0.08) rightPressure += strength * forward
          }
        }
        steerX += avoidX * 2.8
        steerZ += avoidZ * 2.8
        if (blockage > 0.15) {
          const openSide = leftPressure < rightPressure ? 1 : rightPressure < leftPressure ? -1 : unit.flankDirection
          const flank = Math.min(1.25, 0.45 + blockage * 0.22) * openSide
          steerX += sideX * flank
          steerZ += sideZ * flank
        }
        const steerLength = Math.hypot(steerX, steerZ) || 1
        unit.actor.position.x += (steerX / steerLength) * unit.movementSpeed * dt
        unit.actor.position.z += (steerZ / steerLength) * unit.movementSpeed * dt
        unit.actor.position.z = clamp(unit.actor.position.z, -FIELD_DEPTH / 2 + 1, FIELD_DEPTH / 2 - 1)
        const locomotionClip = unit.movementStyle === 'walk' ? 'Walk' : 'Run'
        if (unit.actor.currentAnimation !== locomotionClip) {
          if (unit.movementStyle === 'walk') unit.actor.playWalk()
          else unit.actor.playRun()
        }
      }

      // Keep bodies separated even while attacking in place.
      let pushX = 0
      let pushZ = 0
      for (const other of this.units) {
        if (other === unit || other.health <= 0) continue
        const ox = unit.actor.position.x - other.actor.position.x
        const oz = unit.actor.position.z - other.actor.position.z
        const gap = Math.hypot(ox, oz)
        if (gap > 0.001 && gap < UNIT_GAP) {
          const strength = (UNIT_GAP - gap) / UNIT_GAP
          pushX += (ox / gap) * strength
          pushZ += (oz / gap) * strength
        }
      }
      unit.actor.position.x += pushX * dt * 4
      unit.actor.position.z = clamp(unit.actor.position.z + pushZ * dt * 4, -FIELD_DEPTH / 2 + 1, FIELD_DEPTH / 2 - 1)
      unit.actor.position.y = terrainHeightAt(unit.actor.position.x, unit.actor.position.z)

      unit.shadow.position.set(unit.actor.position.x, unit.actor.position.y + 0.035, unit.actor.position.z)
    }
  }

  private fireArrow(shooter: BattleUnit, target: BattleUnit) {
    const shaftMaterial = new THREE.MeshStandardMaterial({ color: 0x8b6239, roughness: 0.85 })
    const tipMaterial = new THREE.MeshStandardMaterial({ color: 0xc8cbd0, metalness: 0.55, roughness: 0.4 })
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 5), shaftMaterial)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 5), tipMaterial)
    tip.position.y = 0.36
    const arrow = new THREE.Group()
    arrow.add(shaft, tip)
    const start = new THREE.Vector3(shooter.actor.position.x, shooter.actor.position.y + 1.15, shooter.actor.position.z)
    arrow.position.copy(start)
    this.third.scene.add(arrow)
    const horizontalDistance = Math.hypot(target.actor.position.x - start.x, target.actor.position.z - start.z)
    this.arrows.push({
      object: arrow,
      target,
      start,
      elapsed: 0,
      duration: clamp(horizontalDistance / 18, 0.35, 1.15),
      arcHeight: Math.max(1.3, horizontalDistance * 0.18),
    })
  }

  private updateProjectiles(dt: number) {
    for (let index = this.arrows.length - 1; index >= 0; index--) {
      const projectile = this.arrows[index]
      if (projectile.target.health <= 0) {
        this.removeArrow(index)
        continue
      }
      projectile.elapsed += dt
      const t = clamp(projectile.elapsed / projectile.duration, 0, 1)
      const destination = new THREE.Vector3(
        projectile.target.actor.position.x,
        projectile.target.actor.position.y + 1.05,
        projectile.target.actor.position.z,
      )
      const previous = projectile.object.position.clone()
      projectile.object.position.lerpVectors(projectile.start, destination, t)
      projectile.object.position.y += 4 * projectile.arcHeight * t * (1 - t)
      const nextT = clamp(t + 0.015, 0, 1)
      const nextPoint = projectile.start.clone().lerp(destination, nextT)
      nextPoint.y += 4 * projectile.arcHeight * nextT * (1 - nextT)
      const direction = nextPoint.sub(previous).normalize()
      projectile.object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction)
      if (t >= 1) {
        this.damageUnit(projectile.target, ARCHER_DAMAGE)
        this.removeArrow(index)
      }
    }
  }

  private removeArrow(index: number) {
    const [projectile] = this.arrows.splice(index, 1)
    if (!projectile) return
    this.third.scene.remove(projectile.object)
    projectile.object.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      node.geometry.dispose()
      const materials = Array.isArray(node.material) ? node.material : [node.material]
      for (const material of materials) material.dispose()
    })
  }

  private damageUnit(unit: BattleUnit, damage: number) {
    if (unit.health <= 0) return
    unit.health = Math.max(0, unit.health - damage)
    if (unit.health <= 0) {
      unit.deadTimer = DEATH_POSE_HOLD + DEATH_FADE_DURATION
      unit.actor.playDeath()
    } else {
      unit.actor.playHit()
    }
  }

  private damageBase(team: Team, damage: number) {
    const base = this.bases.get(team)
    if (!base || base.health <= 0) return
    base.health = Math.max(0, base.health - damage)
    base.healthBar.scale.x = Math.max(0.001, base.health / BASE_HEALTH)
    base.healthBar.position.x = base.x + (team === 'white' ? 1 : -1) * (1 - base.health / BASE_HEALTH) * 2.6
    this.ui?.invalidate()
  }

  private checkVictory() {
    const white = this.bases.get('white')
    const red = this.bases.get('red')
    if (!white || !red) return
    if (white.health <= 0 || red.health <= 0) {
      this.battleOver = white.health <= 0 ? 'red' : 'white'
      this.ui?.invalidate()
      for (const unit of this.units) {
        if (unit.health > 0) unit.actor.playIdle()
      }
    }
  }

  private attachOrbitControls() {
    const canvas = this.third.renderer.domElement
    canvas.style.touchAction = 'none'
    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerUp)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
    canvas.addEventListener('contextmenu', this.onContextMenu)
  }

  private detachOrbitControls() {
    const canvas = this.third?.renderer.domElement
    canvas?.removeEventListener('pointerdown', this.onPointerDown)
    canvas?.removeEventListener('pointermove', this.onPointerMove)
    canvas?.removeEventListener('pointerup', this.onPointerUp)
    canvas?.removeEventListener('pointercancel', this.onPointerUp)
    canvas?.removeEventListener('wheel', this.onWheel)
    canvas?.removeEventListener('contextmenu', this.onContextMenu)
  }

  private readonly onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 && event.button !== 2) return
    this.pointerId = event.pointerId
    this.lastPointerX = event.clientX
    this.lastPointerY = event.clientY
    this.third.renderer.domElement.setPointerCapture(event.pointerId)
  }

  private readonly onPointerMove = (event: PointerEvent) => {
    if (event.pointerId !== this.pointerId) return
    this.cameraYaw -= (event.clientX - this.lastPointerX) * 0.006
    this.cameraPitch = clamp(this.cameraPitch + (event.clientY - this.lastPointerY) * 0.004, 0.35, 1.25)
    this.lastPointerX = event.clientX
    this.lastPointerY = event.clientY
    this.updateCamera()
  }

  private readonly onPointerUp = (event: PointerEvent) => {
    if (event.pointerId === this.pointerId) this.pointerId = undefined
  }

  private readonly onWheel = (event: WheelEvent) => {
    event.preventDefault()
    this.cameraDistance = clamp(this.cameraDistance + event.deltaY * 0.025, 28, 80)
    this.updateCamera()
  }

  private readonly onContextMenu = (event: Event) => event.preventDefault()

  private updateCamera() {
    if (!this.camera) return
    const horizontal = Math.sin(this.cameraPitch) * this.cameraDistance
    this.camera.position.set(
      this.cameraTarget.x + Math.sin(this.cameraYaw) * horizontal,
      this.cameraTarget.y + Math.cos(this.cameraPitch) * this.cameraDistance,
      this.cameraTarget.z + Math.cos(this.cameraYaw) * horizontal,
    )
    this.camera.lookAt(this.cameraTarget)
    this.camera.updateProjectionMatrix()
  }

  private drawBattleHud(frame: UiFrame) {
    const { ctx, width } = frame
    const panelWidth = Math.min(340, width * 0.37)
    const left = (width - panelWidth) / 2
    const top = 18
    const baseHeight = 60
    drawPanel(
      ctx,
      { x: left, y: top, width: panelWidth, height: baseHeight },
      { fill: 'rgba(13, 18, 24, 0.82)', radius: 12 },
    )
    drawText(
      ctx,
      `WHITE  ${Math.ceil(this.bases.get('white')?.health ?? BASE_HEALTH)}`,
      { x: left + 18, y: top + 15, width: panelWidth * 0.45, height: 28 },
      { color: '#f4f1e8', font: '800 18px system-ui' },
    )
    drawText(
      ctx,
      `RED  ${Math.ceil(this.bases.get('red')?.health ?? BASE_HEALTH)}`,
      { x: left + panelWidth * 0.53, y: top + 15, width: panelWidth * 0.43, height: 28 },
      { color: '#ff7777', font: '800 18px system-ui', align: 'right' },
    )
    drawText(
      ctx,
      'SWORDS  ·  AXES  ·  SPEARS  ·  ARCHERS   |   DRAG TO ORBIT  ·  SCROLL TO ZOOM',
      { x: 0, y: frame.height - 34, width, height: 24 },
      { color: '#ffffff', font: '700 12px system-ui', align: 'center' },
    )
    if (this.battleOver) {
      const panel = { x: width / 2 - 190, y: frame.height * 0.42, width: 380, height: 84 }
      drawPanel(ctx, panel, { fill: 'rgba(13, 18, 24, 0.9)', radius: 12 })
      drawText(ctx, `${TEAM_NAMES[this.battleOver]} ARMY WINS`, panel, {
        color: this.battleOver === 'white' ? '#f4f1e8' : '#ff7777',
        font: '900 28px system-ui',
        align: 'center',
      })
    }
  }

  setSize(width: number, height: number) {
    super.setSize(width, height)
    if (this.camera) {
      this.camera.aspect = width / Math.max(1, height)
      this.updateCamera()
    }
    this.ui?.resize()
  }
}
