import { THREE } from '@enable3d/phaser-extension'
import { GameScene3D } from './GameScene3D'
import { EnemyBase } from '../entities/EnemyBase'
import { ItemEntity } from '../entities/ItemEntity'
import { PlayerBase } from '../entities/PlayerBase'
import { WeaponTrail } from '../effects/WeaponTrail'
import { getSelectedCharacter } from '../players/selection'
import { getPlayerCharacter } from '../players/characters'
import { getMonster, getMonsterIds, type MonsterBehavior, type MonsterProjectile } from '../enemies/monsters'
import { getWeapon, type WeaponDefinition } from '../items/weapons'
import {
  createRackWeapon,
  ringLevelForArena,
  ringTierColor,
  RING_TIER_NAMES,
  type MerchantOffer,
  type RunWeapon,
} from '../run/equipment'
import { getModelType, isSolidType, type EntityClass } from '../levels/models'
import { parseLevel, type ParsedLevel, type PlacedEntity, type PlacedTile } from '../levels/parseLevel'
import { cellKey } from '../levels/types'
import { firstGamepad } from '../input/gamepad'
import { MenuGamepad } from '../input/menu'
import { DebugOverlay } from '../debug/DebugOverlay'
import { PerformanceQuality } from '../performance/quality'
import {
  enemyAttackCooldown,
  enemyAttackWindup,
  enemyProjectileFromWeapon,
  playerAttackDuration,
  rangedTriggerDelay,
} from '../combat/weaponMath'
import { TouchControls, isTouchControlsEnabled } from '../input/touch'
import { CanvasUi, canvasUiOptions, type UiButton, type UiFrame } from '../ui/CanvasUi'
import { hideLoading } from '../ui/loading'
import { audio } from '../audio/AudioManager'
import { weaponShotSound } from '../audio/weaponSounds'
import { solveBallisticVelocity } from '../combat/ballistics'
import { enemyProjectileGravity } from '../enemies/projectiles'
import { buildArena } from '../arenas/buildArena'
import { createSkyTerrain, createTestTerrain, type TestTerrain, type TerrainCylinder } from '../arenas/terrain'
import { isExitLocked } from '../arenas/exitGate'
import { FireSystem } from './arena/fire'
import { NavigationGrid } from './arena/navigation'
import { ParticleSystem } from './arena/particles'
import { ProjectileVisuals } from './arena/projectileVisuals'
import { arrivalDistanceForArena, createWavePlan } from './arena/waves'
import { nearestTarget } from './arena/targets'
import {
  boonNoticeLines,
  goldPickupFade,
  isGatherablePickup,
  isRewardPickup,
  isWeaponPickup,
  pickupRestHeight,
  type PickupKind,
} from './arena/pickupRules'
import { chooseOutdoorMerchantSpot, fitMerchantCylinder, merchantMarketLayout } from './arena/merchant'
import { WaveDirector } from './arena/waveDirector'
import { clampCameraToBounds } from './arena/cameraBounds'
import { disposeObject3D, groundHeightAt } from './arena/geometry'
import { getFocusTexture, getParticleTexture } from './arena/textures'
import { createRng, hashString } from '../arenas/random'
import { skyFallDamage } from '../arenas/sky'
import type { ArenaConfig, EnemySpawn } from '../arenas/types'
import { generatePropPlacements } from '../props/layout'
import { getProp } from '../props/registry'
import type { PropDefinition, PropBehavior, PropPlacement } from '../props/types'
import { BOONS, type BoonId } from '../run/boons'
import { EFFECTS } from '../run/effects'
import type { RunStats } from '../run/stats'
import {
  addRunAmmo,
  addRunEffect,
  addRunGold,
  advanceArena,
  equipRunWeapon,
  getActiveEffects,
  getArenaIndex,
  getCurrentArena,
  getEnemyScaling,
  getRunAmmo,
  getRunArmor,
  getRunBoons,
  getRunGold,
  getRunHealth,
  getRunSeed,
  getMerchantOffers,
  getRunStamina,
  getRunStats,
  getRunWeapon,
  grantBoons,
  grantRandomBoon,
  purchaseMerchantOffer,
  rollRandomBoons,
  selectBoon,
  setRunAmmo,
  setRunHealth,
  setRunStamina,
  startRun,
  updateRunEffects,
} from '../run/state'

// Balance reference: BALANCE.md — spawn pacing, loot chances, stamina, pickups and combat timers.
const FONT = 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'

const CAMERA_FOV = 55
const CAMERA_DISTANCE = 9
const CAMERA_MIN_DISTANCE = 1
const CAMERA_MAX_DISTANCE = 18
const CAMERA_PITCH = THREE.MathUtils.degToRad(14)
const CAMERA_MIN_PITCH = THREE.MathUtils.degToRad(-89)
const CAMERA_MAX_PITCH = THREE.MathUtils.degToRad(89)
const CAMERA_TARGET_HEIGHT = 2
const CAMERA_TURN_SPEED = 2.4
const GRAPPLE_REEL_SPEED = 7.5
const GRAPPLE_MIN_LENGTH = 1.2

const PLAYER_HALF_WIDTH = 0.32
const PLAYER_HEIGHT = 1.7
const MOVE_SPEED = 5.2
const GRAVITY = 24
const JUMP_SPEED = 9.8
const MAX_FALL_SPEED = 30
// Dodge roll: a short burst with i-frames, then a cooldown.
const ROLL_SPEED = 13
const ROLL_DURATION = 0.38
const ROLL_COOLDOWN = 0.7
// The roll is fully invulnerable; projectiles pass through for the whole clip.
const ROLL_INVULNERABILITY = ROLL_DURATION
const ROLL_STAMINA_COST = 20
const STAMINA_REGEN = 34
const STAMINA_REGEN_DELAY = 0.55
// How far below the arena's lowest object the player may fall before dying.
const FALL_DEATH_MARGIN = 2.5
// Sky arenas wait for a clearly visible drop before recovering the player.
const SKY_VOID_FALL_DISTANCE = 10
// Keep an attack press alive through the current swing so mashing chains.
const ATTACK_INPUT_BUFFER = 0.3
const ATTACK_INPUT_BUFFER_GRACE = 0.1
// How long after a melee swing ends a follow-up still counts as a combo.
const COMBO_CHAIN_GRACE = 0.35
const WALL_FLASH_DURATION = 0.35
const STRONG_ATTACK_STAMINA = 1.8
const STRONG_ATTACK_DAMAGE = 1.75
const STRONG_ATTACK_STAGGER = 1.8
const STRONG_ATTACK_KNOCKBACK = 1.8
// Seconds of invulnerability after taking a hit, and the knockback it applies.
const PLAYER_INVULNERABILITY = 0.9
const PLAYER_KNOCKBACK = 7
const DAMAGE_FLASH_TIME = 0.4
// Enemy collider, relative to the model's world size.
const ENEMY_HALF_WIDTH_RATIO = 0.18
const ENEMY_HEIGHT_RATIO = 0.82
// Corpses linger long enough to read, then fade over the final second.
const ENEMY_CORPSE_DURATION = 5
const ENEMY_CORPSE_FADE_DURATION = 1
// Enemies are pushed apart until their centers are this far past the sum of
// their half widths. Movement blocking uses the same circle minus this skin,
// so a separated pair never counts as still touching. If the two disagreed
// (as they did with a per-axis box test), two enemies knocked diagonally into
// each other could each report the other as blocking every direction and stay
// locked in place forever.
const ENEMY_SEPARATION_GAP = 0.01
const ENEMY_COLLISION_SKIN = 0.06

// Infernal fire patches: damage ticks and how far enemies steer around them.

// Large outdoor props need level ground beneath their whole footprint.
const BUILDING_PROPS = new Set([
  'fantasy-house',
  'fantasy-inn',
  'fantasy-stable',
  'mill',
  'blacksmith',
  'gazebo',
  'market-stand',
  'table',
])
const BUILDING_FLATTEN_MARGIN = 2.5

const isLootProp = (behavior: PropBehavior) =>
  behavior === 'container' ||
  behavior === 'rack' ||
  behavior === 'destructible' ||
  behavior === 'movable' ||
  behavior === 'coin-pile'

const STICK_DEADZONE = 0.28
const GAMEPAD_JUMP_BUTTON = 0
const GAMEPAD_DASH_BUTTON = 1
const GAMEPAD_INTERACT_BUTTON = 2
const GAMEPAD_ACTION_BUTTON = 3
const GAMEPAD_ATTACK_BUTTON = 5
const GAMEPAD_STRONG_ATTACK_BUTTON = 7
const GAMEPAD_START_BUTTON = 9
const GAMEPAD_FOCUS_BUTTON = 11
const CHANNEL_DURATION = 1.5
const FOCUS_RANGE = 22
const FOCUS_STICK_THRESHOLD = 0.65
const FOCUS_STICK_RELEASE = 0.3
const GATHER_DURATION = 0.15
const GOLD_LIFETIME = 10
const GOLD_FADE_DURATION = 2
const PICKUP_INTERACT_RANGE = 2
const DOOR_INTERACT_RANGE = 2.6
const MERCHANT_INTERACT_RANGE = 2.2
const ENEMY_ARRIVAL_DISTANCE_RATIO = 0.4
const ENEMY_ARRIVAL_MIN_DISTANCE = 6
const ENEMY_ARRIVAL_MAX_DISTANCE = 16
const TEST_TERRAIN_LIMIT = 64
const PLAYER_PROJECTILE_RADIUS_SCALE = 0.7
const TERRAIN_GROUND_SNAP = 0.4
const MELEE_ARC_WIDTH_MULTIPLIER = 1.35
const GAMEPAD_DPAD_UP = 12
const GAMEPAD_DPAD_DOWN = 13
const GAMEPAD_DPAD_LEFT = 14
const GAMEPAD_DPAD_RIGHT = 15

// Ring models by tier. Seven models cover the six tier colours; Epic has two
// variants so every converted asset is used.
const RING_MODELS: readonly (readonly string[])[] = [
  ['./assets/items/Ring1.glb'],
  ['./assets/items/Ring2.glb'],
  ['./assets/items/Ring6.glb'],
  ['./assets/items/Ring4.glb', './assets/items/Ring7.glb'],
  ['./assets/items/Ring5.glb'],
  ['./assets/items/Ring3.glb'],
]

type Axis = 'x' | 'z'

interface EnemyHealthBar {
  sprite: THREE.Sprite
  texture: THREE.CanvasTexture
  ctx: CanvasRenderingContext2D
}

interface EnemyGlow {
  sprite: THREE.Sprite
  material: THREE.SpriteMaterial
}

interface Projectile {
  mesh: THREE.Object3D
  vx: number
  vy: number
  vz: number
  radius: number
  damage: number
  staggerPower: number
  knockbackPower: number
  hostile: boolean
  life: number
  trail?: 'magic' | 'spit'
  trailColor: string
  trailTimer: number
  ribbon: WeaponTrail
  gravity?: number
}

interface PickupInstance {
  kind: PickupKind
  label: string
  description: string
  color: string
  group: THREE.Group
  glow: THREE.Sprite
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  restY: number
  landed: boolean
  age: number
  /** Health restored or gold granted. */
  value: number
  /** Number of boon stacks for ring pickups. */
  stacks: number
  /** Timed effect applied by buff pickups. */
  effectId?: string
  /** Boons rolled for a ring, shown before it is collected. */
  boons?: BoonId[]
  /** Weapon granted by a weapon pickup. */
  weapon?: RunWeapon
  /** Loaded GLB geometry is shared between clones and must not be disposed. */
  sharedGeometry?: boolean
}

interface PickupNotice {
  label: string
  lines: string[]
  color: string
  remaining: number
}

interface PropInstance {
  definition: PropDefinition
  entity: ItemEntity
  x: number
  z: number
  /** First tile row occupied by the prop; outdoor props sit on terrain. */
  baseY: number
  hp: number
  cells: string[]
  /** Weapon rolled for a rack, shown on the rack until taken. */
  rackWeapon?: RunWeapon
  rackDisplay?: ItemEntity
}

interface MerchantWare {
  offer: MerchantOffer
  entity: ItemEntity
  glow: THREE.Sprite
  x: number
  z: number
}

interface ExitDoor {
  entity: ItemEntity
  glow: THREE.Sprite
  x: number
  z: number
  active: boolean
  locked: boolean
  lockEntity?: ItemEntity
}

interface Enemy {
  entity: EnemyBase
  type: string
  x: number
  y: number
  z: number
  vy: number
  /** Unit direction on the ground plane. */
  dirX: number
  dirZ: number
  halfWidth: number
  height: number
  speed: number
  stationary: boolean
  damage: number
  behavior: MonsterBehavior
  preferredRange: number
  attackRange: number
  projectile: MonsterProjectile | undefined
  weapon: WeaponDefinition | undefined
  circleDir: 1 | -1
  rangedMode: RangedMode
  rangedModeTimer: number
  propAttackTimer: number
  runs: boolean
  canJump: boolean
  jumpCooldown: number
  blockChance: number
  blockTimer: number
  tier: 'normal' | 'elite' | 'boss'
  staggerResistance: number
  knockbackResistance: number
  hp: number
  maxHp: number
  poise: number
  maxPoise: number
  poiseRegenTimer: number
  attackTimer: number
  animationLock: number
  attackPending: boolean
  attackWindup: number
  burstRemaining: number
  burstTimer: number
  knockbackX: number
  knockbackZ: number
  knockbackSpeed: number
  knockbackTimer: number
  healthBar: EnemyHealthBar | undefined
  glow: EnemyGlow | undefined
  dying: boolean
  deathTimer: number
}

type ArenaState = 'playing' | 'paused' | 'loading' | 'interstitial' | 'dead'
type RangedMode = 'hold' | 'strafe' | 'reposition'

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

const NON_BOSS_MONSTERS = getMonsterIds().filter((id) => getMonster(id).tier !== 'boss')

const roundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) => {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + width, y, x + width, y + height, radius)
  ctx.arcTo(x + width, y + height, x, y + height, radius)
  ctx.arcTo(x, y + height, x, y, radius)
  ctx.arcTo(x, y, x + width, y, radius)
  ctx.closePath()
}

/**
 * A third-person arena fighter. Builds a static arena from
 * `src/arenas/configs.ts`, then runs a grid-collision character controller with
 * a follow camera. Solid cells stop the camera before it enters a wall.
 */
export class ArenaScene extends GameScene3D {
  private arena: ArenaConfig | undefined
  private level: ParsedLevel | undefined
  private player: PlayerBase | undefined
  private ui: CanvasUi | undefined
  private touch: TouchControls | undefined
  private debugEnabled = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')
  private debugOverlay: DebugOverlay | undefined

  private readonly enemies: Enemy[] = []
  private particlesystem: ParticleSystem | undefined
  private readonly projectiles: Projectile[] = []
  private readonly props: PropInstance[] = []
  private readonly propByCell = new Map<string, PropInstance>()
  private readonly pickups: PickupInstance[] = []
  private readonly navigation = new NavigationGrid()
  private readonly waveDirector = new WaveDirector()
  private spawning = false
  private readonly solid = new Set<string>()
  private tileSize = 1

  private aspect = 1
  private elapsed = 0

  // Player motion, in world units.
  private px = 0
  private py = 0
  private pz = 0
  private respawnPoint: { x: number; y: number; z: number } | undefined
  private vx = 0
  private vy = 0
  private vz = 0
  private facingAngle = Math.PI
  private lastMoveAngle = Math.PI
  private grounded = false
  private airborne = false
  private readonly keys = new Set<string>()
  private jumpQueued = false
  private attackQueued = false
  private strongAttackQueued = false
  private rollQueued = false
  private interactQueued = false
  private grappleQueued = false
  private grappleHeld = false
  private grappleAnchor: THREE.Vector3 | undefined
  private grappleTarget: THREE.Vector3 | undefined
  private grappleLength = 0
  private grappleLine: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial> | undefined
  private readonly grappleSurfaces: THREE.Object3D[] = []
  private grappleAimTimer = 0
  private rollTimer = 0
  private rollCooldown = 0
  private staminaCooldown = 0
  private rollDirX = 0
  private rollDirZ = 1
  private padJumpPressed = false
  private padAttackPressed = false
  private padStrongAttackPressed = false
  private padRollPressed = false
  private padStartPressed = false
  private padBoonLeftPressed = false
  private padBoonRightPressed = false
  private padBoonConfirmPressed = false
  private readonly overlayGamepad = new MenuGamepad()
  private readonly quality = new PerformanceQuality()

  // Orbit camera.
  private cameraYaw = 0
  private cameraPitch = CAMERA_PITCH
  private cameraDistance = CAMERA_DISTANCE
  private focusTarget: Enemy | undefined
  private focusMarker: THREE.Sprite | undefined
  private padFocusPressed = false
  private padFocusStickHeld = false
  private focusWheelCooldown = 0
  private testTerrain: TestTerrain | undefined
  private arenaCylinder: TerrainCylinder | undefined
  private skyArena = false
  private wallFlash: THREE.Sprite | undefined
  private wallFlashTimer = 0
  private fireSystem: FireSystem | undefined
  private projectileAssets: ProjectileVisuals | undefined
  private exitDoor: ExitDoor | undefined
  private nearExitDoor = false
  private contextPickup: PickupInstance | undefined
  private contextCoinPile: PropInstance | undefined
  /** Non-gold pickup close enough to preview (rings, buffs, weapons). */
  private contextReward: PickupInstance | undefined
  private pickupNotice: PickupNotice | undefined
  private outdoorMerchantSpot: { x: number; z: number } | undefined
  private merchantNpc: PlayerBase | undefined
  private merchantWares: MerchantWare[] = []
  private nearbyWare: MerchantWare | undefined

  private attackTimer = 0
  private attackBufferTimer = 0
  private attackBufferPending = false
  private attackBufferStrong = false
  private attackElapsed = 0
  private attackHitStart = 0
  private attackHitEnd = 0
  private attackDamage = 0
  private attackProjectileFired = false
  private attackBurstRemaining = 0
  private attackBurstTimer = 0
  private attackStaggerPower = 1
  private attackKnockbackPower = 1
  /** Tracks the melee chain and the recovery clip for its final swing. */
  private comboStep = 0
  private comboWindow = 0
  private comboRecovery: string | undefined
  private attackAimY: number | undefined
  private attackAimDistance = 0
  private attackIsMelee = false
  private attackDryFire = false
  private readonly attackHitTargets = new Set<Enemy>()
  private readonly attackHitProps = new Set<PropInstance>()
  private channelTimer = 0
  private channelTarget: PropInstance | undefined
  private gatherTimer = 0
  private gatherPickup: PickupInstance | undefined
  private padInteractPressed = false
  private weapon: RunWeapon = getRunWeapon()
  private ammoRegenTimer = 0
  private ammoRegenUiTimer = 0
  private weaponTrail: WeaponTrail | undefined
  private readonly trailTip = new THREE.Vector3()
  private readonly trailInner = new THREE.Vector3()
  private trailDelta = 0
  private stats: RunStats = getRunStats()
  private health = getRunHealth()
  private maxHealth = getRunStats().maxHealth
  private invulnerableTimer = 0
  private damageFlash = 0
  private arenaCleared = false
  private boonChoices: BoonId[] = []
  private selectedBoonIndex = 0
  private choosingBoon = false

  private purchasing = false
  private keepPointerLock = false

  private state: ArenaState = 'playing'

  private readonly menuButton: UiButton = {
    id: 'menu',
    rect: { x: 0, y: 0, width: 0, height: 0 },
    onClick: () => void this.returnToMenu(),
  }

  private readonly retryButton: UiButton = {
    id: 'retry',
    rect: { x: 0, y: 0, width: 0, height: 0 },
    onClick: () => void this.retryRun(),
  }

  private readonly resumeButton: UiButton = {
    id: 'resume',
    rect: { x: 0, y: 0, width: 0, height: 0 },
    onClick: () => this.resume(),
  }

  private pauseStatsVisible = false

  private readonly pauseStatsButton: UiButton = {
    id: 'pause-stats',
    rect: { x: 0, y: 0, width: 0, height: 0 },
    onClick: () => {
      this.pauseStatsVisible = !this.pauseStatsVisible
      this.ui?.invalidate()
    },
  }

  private readonly boonButtons: UiButton[] = [0, 1, 2].map((index) => ({
    id: `boon-${index}`,
    rect: { x: 0, y: 0, width: 0, height: 0 },
    onClick: () => this.chooseBoon(index),
  }))

  constructor() {
    super({ key: 'arena' })
  }

  private get particles() {
    this.particlesystem ??= new ParticleSystem(this.third.scene)
    return this.particlesystem
  }

  private get fire() {
    this.fireSystem ??= new FireSystem(this.third.scene, this.particles)
    return this.fireSystem
  }

  private get projectileVisuals() {
    this.projectileAssets ??= new ProjectileVisuals(this)
    return this.projectileAssets
  }

  preload() {
    audio.preload(this.load, this.cache)
  }

  async create() {
    // The loop belongs to the level: start it here and keep the current track
    // running across arena transitions (merchant exits swap tracks separately).
    audio.ensureMusicLoaded()
    this.weaponTrail?.dispose()
    this.weaponTrail = undefined
    this.disposeFocusMarker()
    this.clearExitDoor()
    this.clearMerchantWares()
    this.merchantNpc?.removeFromScene()
    this.merchantNpc = undefined
    this.nearbyWare = undefined
    this.nearExitDoor = false
    this.contextPickup = undefined
    this.contextCoinPile = undefined
    this.contextReward = undefined
    this.pickupNotice = undefined
    this.outdoorMerchantSpot = undefined
    this.fire.clear()
    this.navigation.clear()
    this.wallFlash = undefined
    this.wallFlashTimer = 0
    this.testTerrain?.dispose()
    this.testTerrain = undefined
    this.arenaCylinder = undefined
    this.debugOverlay?.dispose()
    this.debugOverlay = new DebugOverlay(this.third.scene)
    this.debugOverlay.setEnabled(this.debugEnabled)

    const arena = getCurrentArena()
    const isOutdoor = arena.outdoor === true
    const theme = arena.theme ?? 'verdant'
    const infernal = isOutdoor && theme === 'infernal'
    const sky = isOutdoor && theme === 'sky'
    const city = theme === 'city'
    const level = parseLevel(buildArena(arena))
    this.arena = arena
    this.level = level
    this.tileSize = level.tileSize
    this.skyArena = sky

    if (isOutdoor) {
      if (arena.kind === 'merchant') {
        this.outdoorMerchantSpot = this.pickOutdoorMerchantSpot(arena)
      }

      this.arenaCylinder = this.buildArenaCylinder(arena)
    }

    this.elapsed = 0
    for (const enemy of this.enemies) {
      this.removeEnemyHealthBar(enemy)
      this.removeEnemyGlow(enemy)
    }

    this.enemies.length = 0
    this.particles.clear()
    this.clearProjectiles()
    this.clearProps()
    this.setupWaves(arena.enemies, getArenaIndex())
    this.spawning = false
    this.attackTimer = 0
    this.attackBufferTimer = 0
    this.attackBufferPending = false
    this.attackBufferStrong = false
    this.attackElapsed = 0
    this.attackHitStart = 0
    this.attackHitEnd = 0
    this.attackDamage = 0
    this.attackProjectileFired = false
    this.attackBurstRemaining = 0
    this.attackBurstTimer = 0
    this.comboStep = 0
    this.comboWindow = 0
    this.comboRecovery = undefined
    this.attackIsMelee = true
    this.attackDryFire = false
    this.attackHitTargets.clear()
    this.attackHitProps.clear()
    this.channelTimer = 0
    this.channelTarget = undefined
    this.gatherTimer = 0
    this.gatherPickup = undefined
    this.clearPickups()
    this.padInteractPressed = false
    this.weapon = getRunWeapon()
    this.ammoRegenTimer = 0
    this.ammoRegenUiTimer = 0
    this.stats = getRunStats()
    this.health = getRunHealth()
    this.maxHealth = getRunStats().maxHealth
    this.invulnerableTimer = 0
    this.damageFlash = 0
    this.arenaCleared = false
    this.boonChoices = []
    this.selectedBoonIndex = 0
    this.choosingBoon = false
    this.purchasing = false
    this.solid.clear()
    this.keys.clear()
    this.px = 0
    this.py = 0
    this.pz = 0
    this.vx = 0
    this.vy = 0
    this.vz = 0
    this.grounded = false
    this.airborne = false
    this.facingAngle = Math.PI
    this.lastMoveAngle = Math.PI
    this.jumpQueued = false
    this.attackQueued = false
    this.strongAttackQueued = false
    this.rollQueued = false
    this.interactQueued = false
    this.grappleQueued = false
    this.grappleHeld = false
    this.grappleTarget = undefined
    this.grappleSurfaces.length = 0
    this.grappleAimTimer = 0
    this.clearGrapple()
    this.rollTimer = 0
    this.rollCooldown = 0
    this.staminaCooldown = 0
    this.rollDirX = 0
    this.rollDirZ = 1
    this.padJumpPressed = false
    this.padAttackPressed = false
    this.padStrongAttackPressed = false
    this.padRollPressed = false
    this.padStartPressed = false
    this.padBoonLeftPressed = false
    this.padBoonRightPressed = false
    this.padBoonConfirmPressed = false
    this.overlayGamepad.reset()
    this.cameraYaw = 0
    this.cameraPitch = CAMERA_PITCH
    this.cameraDistance = CAMERA_DISTANCE
    this.focusTarget = undefined
    this.padFocusPressed = false
    this.padFocusStickHeld = false
    this.focusWheelCooldown = 0
    this.state = 'playing'
    this.touch?.dispose()
    this.touch = undefined

    if (!isOutdoor) {
      for (const tile of level.tiles) {
        if (isSolidType(tile.type)) {
          this.solid.add(cellKey(tile.x, tile.y, tile.z))
        }
      }
    }

    const mobile = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true
    this.third.renderer.shadowMap.enabled = true
    this.third.renderer.shadowMap.type = mobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap

    this.third.scene.background = new THREE.Color(
      infernal ? '#2a0706' : sky ? '#b9e6ff' : city ? '#8399aa' : isOutdoor ? '#a9cbe3' : level.background,
    )
    this.third.scene.fog = infernal
      ? new THREE.Fog('#5a1410', 70, 280)
      : sky
        ? new THREE.Fog('#c8e8ff', 80, 300)
        : isOutdoor
          ? new THREE.Fog('#b7c9d6', 90, 320)
          : new THREE.Fog(level.background, 34, 110)

    const hemisphereLight = this.third.lights.hemisphereLight({
      skyColor: infernal ? 0xff7a45 : sky ? 0xdff4ff : city ? 0x9fb4c1 : 0xbcd4ff,
      groundColor: infernal ? 0x2a0d0a : sky ? 0x7fb7d8 : 0x1a2028,
      intensity: infernal ? 1.1 : sky ? 1.7 : 1.5,
    })

    const keyLight = this.third.lights.directionalLight({
      color: infernal ? 0xff8c4a : sky ? 0xffffff : 0xffe4bd,
      intensity: infernal ? 2.2 : sky ? 2.5 : 2.8,
    })
    keyLight.position.set(
      level.centerX + level.width * 0.3 + 6,
      level.maxY + 18,
      level.centerZ + level.depth * 0.3 + 10,
    )
    keyLight.target.position.set(level.centerX, level.centerY, level.centerZ)
    this.third.scene.add(keyLight.target)

    const span = Math.max(level.width, level.depth, level.height) * 0.65 + 10
    keyLight.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048)
    keyLight.shadow.camera.left = -span
    keyLight.shadow.camera.right = span
    keyLight.shadow.camera.top = span
    keyLight.shadow.camera.bottom = -span
    keyLight.shadow.camera.near = 1
    keyLight.shadow.camera.far = span * 4 + 80
    keyLight.shadow.bias = -0.0005

    this.third.camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 600)
    const viewport = this.third.renderer.domElement
    this.aspect = viewport.clientWidth / Math.max(1, viewport.clientHeight)
    this.third.camera.aspect = this.aspect
    this.third.camera.updateProjectionMatrix()

    await this.prepareModels(level)

    if (isOutdoor) {
      const terrainSpawn = arena.spawn ?? { x: Math.floor(arena.width / 2), z: arena.depth - 3 }
      const terrainExit = arena.exit ?? { x: Math.floor(arena.width / 2), z: 2 }
      const safeZones = sky
        ? [
            { x: terrainSpawn.x + 0.5, z: terrainSpawn.z + 0.5, radius: 6 },
            { x: level.centerX, z: level.centerZ, radius: 7 },
            { x: terrainExit.x + 0.5, z: terrainExit.z + 0.5, radius: 5 },
            ...arena.enemies.map((enemy) => ({ x: enemy.x + 0.5, z: enemy.z + 0.5, radius: 2.5 })),
            ...(arena.props ?? []).map((placement) => {
              const definition = getProp(placement.prop)
              return {
                x: placement.x + definition.width / 2,
                z: placement.z + definition.depth / 2,
                radius: Math.hypot(definition.width, definition.depth) / 2 + 2,
              }
            }),
          ]
        : undefined
      const terrainSeed = (getRunSeed() ^ getArenaIndex()) >>> 0
      const terrainBounds = {
        minX: level.minX,
        maxX: level.maxX,
        minZ: level.minZ,
        maxZ: level.maxZ,
        cylinder: this.arenaCylinder,
        ...(!sky ? { tunnel: { x: terrainExit.x + 0.5, z: terrainExit.z + 0.5, width: 10, flatWidth: 6 } } : {}),
      }
      this.testTerrain = sky
        ? createSkyTerrain(this.third.scene, terrainSeed, { ...terrainBounds, safeZones })
        : createTestTerrain(this.third.scene, terrainSeed, theme, terrainBounds)

      const wallMaterial = new THREE.SpriteMaterial({
        map: getParticleTexture(),
        color: '#4fc3ff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
      const wallFlash = new THREE.Sprite(wallMaterial)
      wallFlash.visible = false
      wallFlash.renderOrder = 20
      this.third.scene.add(wallFlash)
      this.wallFlash = wallFlash
      this.deconstructor.add(() => {
        wallMaterial.dispose()
      })
    } else {
      if (city) {
        this.buildCitySkyscrapers(level, arena)
      } else {
        for (const tile of level.tiles) {
          this.buildTile(tile)
        }
      }
    }

    await this.spawnProps()

    const playerSpawn = level.entities.find((entity) => getModelType(entity.type).kind === 'player')

    if (playerSpawn) {
      await this.buildPlayer(playerSpawn)
    }

    if (this.testTerrain) {
      this.py = this.testTerrain.heightAt(this.px, this.pz)
      this.grounded = true
      this.player?.setPosition(this.px, this.pz, this.py)
    }

    this.respawnPoint = { x: this.px, y: this.py, z: this.pz }

    for (const entity of level.entities) {
      if (getModelType(entity.type).kind !== 'player') {
        await this.buildEntity(entity)
      }
    }

    await this.equipWeapon()
    await this.projectileVisuals.prepareArrow()
    await this.buildExitDoor(arena)

    if (arena.kind === 'merchant') {
      this.arenaCleared = true
      this.focusTarget = undefined

      if (isOutdoor) {
        await this.spawnOutdoorMerchant()
      } else {
        await this.spawnMerchantNpc()
        await this.spawnMerchantWares()
      }

      this.revealExitDoor(true)
    } else {
      await this.spawnInitialWave()
    }

    if (infernal) {
      await this.fire.spawn(
        arena,
        this.testTerrain!,
        this.props,
        this.tileSize,
        this.arenaCylinder,
        (id) => BUILDING_PROPS.has(id),
        (x, z) => this.solid.has(cellKey(x, 1, z)),
        async (x, z) => {
          await this.spawnProp({ prop: 'bonfire', x, z, rotation: 0 })
        },
      )
    }

    if (isTouchControlsEnabled()) {
      this.touch = new TouchControls(this, {
        onJump: () => {
          if (this.state === 'playing') this.jumpQueued = true
        },
        onAction: () => {
          if (this.state === 'playing') this.attackQueued = true
        },
        onDash: () => {
          if (this.state === 'playing') this.rollQueued = true
        },
        onInteract: () => {
          if (this.state === 'playing') this.interactQueued = true
        },
        onFocus: () => {
          if (this.state === 'playing') this.toggleFocus()
        },
        onStrongAttack: () => {
          if (this.state === 'playing') this.strongAttackQueued = true
        },
        onGrappleStart: () => {
          if (this.state === 'playing') {
            this.grappleHeld = true
            this.grappleQueued = true
          }
        },
        onGrappleEnd: () => {
          this.grappleHeld = false
          this.grappleQueued = false
          this.clearGrapple()
        },
        onPause: () => {
          if (this.state === 'playing') this.pause()
        },
        onLook: (dx, dy) => {
          this.cameraYaw -= dx * 0.008
          this.cameraPitch = clamp(this.cameraPitch + dy * 0.006, CAMERA_MIN_PITCH, CAMERA_MAX_PITCH)
        },
      })
    }

    this.ui = new CanvasUi(
      this,
      (frame) => this.drawHud(frame),
      [this.resumeButton, this.pauseStatsButton, this.retryButton, this.menuButton, ...this.boonButtons],
      canvasUiOptions(),
    )
    this.attachInput()
    this.deconstructor.add(() => this.fire.clear())
    this.updateCamera()
    hideLoading()
    audio.playMusic()
    this.applyQuality()

    void hemisphereLight
  }

  setSize(width: number, height: number) {
    super.setSize(width, height)
    this.aspect = width / Math.max(1, height)

    const camera = this.third.camera
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.aspect = this.aspect
      camera.updateProjectionMatrix()
    }

    this.ui?.resize()
  }

  /** Applies the adaptive quality tier to every optional visual system. */
  private applyQuality() {
    const settings = this.quality.settings

    this.particles.setQuality(settings.particleScale, settings.maxBursts, settings.maxParticles)
    this.fire.setDetailGlows(settings.glows)
    this.weaponTrail?.setEnabled(settings.weaponTrail)
    this.third.renderer.shadowMap.enabled = settings.shadows

    if (settings.shadows) {
      this.third.renderer.shadowMap.needsUpdate = true
    }

    for (const enemy of this.enemies) {
      if (enemy.glow) {
        enemy.glow.sprite.visible = settings.glows
      }
    }

    for (const pickup of this.pickups) {
      pickup.glow.visible = settings.glows
    }

    for (const ware of this.merchantWares) {
      ware.glow.visible = settings.glows
    }

    if (this.exitDoor) {
      this.exitDoor.glow.visible = settings.glows
    }
  }

  update(_time: number, delta: number) {
    const dt = Math.min(delta / 1000, 0.05)

    if (this.state === 'playing' && this.quality.update(delta / 1000)) {
      this.applyQuality()
    }

    this.elapsed += dt
    this.trailDelta = dt
    this.stats = getRunStats()
    this.health = getRunHealth()
    this.maxHealth = this.stats.maxHealth
    this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt)
    this.damageFlash = Math.max(0, this.damageFlash - dt)
    this.updatePickupNotice(dt)
    this.particles.update(dt)
    this.fire.update(
      dt,
      this.elapsed,
      this.state === 'playing',
      this.px,
      this.pz,
      this.enemies,
      (amount) => this.burnPlayer(amount),
      (enemy, damage) => this.damageEnemy(enemy, damage, 0, 0, true),
    )
    this.updateWallFlash(dt)

    if (this.damageFlash > 0) {
      this.ui?.invalidate()
    }

    if (this.state === 'playing') {
      if (updateRunEffects(dt)) {
        this.ui?.invalidate()
      }

      this.pollGamepad()
      this.updateCameraInput(dt)
      this.updatePlayer(dt)
      this.updateAmmoRegen(dt)

      if (this.state === 'playing') {
        this.updateNavigation(dt)
        this.updateEnemies(dt)
        this.updateProjectiles(dt)
        this.updatePickups(dt)
        this.checkPlayerContacts()
        this.updateInteractionTargets()

        if (this.merchantWares.length) {
          this.updateMerchantWares()
        }
      }
    } else if (this.state === 'paused') {
      this.pollOverlayGamepad(true)
      this.updateCameraInput(dt)
    } else if (this.state === 'dead') {
      this.pollOverlayGamepad(false)
    } else if (this.state === 'interstitial') {
      this.pollBoonGamepad()
    }

    // Overlay buttons live on the canvas, so the full-screen touch zones must
    // stop intercepting whenever a pause/death/interstitial/loading menu is up.
    this.touch?.setEnabled(this.state === 'playing')

    this.updateDebugOverlay()
    this.updateFocus(dt)
    this.updateCamera()
    this.updateGrappleAim()
    this.ui?.update()
  }

  // ---------------------------------------------------------------------------
  // Player
  // ---------------------------------------------------------------------------

  private clearGrapple() {
    if (this.grappleLine) {
      this.third.scene.remove(this.grappleLine)
      this.grappleLine.geometry.dispose()
      this.grappleLine.material.dispose()
      this.grappleLine = undefined
    }

    this.grappleAnchor = undefined
    this.grappleLength = 0
  }

  private tryGrapple() {
    const target = this.grappleTarget

    if (!target || this.grappleAnchor) {
      return false
    }

    const player = new THREE.Vector3(this.px, this.py + 1, this.pz)
    const distance = player.distanceTo(target)

    if (distance < 2 || distance > 55) {
      return false
    }

    this.grappleAnchor = target.clone()
    this.grappleLength = distance
    const geometry = new THREE.BufferGeometry().setFromPoints([player, target])
    const material = new THREE.LineBasicMaterial({ color: 0xdcecff, depthTest: true, transparent: true, opacity: 0.9 })
    this.grappleLine = new THREE.Line(geometry, material)
    this.grappleLine.renderOrder = 8
    this.third.scene.add(this.grappleLine)
    return true
  }

  private applyGrappleConstraint(dt: number) {
    const anchor = this.grappleAnchor

    if (!anchor) {
      return
    }

    this.grappleLength = Math.max(GRAPPLE_MIN_LENGTH, this.grappleLength - GRAPPLE_REEL_SPEED * dt)

    const player = new THREE.Vector3(this.px, this.py + 1, this.pz)
    const offset = player.sub(anchor)
    const distance = offset.length()

    if (distance <= this.grappleLength || distance < 0.001) {
      return
    }

    offset.multiplyScalar(this.grappleLength / distance)
    this.px = anchor.x + offset.x
    this.py = Math.max(1, anchor.y + offset.y - 1)
    this.pz = anchor.z + offset.z
    const groundY = groundHeightAt(this.testTerrain, this.px, this.pz, 1)

    if (this.py > groundY + 0.05) {
      this.grounded = false
    }

    const nx = offset.x / this.grappleLength
    const ny = offset.y / this.grappleLength
    const nz = offset.z / this.grappleLength
    const outwardSpeed = this.vx * nx + this.vy * ny + this.vz * nz

    if (outwardSpeed > 0) {
      this.vx -= outwardSpeed * nx
      this.vy -= outwardSpeed * ny
      this.vz -= outwardSpeed * nz
    }
  }

  /** Aim from the screen center and attach to elevated brick faces in any arena. */
  private updateGrappleAim() {
    if (this.state !== 'playing') {
      this.grappleTarget = undefined
      return
    }

    this.grappleAimTimer -= this.trailDelta

    if (this.grappleAimTimer > 0) {
      this.updateGrappleLine()
      return
    }

    this.grappleAimTimer = 0.05
    this.grappleTarget = undefined

    const camera = this.third.camera
    const raycaster = new THREE.Raycaster()
    raycaster.far = 55
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera)
    this.third.scene.updateMatrixWorld(true)

    for (const hit of raycaster.intersectObjects(this.grappleSurfaces, true)) {
      if (hit.point.y < 3) {
        break
      }

      const inside = hit.point.clone().addScaledVector(raycaster.ray.direction, -0.08)
      const cell = cellKey(Math.floor(inside.x), Math.floor(inside.y), Math.floor(inside.z))

      if (this.solid.has(cell)) {
        this.grappleTarget = hit.point.clone()
        break
      }
    }

    this.updateGrappleLine()
  }

  private updateGrappleLine() {
    if (!this.grappleAnchor || !this.grappleLine) {
      return
    }

    const from = new THREE.Vector3(this.px, this.py + 1, this.pz)
    this.grappleLine.geometry.setFromPoints([from, this.grappleAnchor])
    this.grappleLine.geometry.computeBoundingSphere()
  }

  private updatePlayer(dt: number) {
    if (this.attackTimer > 0) {
      this.attackElapsed += dt
      this.processAttackHitWindow()
      this.attackTimer = Math.max(0, this.attackTimer - dt)
    }

    this.updateBurst(dt)
    this.attackBufferTimer = Math.max(0, this.attackBufferTimer - dt)

    if (this.attackBufferTimer <= 0) {
      this.attackBufferPending = false
    }

    const comboWasOpen = this.comboWindow > 0
    this.comboWindow = Math.max(0, this.comboWindow - dt)

    if (comboWasOpen && this.comboWindow <= 0) {
      this.comboStep = 0
      if (this.comboRecovery) {
        this.player?.playSwordRecovery(this.comboRecovery)
      }
      this.comboRecovery = undefined
    }

    this.rollCooldown = Math.max(0, this.rollCooldown - dt)
    this.rollTimer = Math.max(0, this.rollTimer - dt)
    this.staminaCooldown = Math.max(0, this.staminaCooldown - dt)

    if (this.staminaCooldown <= 0) {
      const maxStamina = getRunStats().maxStamina
      const stamina = getRunStamina()

      if (stamina < maxStamina) {
        setRunStamina(Math.min(maxStamina, stamina + STAMINA_REGEN * this.stats.staminaRegen * dt))
        this.ui?.invalidate()
      }
    }

    if (this.grappleQueued) {
      this.grappleQueued = false
      this.tryGrapple()
    }

    if (this.interactQueued) {
      this.interactQueued = false
      this.interact()
    }

    let strafe = (this.isDown('d') ? 1 : 0) - (this.isDown('a') ? 1 : 0)
    let forward = (this.isDown('w') ? 1 : 0) - (this.isDown('s') ? 1 : 0)

    // Gamepad: left stick or the d-pad.
    if (strafe === 0 && forward === 0) {
      const pad = firstGamepad()
      const stickX = pad?.axes[0] ?? 0
      const stickY = pad?.axes[1] ?? 0

      if (Math.abs(stickX) > STICK_DEADZONE) strafe = stickX
      if (Math.abs(stickY) > STICK_DEADZONE) forward = -stickY

      if (strafe === 0 && forward === 0) {
        if (pad?.buttons[GAMEPAD_DPAD_RIGHT]?.pressed) strafe = 1
        else if (pad?.buttons[GAMEPAD_DPAD_LEFT]?.pressed) strafe = -1
        else if (pad?.buttons[GAMEPAD_DPAD_UP]?.pressed) forward = 1
        else if (pad?.buttons[GAMEPAD_DPAD_DOWN]?.pressed) forward = -1
      }
    }

    // Touch joystick (drag from where you touched on the left half).
    if (strafe === 0 && forward === 0 && this.touch) {
      if (Math.abs(this.touch.moveX) > 0.2) strafe = this.touch.moveX
      if (Math.abs(this.touch.moveY) > 0.2) forward = this.touch.moveY
    }

    // Swinging the sword roots the player: no movement and no jumping.
    if (this.attackTimer > 0) {
      strafe = 0
      forward = 0
      this.jumpQueued = false
    }

    // Camera-relative movement on the ground plane.
    const forwardX = -Math.sin(this.cameraYaw)
    const forwardZ = -Math.cos(this.cameraYaw)
    const rightX = Math.cos(this.cameraYaw)
    const rightZ = -Math.sin(this.cameraYaw)

    let dirX = rightX * strafe + forwardX * forward
    let dirZ = rightZ * strafe + forwardZ * forward
    const length = Math.hypot(dirX, dirZ)

    if (length > 1) {
      dirX /= length
      dirZ /= length
    }

    const moving = Math.hypot(dirX, dirZ) > 0.05
    const cameraAim = THREE.MathUtils.euclideanModulo(this.cameraYaw + Math.PI, Math.PI * 2)

    if (moving) {
      this.lastMoveAngle = Math.atan2(dirX, dirZ)
    }

    if (this.gatherTimer > 0) {
      if (
        this.jumpQueued ||
        this.attackQueued ||
        this.strongAttackQueued ||
        this.rollQueued ||
        !this.gatherPickup ||
        !this.pickups.includes(this.gatherPickup)
      ) {
        this.cancelGather()
      } else {
        this.gatherTimer -= dt
        this.vx = 0
        this.vz = 0
        this.jumpQueued = false
        this.attackQueued = false
        this.strongAttackQueued = false
        this.rollQueued = false
        this.moveVertical(dt)
        this.player?.playInteract()
        this.player?.setPosition(this.px, this.pz, this.py)
        this.player?.faceAngle(this.facingAngle)
        this.ui?.invalidate()

        if (this.gatherTimer <= 0) {
          const pickup = this.gatherPickup
          this.gatherTimer = 0
          this.gatherPickup = undefined

          if (pickup) {
            this.collectPickup(pickup)
          }
        }

        return
      }
    }

    if (this.channelTimer > 0) {
      if (
        this.jumpQueued ||
        this.attackQueued ||
        this.strongAttackQueued ||
        this.rollQueued ||
        !this.channelTarget ||
        !this.props.includes(this.channelTarget)
      ) {
        this.cancelChannel()
      } else {
        this.channelTimer -= dt
        this.vx = 0
        this.vz = 0
        this.jumpQueued = false
        this.attackQueued = false
        this.strongAttackQueued = false
        this.rollQueued = false
        this.moveVertical(dt)
        this.player?.playInteract()
        this.player?.setPosition(this.px, this.pz, this.py)
        this.player?.faceAngle(this.facingAngle)
        this.ui?.invalidate()

        if (this.channelTimer <= 0) {
          this.finishChannel()
        }

        return
      }
    }

    if (this.rollQueued) {
      this.rollQueued = false

      if (this.grounded && this.rollCooldown <= 0 && this.attackTimer <= 0 && this.rollTimer <= 0) {
        if (getRunStamina() >= ROLL_STAMINA_COST) {
          setRunStamina(getRunStamina() - ROLL_STAMINA_COST)
          this.staminaCooldown = STAMINA_REGEN_DELAY * this.stats.staminaDelay
          // Spend the bar on the input frame; waiting for the roll clip to end
          // makes the cost look like it lands late.
          this.ui?.invalidate()
          const rollDirX = moving ? dirX : Math.sin(this.facingAngle)
          const rollDirZ = moving ? dirZ : Math.cos(this.facingAngle)
          const rollLength = Math.hypot(rollDirX, rollDirZ) || 1
          this.rollDirX = rollDirX / rollLength
          this.rollDirZ = rollDirZ / rollLength
          this.facingAngle = Math.atan2(this.rollDirX, this.rollDirZ)
          this.rollTimer = ROLL_DURATION
          this.rollCooldown = ROLL_COOLDOWN
          this.attackBufferTimer = 0
          this.attackBufferPending = false
          this.comboStep = 0
          this.comboWindow = 0
          this.comboRecovery = undefined
          this.invulnerableTimer = Math.max(this.invulnerableTimer, ROLL_INVULNERABILITY)
          this.player?.playRoll(ROLL_DURATION)
          audio.play('land')
        }
      }
    }

    const rolling = this.rollTimer > 0

    // Face the roll while rolling, and the camera while moving so directional
    // run clips line up with camera-relative input. Attacks keep the last
    // walking direction. Standing still leaves facing alone so the camera can
    // orbit around the character.
    if (this.attackTimer > 0) {
      // Keep the committed attack/walking direction.
    } else if (rolling) {
      this.facingAngle = Math.atan2(this.rollDirX, this.rollDirZ)
    } else if (moving) {
      this.facingAngle = cameraAim
    }

    if (rolling) {
      this.vx = this.rollDirX * ROLL_SPEED
      this.vz = this.rollDirZ * ROLL_SPEED
      this.jumpQueued = false
      this.attackQueued = false
      this.strongAttackQueued = false
    } else {
      const speed = MOVE_SPEED * (1 + this.stats.moveSpeed)
      const targetVx = dirX * speed
      const targetVz = dirZ * speed

      // Snappy ground control, slightly floatier in the air.
      const acceleration = (this.grounded ? 60 : 24) * dt
      this.vx += clamp(targetVx - this.vx, -acceleration, acceleration)
      this.vz += clamp(targetVz - this.vz, -acceleration, acceleration)

      if (this.jumpQueued) {
        if (this.grounded) {
          this.vy = JUMP_SPEED
          this.grounded = false
        }

        this.jumpQueued = false
      }

      if (this.strongAttackQueued || this.attackQueued) {
        this.attackBufferStrong = this.strongAttackQueued
        this.attackBufferPending = true
        this.attackBufferTimer = Math.max(ATTACK_INPUT_BUFFER, this.attackTimer + ATTACK_INPUT_BUFFER_GRACE)
        this.strongAttackQueued = false
        this.attackQueued = false
      }

      if (this.attackBufferPending && this.attackTimer <= 0 && this.rollTimer <= 0 && this.grounded) {
        const strong = this.attackBufferStrong
        this.attackBufferPending = false
        this.attackBufferTimer = 0
        this.attack(strong)
      }
    }

    const wasGrounded = this.grounded
    const impactVelocity = this.vy
    this.moveHorizontal(dt)

    if (this.testTerrain) {
      this.px = clamp(this.px, -TEST_TERRAIN_LIMIT, TEST_TERRAIN_LIMIT)
      this.pz = clamp(this.pz, -TEST_TERRAIN_LIMIT, TEST_TERRAIN_LIMIT)
    }

    this.moveVertical(dt)
    this.applyGrappleConstraint(dt)

    if (!wasGrounded && this.grounded && impactVelocity < -4) {
      audio.play('land')
    }

    if (this.player) {
      if (this.attackTimer > 0) {
        // The attack clip owns the pose while it plays.
        this.airborne = false
      } else if (rolling) {
        // The roll clip owns the pose while it plays.
        this.airborne = false
      } else if (this.grounded) {
        this.airborne = false

        if (moving) {
          if (Math.abs(forward) >= Math.abs(strafe)) {
            if (forward >= 0) {
              this.player.playRun()
            } else {
              this.player.playRunBack()
            }
          } else if (strafe >= 0) {
            this.player.playRunRight()
          } else {
            this.player.playRunLeft()
          }
        } else if (this.weapon.animation === 'shoot') {
          this.player.playIdleGun()
        } else {
          this.player.playIdleHold()
        }
      } else if (!this.airborne) {
        // One-shot: play the jump clip once instead of restarting it each frame.
        this.airborne = true
        this.player.playJump()
      }

      this.player.setPosition(this.px, this.pz, this.py)
      this.player.faceAngle(this.facingAngle)
    }
  }

  private moveHorizontal(dt: number) {
    if (this.vx !== 0) {
      this.px += this.vx * dt
      this.resolveHorizontal('x')
    }

    if (this.vz !== 0) {
      this.pz += this.vz * dt
      this.resolveHorizontal('z')
    }

    const level = this.level
    const cylinder = this.testTerrain ? this.arenaCylinder : undefined

    if (cylinder) {
      const limit = Math.max(0, cylinder.radius - PLAYER_HALF_WIDTH)
      const dx = this.px - cylinder.x
      const dz = this.pz - cylinder.z
      const distance = Math.hypot(dx, dz)

      if (distance > limit) {
        const nx = distance > 0.001 ? dx / distance : 1
        const nz = distance > 0.001 ? dz / distance : 0
        this.px = cylinder.x + nx * limit
        this.pz = cylinder.z + nz * limit

        if (this.wallFlash && this.vx * nx + this.vz * nz > 0.01) {
          this.showWallFlashAt(cylinder.x + nx * cylinder.radius, cylinder.z + nz * cylinder.radius)
        }
      }
    } else if (level) {
      const minX = level.minX + PLAYER_HALF_WIDTH
      const minZ = level.minZ + PLAYER_HALF_WIDTH
      const maxX = Math.max(minX, level.maxX - PLAYER_HALF_WIDTH)
      const maxZ = Math.max(minZ, level.maxZ - PLAYER_HALF_WIDTH)
      this.px = clamp(this.px, minX, maxX)
      this.pz = clamp(this.pz, minZ, maxZ)

      if (this.wallFlash) {
        const pushingMinX = this.px <= minX + 0.001 && this.vx < -0.01
        const pushingMaxX = this.px >= maxX - 0.001 && this.vx > 0.01
        const pushingMinZ = this.pz <= minZ + 0.001 && this.vz < -0.01
        const pushingMaxZ = this.pz >= maxZ - 0.001 && this.vz > 0.01

        if (pushingMinX || pushingMaxX) {
          this.showWallFlashAt(pushingMinX ? level.minX : level.maxX, this.pz)
        } else if (pushingMinZ || pushingMaxZ) {
          this.showWallFlashAt(this.px, pushingMinZ ? level.minZ : level.maxZ)
        }
      }
    }
  }

  private showWallFlashAt(x: number, z: number) {
    const wall = this.wallFlash

    if (!wall) {
      return
    }

    const ground = groundHeightAt(this.testTerrain, x, z, 0)

    if (this.wallFlashTimer <= 0) {
      this.particles.spawn(x, ground + 1, z, '#4fc3ff', 10, 0.8, 0.35)
    }

    wall.position.set(x, ground + 0.9, z)
    wall.scale.set(1.4, 1.4, 1)
    wall.visible = true
    ;(wall.material as THREE.SpriteMaterial).opacity = 0.8
    this.wallFlashTimer = WALL_FLASH_DURATION
  }

  private updateWallFlash(dt: number) {
    const wall = this.wallFlash

    if (!wall || this.wallFlashTimer <= 0) {
      return
    }

    this.wallFlashTimer = Math.max(0, this.wallFlashTimer - dt)
    const ratio = this.wallFlashTimer / WALL_FLASH_DURATION
    ;(wall.material as THREE.SpriteMaterial).opacity = ratio * 0.8
    const scale = 1.4 + (1 - ratio) * 0.8
    wall.scale.set(scale, scale, 1)

    if (this.wallFlashTimer <= 0) {
      wall.visible = false
    }
  }

  private resolveHorizontal(axis: Axis, pushDepth = 0) {
    const tile = this.tileSize
    const velocity = axis === 'x' ? this.vx : this.vz
    const direction: 1 | -1 = velocity > 0 ? 1 : -1

    if (velocity === 0) {
      return
    }

    const half = PLAYER_HALF_WIDTH
    const x0 = Math.floor((this.px - half + 0.02) / tile)
    const x1 = Math.floor((this.px + half - 0.02) / tile)
    const z0 = Math.floor((this.pz - half + 0.02) / tile)
    const z1 = Math.floor((this.pz + half - 0.02) / tile)
    const y0 = Math.floor((this.py + 0.05) / tile)
    const y1 = Math.floor((this.py + PLAYER_HEIGHT - 0.05) / tile)

    let limit = direction > 0 ? Infinity : -Infinity

    for (let x = x0; x <= x1; x += 1) {
      for (let z = z0; z <= z1; z += 1) {
        for (let y = y0; y <= y1; y += 1) {
          if (!this.solid.has(cellKey(x, y, z))) {
            continue
          }

          if (axis === 'x') {
            limit = direction > 0 ? Math.min(limit, x * tile) : Math.max(limit, (x + 1) * tile)
          } else {
            limit = direction > 0 ? Math.min(limit, z * tile) : Math.max(limit, (z + 1) * tile)
          }
        }
      }
    }

    if (limit !== Infinity && limit !== -Infinity && pushDepth < 2 && this.tryPushMovable(axis, direction)) {
      this.resolveHorizontal(axis, pushDepth + 1)
      return
    }

    if (axis === 'x') {
      if (limit !== Infinity && limit !== -Infinity) {
        this.px = direction > 0 ? limit - half : limit + half
      }
    } else if (limit !== Infinity && limit !== -Infinity) {
      this.pz = direction > 0 ? limit - half : limit + half
    }
  }

  private tryPushMovable(axis: Axis, direction: 1 | -1) {
    const tile = this.tileSize
    const half = PLAYER_HALF_WIDTH
    const x0 = Math.floor((this.px - half + 0.02) / tile)
    const x1 = Math.floor((this.px + half - 0.02) / tile)
    const z0 = Math.floor((this.pz - half + 0.02) / tile)
    const z1 = Math.floor((this.pz + half - 0.02) / tile)
    const y0 = Math.floor((this.py + 0.05) / tile)
    const y1 = Math.floor((this.py + PLAYER_HEIGHT - 0.05) / tile)

    const tryCell = (x: number, z: number) => {
      for (let y = y0; y <= y1; y += 1) {
        const prop = this.propByCell.get(cellKey(x, y, z))

        if (prop?.definition.behavior === 'movable') {
          return this.moveProp(prop, axis, direction)
        }
      }

      return false
    }

    if (axis === 'x') {
      const x = direction > 0 ? x1 + 1 : x0 - 1

      for (let z = z0; z <= z1; z += 1) {
        if (tryCell(x, z)) {
          return true
        }
      }

      return false
    }

    const z = direction > 0 ? z1 + 1 : z0 - 1

    for (let x = x0; x <= x1; x += 1) {
      if (tryCell(x, z)) {
        return true
      }
    }

    return false
  }

  private moveProp(prop: PropInstance, axis: Axis, direction: 1 | -1) {
    const dx = axis === 'x' ? direction : 0
    const dz = axis === 'z' ? direction : 0
    const own = new Set(prop.cells)
    const top = Math.max(1, Math.ceil(prop.definition.height))

    for (let x = prop.x + dx; x < prop.x + dx + prop.definition.width; x += 1) {
      for (let z = prop.z + dz; z < prop.z + dz + prop.definition.depth; z += 1) {
        for (let y = prop.baseY; y < prop.baseY + top; y += 1) {
          const key = cellKey(x, y, z)

          if (this.solid.has(key) && !own.has(key)) {
            return false
          }

          const other = this.propByCell.get(key)

          if (other && other !== prop) {
            return false
          }
        }
      }
    }

    this.removePropSolid(prop)
    prop.x += dx
    prop.z += dz
    this.addPropSolid(prop)
    prop.entity.setPosition(
      prop.x + prop.definition.width / 2,
      prop.z + prop.definition.depth / 2,
      prop.baseY * this.tileSize,
    )
    return true
  }

  private moveVertical(dt: number) {
    const wasGrounded = this.grounded
    this.vy = Math.max(this.vy - GRAVITY * dt, -MAX_FALL_SPEED)
    this.py += this.vy * dt

    if (this.testTerrain) {
      const ground = this.testTerrain.heightAt(this.px, this.pz)

      if (this.py <= ground) {
        this.py = ground
        this.vy = 0
        this.grounded = true
      } else if (wasGrounded && this.vy <= 0 && this.py - ground <= TERRAIN_GROUND_SNAP) {
        // Follow small downhill gradients without switching to the falling clip.
        this.py = ground
        this.vy = 0
        this.grounded = true
      } else {
        this.grounded = false
      }

      return
    }

    this.grounded = false
    this.resolveVertical()
  }

  private resolveVertical() {
    const tile = this.tileSize
    const half = PLAYER_HALF_WIDTH
    const x0 = Math.floor((this.px - half + 0.05) / tile)
    const x1 = Math.floor((this.px + half - 0.05) / tile)
    const z0 = Math.floor((this.pz - half + 0.05) / tile)
    const z1 = Math.floor((this.pz + half - 0.05) / tile)

    if (this.vy <= 0) {
      const y0 = Math.floor((this.py - 0.02) / tile)
      const y1 = Math.floor((this.py + PLAYER_HEIGHT) / tile)
      let limit = -Infinity

      for (let x = x0; x <= x1; x += 1) {
        for (let z = z0; z <= z1; z += 1) {
          for (let y = y0; y <= y1; y += 1) {
            if (this.solid.has(cellKey(x, y, z))) {
              limit = Math.max(limit, (y + 1) * tile)
            }
          }
        }
      }

      if (limit !== -Infinity) {
        this.py = limit
        this.vy = 0
        this.grounded = true
      }
    } else {
      const y0 = Math.floor(this.py / tile)
      const y1 = Math.floor((this.py + PLAYER_HEIGHT - 0.001) / tile)
      let limit = Infinity

      for (let x = x0; x <= x1; x += 1) {
        for (let z = z0; z <= z1; z += 1) {
          for (let y = y0; y <= y1; y += 1) {
            if (this.solid.has(cellKey(x, y, z))) {
              limit = Math.min(limit, y * tile)
            }
          }
        }
      }

      if (limit !== Infinity) {
        this.py = limit - PLAYER_HEIGHT
        this.vy = 0
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Enemies
  // ---------------------------------------------------------------------------

  private updateNavigation(dt: number) {
    this.navigation.update(dt, this.px, this.pz, this.tileSize, (x, z) => this.navigationCellWalkable(x, z))
  }

  private navigationCellWalkable(x: number, z: number) {
    const arena = this.arena

    if (!arena) {
      return false
    }

    if (this.arenaCylinder) {
      const cellX = (x + 0.5) * this.tileSize
      const cellZ = (z + 0.5) * this.tileSize

      if (
        Math.hypot(cellX - this.arenaCylinder.x, cellZ - this.arenaCylinder.z) >
        this.arenaCylinder.radius - PLAYER_HALF_WIDTH
      ) {
        return false
      }
    } else if (x < 1 || x > arena.width - 2 || z < 1 || z > arena.depth - 2) {
      return false
    }

    if (!this.hasGroundAt((x + 0.5) * this.tileSize, (z + 0.5) * this.tileSize, PLAYER_HALF_WIDTH)) {
      return false
    }

    const key = cellKey(x, 1, z)
    return !this.solid.has(key) && !this.fire.hasBlockedCell(key)
  }

  private enemyAtCell(x: number, z: number, self: Enemy) {
    for (const enemy of this.enemies) {
      if (enemy === self || enemy.dying) {
        continue
      }

      if (Math.floor(enemy.x / this.tileSize) === x && Math.floor(enemy.z / this.tileSize) === z) {
        return true
      }
    }

    return false
  }

  private navigationTarget(enemy: Enemy) {
    return this.navigation.target(enemy.x, enemy.z, this.px, this.pz, this.tileSize, (x, z) =>
      this.enemyAtCell(x, z, enemy),
    )
  }

  private moveEnemyToward(enemy: Enemy, targetX: number, targetZ: number, speed: number, dt: number, avoidFire = true) {
    const dx = targetX - enemy.x
    const dz = targetZ - enemy.z
    const distance = Math.hypot(dx, dz)

    if (distance < 0.01) {
      return false
    }

    const step = speed * dt
    const nextX = enemy.x + (dx / distance) * step
    const nextZ = enemy.z + (dz / distance) * step

    if (this.tryEnemyBreakProp(enemy, nextX, nextZ)) {
      return false
    }

    if (!this.enemyStepBlocked(enemy, nextX, nextZ, avoidFire)) {
      enemy.x = nextX
      enemy.z = nextZ
      return true
    }

    if (!this.enemyStepBlocked(enemy, nextX, enemy.z, avoidFire)) {
      enemy.x = nextX
      return true
    }

    if (!this.enemyStepBlocked(enemy, enemy.x, nextZ, avoidFire)) {
      enemy.z = nextZ
      return true
    }

    // Slide sideways around another enemy or a fire patch instead of freezing.
    const sideX = -dz / distance
    const sideZ = dx / distance

    if (!this.enemyStepBlocked(enemy, enemy.x + sideX * step, enemy.z + sideZ * step, avoidFire)) {
      enemy.x += sideX * step
      enemy.z += sideZ * step
      return true
    }

    if (!this.enemyStepBlocked(enemy, enemy.x - sideX * step, enemy.z - sideZ * step, avoidFire)) {
      enemy.x -= sideX * step
      enemy.z -= sideZ * step
      return true
    }

    return false
  }

  /** Breaks a destructible prop blocking a monster's step, on a short cooldown. */
  private tryEnemyBreakProp(enemy: Enemy, x: number, z: number) {
    if (enemy.propAttackTimer > 0) {
      return false
    }

    const tile = this.tileSize
    const x0 = Math.floor((x - enemy.halfWidth + 0.05) / tile)
    const x1 = Math.floor((x + enemy.halfWidth - 0.05) / tile)
    const z0 = Math.floor((z - enemy.halfWidth + 0.05) / tile)
    const z1 = Math.floor((z + enemy.halfWidth - 0.05) / tile)
    const y0 = Math.floor((enemy.y + 0.1) / tile)
    const y1 = Math.floor((enemy.y + enemy.height - 0.1) / tile)

    for (let cx = x0; cx <= x1; cx += 1) {
      for (let cz = z0; cz <= z1; cz += 1) {
        for (let cy = y0; cy <= y1; cy += 1) {
          const prop = this.propByCell.get(cellKey(cx, cy, cz))

          if (prop?.definition.behavior !== 'destructible') {
            continue
          }

          enemy.propAttackTimer = 0.55
          enemy.animationLock = 0.3
          enemy.entity.playAttack()
          this.damageProp(prop, Math.max(6, Math.round(enemy.damage * 1.5)))
          this.particles.spawn(enemy.x, enemy.y + enemy.height * 0.5, enemy.z, '#ffd166', 8, 1, 0.35)
          return true
        }
      }
    }

    return false
  }

  private enemyStepBlocked(enemy: Enemy, x: number, z: number, avoidFire = true) {
    return (
      this.enemyBlockedAt(enemy, x, z) || (avoidFire && this.fire.avoidStep(enemy.x, enemy.z, x, z, enemy.halfWidth))
    )
  }

  /**
   * Breadth-first search for the nearest cell outside every fire patch. Paths
   * may cross fire, but walls and the arena bounds are respected, so this finds
   * the quickest way out instead of guessing an angle.
   */
  private escapeFire(enemy: Enemy, speed: number, dt: number) {
    const target = this.fire.escapeTarget(enemy, this.tileSize, (x, z) => this.enemyCellWalkable(enemy, x, z))

    if (!target) {
      return false
    }

    return this.moveEnemyToward(enemy, target.x, target.z, speed, dt, false)
  }

  private enemyCellWalkable(enemy: Enemy, x: number, z: number) {
    const tile = this.tileSize
    const centerX = (x + 0.5) * tile
    const centerZ = (z + 0.5) * tile

    if (this.solid.has(cellKey(x, 1, z))) {
      return false
    }

    if (!this.hasGroundAt(centerX, centerZ, enemy.halfWidth * 0.7)) {
      return false
    }

    if (this.arenaCylinder) {
      return (
        Math.hypot(centerX - this.arenaCylinder.x, centerZ - this.arenaCylinder.z) <=
        this.arenaCylinder.radius - enemy.halfWidth
      )
    }

    if (this.level) {
      return (
        centerX >= this.level.minX + enemy.halfWidth &&
        centerX <= this.level.maxX - enemy.halfWidth &&
        centerZ >= this.level.minZ + enemy.halfWidth &&
        centerZ <= this.level.maxZ - enemy.halfWidth
      )
    }

    return true
  }

  private clampEnemyToCylinder(enemy: Enemy) {
    const cylinder = this.arenaCylinder

    if (!cylinder) {
      return
    }

    const limit = Math.max(0, cylinder.radius - enemy.halfWidth)
    const dx = enemy.x - cylinder.x
    const dz = enemy.z - cylinder.z
    const distance = Math.hypot(dx, dz)

    if (distance <= limit) {
      return
    }

    const nx = distance > 0.001 ? dx / distance : 1
    const nz = distance > 0.001 ? dz / distance : 0
    enemy.x = cylinder.x + nx * limit
    enemy.z = cylinder.z + nz * limit
  }

  private hasLineOfSight(fromX: number, fromZ: number, toX: number, toZ: number) {
    const dx = toX - fromX
    const dz = toZ - fromZ
    const distance = Math.hypot(dx, dz)
    const steps = Math.ceil(distance / 0.25)

    for (let step = 1; step < steps; step += 1) {
      const t = step / steps
      const x = Math.floor((fromX + dx * t) / this.tileSize)
      const z = Math.floor((fromZ + dz * t) / this.tileSize)

      if (this.solid.has(cellKey(x, 1, z))) {
        return false
      }
    }

    return true
  }

  private updateEnemies(dt: number) {
    const fallLimit = (this.level?.minY ?? 0) - FALL_DEATH_MARGIN * 2

    for (let index = this.enemies.length - 1; index >= 0; index -= 1) {
      const enemy = this.enemies[index]

      if (enemy.dying) {
        enemy.deathTimer -= dt

        if (enemy.deathTimer <= 0) {
          this.removeEnemyHealthBar(enemy)
          this.removeEnemyGlow(enemy)
          enemy.entity.removeFromScene()
          this.enemies.splice(index, 1)
        } else if (enemy.deathTimer < ENEMY_CORPSE_FADE_DURATION) {
          enemy.entity.setOpacity(enemy.deathTimer / ENEMY_CORPSE_FADE_DURATION)
        }

        continue
      }

      this.updateEnemy(enemy, dt)

      if (enemy.y < fallLimit) {
        this.removeEnemyHealthBar(enemy)
        this.removeEnemyGlow(enemy)
        enemy.entity.removeFromScene()
        this.enemies.splice(index, 1)
      }
    }

    this.separateEnemies()
    void this.updateWaveSpawning(dt)
    this.checkArenaCleared()
  }

  /** Pushes overlapping monsters apart without letting them pass through walls. */
  private separateEnemies() {
    for (let aIndex = 0; aIndex < this.enemies.length; aIndex += 1) {
      const a = this.enemies[aIndex]

      if (a.dying) {
        continue
      }

      for (let bIndex = aIndex + 1; bIndex < this.enemies.length; bIndex += 1) {
        const b = this.enemies[bIndex]

        if (b.dying) {
          continue
        }

        const minDistance = a.halfWidth + b.halfWidth + ENEMY_SEPARATION_GAP
        const dx = b.x - a.x
        const dz = b.z - a.z
        const distance = Math.hypot(dx, dz)

        if (distance >= minDistance) {
          continue
        }

        const verticalGap = Math.abs(a.y + a.height / 2 - (b.y + b.height / 2))
        if (verticalGap > (a.height + b.height) / 2) {
          continue
        }

        const overlap = minDistance - distance
        const nx = distance > 0.001 ? dx / distance : 1
        const nz = distance > 0.001 ? dz / distance : 0
        const push = overlap / 2

        const movedA = this.shiftEnemy(a, -nx * push, -nz * push)
        const movedB = this.shiftEnemy(b, nx * push, nz * push)

        if (!movedA) {
          this.shiftEnemy(b, nx * overlap, nz * overlap)
        }

        if (!movedB) {
          this.shiftEnemy(a, -nx * overlap, -nz * overlap)
        }
      }
    }
  }

  private shiftEnemy(enemy: Enemy, dx: number, dz: number) {
    const nextX = enemy.x + dx
    const nextZ = enemy.z + dz

    if (!this.enemyBlockedAt(enemy, nextX, nextZ, true)) {
      enemy.x = nextX
      enemy.z = nextZ
      enemy.entity.setPosition(enemy.x, enemy.z, enemy.y)
      return true
    }

    return false
  }

  private updateEnemy(enemy: Enemy, dt: number) {
    enemy.attackTimer = Math.max(0, enemy.attackTimer - dt)
    enemy.animationLock = Math.max(0, enemy.animationLock - dt)
    enemy.poiseRegenTimer = Math.max(0, enemy.poiseRegenTimer - dt)
    enemy.jumpCooldown = Math.max(0, enemy.jumpCooldown - dt)
    enemy.blockTimer = Math.max(0, enemy.blockTimer - dt)
    enemy.propAttackTimer = Math.max(0, enemy.propAttackTimer - dt)

    if (enemy.behavior === 'ranged') {
      enemy.rangedModeTimer = Math.max(0, enemy.rangedModeTimer - dt)

      if (enemy.rangedModeTimer <= 0) {
        this.chooseRangedMode(enemy)
      }
    }

    if (enemy.poiseRegenTimer <= 0 && enemy.poise < enemy.maxPoise) {
      enemy.poise = Math.min(enemy.maxPoise, enemy.poise + enemy.maxPoise * 0.6 * dt)
    }

    // Gravity keeps the enemy on the arena floor as it moves.
    enemy.vy = Math.max(enemy.vy - GRAVITY * dt, -MAX_FALL_SPEED)
    enemy.y += enemy.vy * dt
    this.resolveEnemyVertical(enemy)

    if (this.testTerrain) {
      const ground = this.testTerrain.heightAt(enemy.x, enemy.z)

      if (enemy.y <= ground) {
        enemy.y = ground
        enemy.vy = 0
      }
    }

    let moving = false

    // Hit recoil pushes the monster away and briefly interrupts its attack.
    if (enemy.knockbackTimer > 0) {
      const step = enemy.knockbackSpeed * dt
      const nextX = enemy.x + enemy.knockbackX * step
      const nextZ = enemy.z + enemy.knockbackZ * step

      if (!this.enemyBlockedAt(enemy, nextX, nextZ, true)) {
        enemy.x = nextX
        enemy.z = nextZ
      }

      enemy.knockbackTimer = Math.max(0, enemy.knockbackTimer - dt)
      enemy.knockbackSpeed = Math.max(0, enemy.knockbackSpeed - 32 * dt)
    }

    const dx = this.px - enemy.x
    const dz = this.pz - enemy.z
    const distance = Math.hypot(dx, dz)
    const dirX = distance > 0.001 ? dx / distance : 0
    const dirZ = distance > 0.001 ? dz / distance : 0
    const weaponReach = enemy.weapon ? Math.max(0.5, enemy.weapon.reach * 0.4) : 0.55
    const meleeRange = PLAYER_HALF_WIDTH + enemy.halfWidth + weaponReach
    const moveSpeed = enemy.runs && distance > meleeRange ? enemy.speed * 1.35 : enemy.speed
    const preferredRange = enemy.preferredRange
    const verticalOverlap = this.py < enemy.y + enemy.height && this.py + PLAYER_HEIGHT > enemy.y
    const lineOfSight = this.hasLineOfSight(enemy.x, enemy.z, this.px, this.pz)

    if (!enemy.stationary && enemy.knockbackTimer <= 0) {
      const fireThreat = this.fire.nearestThreat(enemy.x, enemy.z, enemy.halfWidth)

      if (fireThreat) {
        const distanceToFire = Math.hypot(enemy.x - fireThreat.x, enemy.z - fireThreat.z)
        const insideFire = distanceToFire <= fireThreat.radius + enemy.halfWidth * 0.5

        if (insideFire) {
          // Find the shortest route to a cell outside every fire patch.
          moving = this.escapeFire(enemy, moveSpeed * 1.2, dt)
        } else {
          // Near the edge: back directly away before resuming the chase.
          const awayX = distanceToFire > 0.001 ? (enemy.x - fireThreat.x) / distanceToFire : 1
          const awayZ = distanceToFire > 0.001 ? (enemy.z - fireThreat.z) / distanceToFire : 0
          moving = this.moveEnemyToward(enemy, enemy.x + awayX * 3, enemy.z + awayZ * 3, moveSpeed * 1.1, dt, false)
        }

        // Worst case: keep making progress toward the player, even through fire.
        if (!moving) {
          moving = this.moveEnemyToward(enemy, this.px, this.pz, moveSpeed, dt, false)
        }
      } else if (enemy.behavior === 'ranged') {
        const tooFar = distance > preferredRange + 1.1
        const tooClose = distance < preferredRange - 1.6

        if (tooFar || !lineOfSight) {
          const target = this.navigationTarget(enemy)
          moving = this.moveEnemyToward(enemy, target.x, target.z, moveSpeed, dt)
        } else if (tooClose) {
          moving = this.moveEnemyToward(enemy, enemy.x - dirX * 2, enemy.z - dirZ * 2, moveSpeed * 0.85, dt)
        } else if (enemy.rangedMode === 'strafe') {
          const tangentX = -dirZ * enemy.circleDir
          const tangentZ = dirX * enemy.circleDir
          moving = this.moveEnemyToward(enemy, enemy.x + tangentX * 2.2, enemy.z + tangentZ * 2.2, moveSpeed * 0.7, dt)

          if (!moving) {
            enemy.circleDir = enemy.circleDir === 1 ? -1 : 1
          }
        } else if (enemy.rangedMode === 'reposition') {
          // Shift around the player at roughly the preferred firing distance.
          const radial = Math.atan2(enemy.z - this.pz, enemy.x - this.px)
          const targetAngle = radial + enemy.circleDir * 1.05
          const targetX = this.px + Math.sin(targetAngle) * preferredRange
          const targetZ = this.pz + Math.cos(targetAngle) * preferredRange
          moving = this.moveEnemyToward(enemy, targetX, targetZ, moveSpeed * 0.8, dt)

          if (!moving) {
            enemy.circleDir = enemy.circleDir === 1 ? -1 : 1
          }
        }
      } else if (enemy.behavior === 'circler') {
        if (distance > preferredRange) {
          const target = this.navigationTarget(enemy)
          moving = this.moveEnemyToward(enemy, target.x, target.z, moveSpeed, dt)
        } else if (distance > 0.01) {
          const tangentX = -dirZ * enemy.circleDir
          const tangentZ = dirX * enemy.circleDir
          moving = this.moveEnemyToward(enemy, enemy.x + tangentX * 2, enemy.z + tangentZ * 2, moveSpeed * 0.8, dt)

          if (!moving) {
            enemy.circleDir = enemy.circleDir === 1 ? -1 : 1
          }
        }
      } else if (distance > meleeRange) {
        const target = this.navigationTarget(enemy)
        moving = this.moveEnemyToward(enemy, target.x, target.z, moveSpeed, dt)
      }
    }

    if (distance > 0.001) {
      enemy.dirX = dirX
      enemy.dirZ = dirZ
      enemy.entity.faceAngle(Math.atan2(dirX, dirZ))
    }

    // Some models get an occasional leaping approach.
    if (
      !enemy.stationary &&
      enemy.canJump &&
      enemy.jumpCooldown <= 0 &&
      enemy.knockbackTimer <= 0 &&
      Math.abs(enemy.y - 1) < 0.15 &&
      distance > 2.2 &&
      distance < 7
    ) {
      enemy.vy = 6.5
      enemy.jumpCooldown = 4 + Math.random() * 3
      enemy.animationLock = 0.55
      enemy.entity.playJump()
      this.particles.spawn(enemy.x, 1, enemy.z, '#8fd3ff', 10, 1.1, 0.35)
    }

    // Enemy attacks land after a short wind-up, not on the same frame they
    // start. Taking a hit cancels the pending strike.
    if (enemy.attackPending) {
      enemy.attackWindup -= dt

      if (enemy.attackWindup <= 0) {
        enemy.attackPending = false

        if (enemy.knockbackTimer <= 0 && !enemy.dying) {
          if (enemy.behavior === 'ranged') {
            if (distance <= enemy.attackRange && this.hasLineOfSight(enemy.x, enemy.z, this.px, this.pz)) {
              this.spawnEnemyProjectile(enemy)
              const burst = enemy.weapon?.burst

              if (burst && burst.count > 1) {
                enemy.burstRemaining = burst.count - 1
                enemy.burstTimer = burst.interval
              }
            }
          } else if (distance <= meleeRange && verticalOverlap) {
            this.hurt(enemy.damage, enemy.x, enemy.z)
          }
        }
      }
    }

    // Burst weapons keep firing after the initial shot, using the same spacing
    // as the player's weapon. The longer gap to the next burst is the enemy
    // ranged cooldown.
    if (enemy.burstRemaining > 0 && enemy.knockbackTimer <= 0 && !enemy.dying) {
      const burst = enemy.weapon?.burst

      if (!burst) {
        enemy.burstRemaining = 0
      } else {
        enemy.burstTimer -= dt

        while (enemy.burstRemaining > 0 && enemy.burstTimer <= 0) {
          if (distance > enemy.attackRange || !this.hasLineOfSight(enemy.x, enemy.z, this.px, this.pz)) {
            enemy.burstRemaining = 0
            break
          }

          const spread = burst.spread ?? 0
          const angle = spread > 0 ? (Math.random() * 2 - 1) * spread * 0.5 : 0
          this.spawnEnemyProjectile(enemy, angle)
          enemy.burstRemaining -= 1
          enemy.burstTimer += burst.interval
        }
      }
    }

    const canAttack = !enemy.attackPending && enemy.knockbackTimer <= 0 && enemy.attackTimer <= 0

    if (canAttack) {
      if (enemy.behavior === 'ranged') {
        if (distance <= enemy.attackRange && lineOfSight) {
          this.beginEnemyAttack(enemy)
        }
      } else if (distance <= meleeRange && verticalOverlap) {
        this.beginEnemyAttack(enemy)
      }
    }

    // Once attack/hit animations finish, return to locomotion. Calling this
    // every frame is cheap because the mixer ignores the already-playing clip.
    if (enemy.animationLock <= 0) {
      if (moving) {
        if (enemy.runs && distance > 1.5) {
          enemy.entity.playRun()
        } else {
          enemy.entity.playWalk()
        }
      } else {
        enemy.entity.playIdle()
      }
    }

    this.clampEnemyToCylinder(enemy)
    enemy.entity.setPosition(enemy.x, enemy.z, enemy.y)
    this.positionEnemyHealthBar(enemy)
    this.positionEnemyGlow(enemy)

    if (enemy.glow) {
      const base = enemy.tier === 'boss' ? 0.55 : 0.42
      enemy.glow.material.opacity = base + Math.sin(this.elapsed * 3 + enemy.x) * 0.08
    }
  }

  private chooseRangedMode(enemy: Enemy) {
    const roll = Math.random()
    enemy.rangedMode = roll < 0.38 ? 'hold' : roll < 0.72 ? 'strafe' : 'reposition'
    enemy.rangedModeTimer = 1.2 + Math.random() * 2.2

    if (Math.random() < 0.5) {
      enemy.circleDir = enemy.circleDir === 1 ? -1 : 1
    }
  }

  private beginEnemyAttack(enemy: Enemy) {
    enemy.entity.playAttack()
    enemy.animationLock = enemy.behavior === 'ranged' ? 0.5 : 0.45
    enemy.attackTimer = enemyAttackCooldown(enemy.weapon, enemy.behavior)
    enemy.attackPending = true
    enemy.attackWindup = enemyAttackWindup(enemy.weapon, enemy.behavior)
    enemy.burstRemaining = 0
  }

  private spawnEnemyProjectile(enemy: Enemy, angleOffset = 0) {
    const projectile = enemy.projectile ?? {
      speed: 9,
      color: '#b28dff',
      radius: 0.24,
      damageMultiplier: 1,
    }
    const dx = this.px - enemy.x
    const dz = this.pz - enemy.z
    const distance = Math.hypot(dx, dz) || 1
    const x = enemy.x
    const y = enemy.y + enemy.height * 0.6
    const z = enemy.z
    const playerY = this.py + PLAYER_HEIGHT * 0.5
    const count = Math.max(1, Math.round(projectile.count ?? 1))
    const spread = projectile.spread ?? 0
    const baseAngle = Math.atan2(dx, dz) + angleOffset
    const verticalSpeed = clamp(
      ((playerY - y) / distance) * projectile.speed,
      -projectile.speed * 0.8,
      projectile.speed * 0.8,
    )
    const damage = Math.max(1, Math.round((enemy.damage * projectile.damageMultiplier) / count))
    const lifetime = projectile.lifetime ?? 3
    const gravity = projectile.gravity ?? 0
    const ballistic =
      gravity > 0
        ? solveBallisticVelocity({ x, y, z }, { x: this.px, y: playerY, z: this.pz }, projectile.speed, gravity)
        : undefined

    for (let index = 0; index < count; index += 1) {
      const offset = count === 1 ? 0 : (index / (count - 1) - 0.5) * spread
      const angle = baseAngle + offset + (Math.random() - 0.5) * spread * 0.08
      let vx: number
      let vy: number
      let vz: number

      if (ballistic) {
        const yaw = angle - baseAngle
        const cos = Math.cos(yaw)
        const sin = Math.sin(yaw)
        vx = ballistic.x * cos + ballistic.z * sin
        vz = -ballistic.x * sin + ballistic.z * cos
        vy = ballistic.y + (Math.random() - 0.5) * (projectile.verticalSpread ?? 0)
      } else {
        const dirX = Math.sin(angle)
        const dirZ = Math.cos(angle)
        vx = dirX * projectile.speed
        vy = verticalSpeed + (Math.random() - 0.5) * (projectile.verticalSpread ?? 0)
        vz = dirZ * projectile.speed
      }

      const mesh = this.projectileVisuals.create(projectile, projectile.radius)
      mesh.position.set(x, y, z)

      if (projectile.modelPath) {
        mesh.lookAt(mesh.position.clone().add(new THREE.Vector3(vx, vy, vz).normalize()))
      }

      this.third.scene.add(mesh)
      this.projectiles.push({
        mesh,
        vx,
        vy,
        vz,
        radius: projectile.radius,
        damage,
        staggerPower: 0,
        knockbackPower: 0,
        hostile: true,
        life: lifetime,
        trail: projectile.trail,
        trailColor: projectile.color,
        trailTimer: 0,
        ribbon: new WeaponTrail(this.third.scene, projectile.color),
        gravity: gravity > 0 ? gravity : undefined,
      })
    }

    this.particles.spawn(x, y, z, projectile.color, 7, 0.8, 0.28)
    const shotSound = enemy.weapon
      ? weaponShotSound(enemy.weapon)
      : projectile.trail === 'magic'
        ? 'staffCast'
        : undefined

    if (shotSound) {
      audio.play(shotSound, 0.65)
    }
  }

  private resolveEnemyVertical(enemy: Enemy) {
    const tile = this.tileSize
    const x0 = Math.floor((enemy.x - enemy.halfWidth + 0.05) / tile)
    const x1 = Math.floor((enemy.x + enemy.halfWidth - 0.05) / tile)
    const z0 = Math.floor((enemy.z - enemy.halfWidth + 0.05) / tile)
    const z1 = Math.floor((enemy.z + enemy.halfWidth - 0.05) / tile)
    const y0 = Math.floor((enemy.y - 0.02) / tile)
    const y1 = Math.floor((enemy.y + enemy.height) / tile)
    let limit = -Infinity

    for (let x = x0; x <= x1; x += 1) {
      for (let z = z0; z <= z1; z += 1) {
        for (let y = y0; y <= y1; y += 1) {
          if (this.solid.has(cellKey(x, y, z))) {
            limit = Math.max(limit, (y + 1) * tile)
          }
        }
      }
    }

    if (limit !== -Infinity) {
      enemy.y = limit
      enemy.vy = 0
    }
  }

  private enemyBlockedAt(enemy: Enemy, x: number, z: number, ignoreEnemies = false) {
    if (!this.hasGroundAt(x, z, enemy.halfWidth * 0.7)) {
      return true
    }

    const tile = this.tileSize
    const x0 = Math.floor((x - enemy.halfWidth + 0.05) / tile)
    const x1 = Math.floor((x + enemy.halfWidth - 0.05) / tile)
    const z0 = Math.floor((z - enemy.halfWidth + 0.05) / tile)
    const z1 = Math.floor((z + enemy.halfWidth - 0.05) / tile)
    const y0 = Math.floor((enemy.y + 0.1) / tile)
    const y1 = Math.floor((enemy.y + enemy.height - 0.1) / tile)

    for (let cx = x0; cx <= x1; cx += 1) {
      for (let cz = z0; cz <= z1; cz += 1) {
        for (let cy = y0; cy <= y1; cy += 1) {
          if (this.solid.has(cellKey(cx, cy, cz))) {
            return true
          }
        }
      }
    }

    if (ignoreEnemies) {
      return false
    }

    const centerY = enemy.y + enemy.height / 2

    // Bump into other enemies and turn around. This must use the same circular
    // footprint as separateEnemies(); a per-axis box test marks diagonal pairs
    // as touching even after separation has moved them to exactly arm's length,
    // which leaves both of them blocked in every direction.
    for (const other of this.enemies) {
      if (other === enemy || other.dying) {
        continue
      }

      const dx = x - other.x
      const dz = z - other.z
      const radius = enemy.halfWidth + other.halfWidth - ENEMY_COLLISION_SKIN

      if (
        dx * dx + dz * dz < radius * radius &&
        Math.abs(centerY - (other.y + other.height / 2)) < enemy.height / 2 + other.height / 2 - 0.02
      ) {
        return true
      }
    }

    return false
  }

  private checkPlayerContacts() {
    if (this.testTerrain) {
      if (this.skyArena && this.testTerrain.hasGroundAt && !this.testTerrain.hasGroundAt(this.px, this.pz)) {
        if (this.py < (this.respawnPoint?.y ?? 0) - SKY_VOID_FALL_DISTANCE) {
          this.recoverFromVoid()
        }

        return
      }

      // Outdoor terrain can have valleys below the tile map's minY, so the
      // indoor void threshold would kill the player while walking on low
      // ground. The player is clamped inside the arena; recover from any bad
      // teleport instead of treating low terrain as a fall.
      const ground = this.testTerrain.heightAt(this.px, this.pz)

      if (this.py < ground - FALL_DEATH_MARGIN) {
        this.py = ground
        this.vy = 0
        this.grounded = true
        this.player?.setPosition(this.px, this.pz, this.py)
      }

      return
    }

    const deathY = (this.level?.minY ?? 0) - FALL_DEATH_MARGIN

    if (this.py < deathY) {
      this.die()
    }
  }

  /** Sky-only recovery: return to the spawn pad and lose 20% of max health. */
  private recoverFromVoid() {
    const spawn = this.respawnPoint

    if (!spawn || this.state !== 'playing') {
      return
    }

    const damage = skyFallDamage(this.maxHealth)
    this.health = Math.max(0, this.health - damage)
    setRunHealth(this.health)
    this.damageFlash = DAMAGE_FLASH_TIME
    this.invulnerableTimer = PLAYER_INVULNERABILITY
    this.pickupNotice = {
      label: 'THE CLOUD GAVE WAY',
      lines: [`-${damage} health`],
      color: '#9fd4ff',
      remaining: 1.2,
    }
    this.px = spawn.x
    this.py = spawn.y
    this.pz = spawn.z
    this.vx = 0
    this.vy = 0
    this.vz = 0
    this.grounded = true
    this.airborne = false
    this.attackTimer = 0
    this.attackBufferTimer = 0
    this.attackBufferPending = false
    this.attackBurstRemaining = 0
    this.attackBurstTimer = 0
    this.comboStep = 0
    this.comboWindow = 0
    this.comboRecovery = undefined
    this.rollTimer = 0
    this.channelTimer = 0
    this.channelTarget = undefined
    this.gatherTimer = 0
    this.gatherPickup = undefined
    this.player?.setPosition(this.px, this.pz, this.py)
    this.player?.playHit()
    this.particles.spawn(spawn.x, spawn.y + 1, spawn.z, '#dff3ff', 16, 1.3, 0.5)
    audio.play('land')
    this.ui?.invalidate()

    if (this.health <= 0) {
      this.die()
    }
  }

  /** True when the terrain is solid under the point, optionally around a footprint. */
  private hasGroundAt(x: number, z: number, radius = 0) {
    const terrain = this.testTerrain

    if (!terrain?.hasGroundAt) {
      return true
    }

    if (!terrain.hasGroundAt(x, z)) {
      return false
    }

    if (radius <= 0) {
      return true
    }

    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2

      if (!terrain.hasGroundAt(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius)) {
        return false
      }
    }

    return true
  }

  private hurt(amount: number, sourceX: number, sourceZ: number) {
    if (this.state !== 'playing' || this.invulnerableTimer > 0) {
      return
    }

    this.cancelChannel()
    this.cancelGather()
    this.comboStep = 0
    this.comboWindow = 0
    this.comboRecovery = undefined
    const absorbed = Math.max(1, Math.round(amount * (1 - this.stats.damageAbsorption)))
    this.health = Math.max(0, this.health - absorbed)
    setRunHealth(this.health)
    this.invulnerableTimer = PLAYER_INVULNERABILITY
    this.damageFlash = DAMAGE_FLASH_TIME
    this.player?.playHit()
    audio.play('land')

    const dx = this.px - sourceX
    const dz = this.pz - sourceZ
    const length = Math.hypot(dx, dz) || 1
    this.vx = (dx / length) * PLAYER_KNOCKBACK
    this.vz = (dz / length) * PLAYER_KNOCKBACK
    this.vy = Math.max(this.vy, 3.5)
    this.grounded = false

    if (this.health <= 0) {
      this.die()
    }

    this.ui?.invalidate()
  }

  /**
   * Fire damage bypasses the hit-invulnerability window so standing in flames is
   * dangerous, while still respecting roll i-frames. It deliberately does not
   * grant invulnerability, or fire would shield the player from monsters.
   */
  private burnPlayer(amount: number) {
    if (this.state !== 'playing' || this.invulnerableTimer > 0) {
      return
    }

    this.cancelChannel()
    this.cancelGather()
    const absorbed = Math.max(1, Math.round(amount * (1 - this.stats.damageAbsorption)))
    this.health = Math.max(0, this.health - absorbed)
    setRunHealth(this.health)
    this.damageFlash = DAMAGE_FLASH_TIME
    this.particles.spawn(this.px, this.py + 0.9, this.pz, '#ff7a1a', 5, 1.3, 0.45, 1.4)

    if (this.health <= 0) {
      this.die()
    }

    this.ui?.invalidate()
  }

  private die() {
    if (this.state !== 'playing') {
      return
    }

    this.health = 0
    setRunHealth(0)
    this.state = 'dead'
    this.touch?.setEnabled(false)
    this.releasePointerLock()
    audio.play('death')
    this.vx = 0
    this.vz = 0
    this.vy = 0
    this.jumpQueued = false
    this.attackQueued = false
    this.strongAttackQueued = false
    this.focusTarget = undefined
    this.weaponTrail?.reset()
    this.player?.setHeldItemVisible(true)
    this.player?.playDeath()

    // Monsters with a Dance clip celebrate while the death overlay is shown.
    // Others settle into idle so they do not freeze mid-attack or mid-step.
    for (const enemy of this.enemies) {
      if (enemy.dying) {
        continue
      }

      if (!enemy.entity.playDance()) {
        enemy.entity.playIdle()
        enemy.attackPending = false
        enemy.attackTimer = 0
        enemy.animationLock = 0
        enemy.knockbackTimer = 0
        enemy.vy = 0
      }
    }

    this.ui?.invalidate()
    this.overlayGamepad.reset()
    this.ui?.focusFirst()
  }

  // ---------------------------------------------------------------------------
  // Interaction
  // ---------------------------------------------------------------------------

  private nearbyContainer() {
    let nearest: PropInstance | undefined
    let nearestDistance = 2.1

    for (const prop of this.props) {
      if (prop.definition.behavior !== 'container' && prop.definition.behavior !== 'rack') {
        continue
      }

      const center = this.propCenter(prop)
      const distance = Math.hypot(this.px - center.x, this.pz - center.z)

      if (distance < nearestDistance) {
        nearest = prop
        nearestDistance = distance
      }
    }

    return nearest
  }

  private interact() {
    if (this.channelTimer > 0) {
      this.cancelChannel()
      return
    }

    if (this.attackTimer > 0 || this.rollTimer > 0) {
      return
    }

    if (this.isNearExitDoor()) {
      void this.useExitDoor()
      return
    }

    if (this.nearbyWare) {
      void this.buyMerchantWare(this.nearbyWare)
      return
    }

    const weaponPickup = this.nearbyWeaponPickup()

    if (weaponPickup) {
      this.takeWeaponPickup(weaponPickup)
      return
    }

    const pickup = this.nearbyPickup()

    if (pickup) {
      this.beginGather(pickup)
      return
    }

    const coinPile = this.nearbyCoinPile()

    if (coinPile) {
      this.collectCoinPile(coinPile)
      return
    }

    const container = this.nearbyContainer()

    if (!container) {
      return
    }

    this.channelTarget = container
    this.channelTimer = CHANNEL_DURATION
    this.vx = 0
    this.vz = 0
    this.jumpQueued = false
    this.attackQueued = false
    this.strongAttackQueued = false
    this.rollQueued = false
    this.player?.playInteract()
    this.player?.setHeldItemVisible(false)
    this.ui?.invalidate()
  }

  private cancelGather() {
    if (this.gatherTimer <= 0) {
      return
    }

    this.gatherTimer = 0
    this.gatherPickup = undefined

    this.ui?.invalidate()
  }

  private cancelChannel() {
    if (this.channelTimer <= 0) {
      return
    }

    this.channelTimer = 0
    this.channelTarget = undefined
    this.player?.setHeldItemVisible(true)

    this.ui?.invalidate()
  }

  private finishChannel() {
    const prop = this.channelTarget
    this.channelTimer = 0
    this.channelTarget = undefined
    this.player?.setHeldItemVisible(true)

    if (!prop || !this.props.includes(prop)) {
      return
    }

    const index = this.props.indexOf(prop)
    this.removePropSolid(prop)
    prop.entity.removeFromScene()

    if (index >= 0) {
      this.props.splice(index, 1)
    }

    if (prop.definition.behavior === 'rack') {
      const weapon = prop.rackWeapon ?? createRackWeapon(getArenaIndex())
      prop.rackDisplay?.removeFromScene()
      void this.spawnWeaponPickup(prop.x + prop.definition.width / 2, prop.z + prop.definition.depth / 2, weapon)
      audio.play('powerup')
      this.ui?.invalidate()
      return
    }

    void this.spawnProp({ prop: 'chest-open', x: prop.x, z: prop.z, rotation: 0 })

    const depth = getArenaIndex()
    const ringChance = Math.min(0.3, 0.12 + depth * 0.02)
    const ammoChance = this.weaponUsesAmmo() ? 0.4 : 0
    const potionChance = 0.2
    const goldChance = 0.3
    const roll = Math.random()
    const kind: PickupKind =
      roll < ringChance
        ? 'ring'
        : roll < ringChance + ammoChance
          ? 'ammo'
          : roll < ringChance + ammoChance + potionChance
            ? 'potion'
            : roll < ringChance + ammoChance + potionChance + goldChance
              ? 'gold'
              : 'potion'
    this.spawnPickup(kind, prop.x + prop.definition.width / 2, prop.z + prop.definition.depth / 2)

    audio.play('powerup')
    this.ui?.invalidate()
  }

  private async equipWeapon() {
    if (!this.player) {
      return
    }

    this.ammoRegenTimer = 0
    this.comboStep = 0
    this.comboWindow = 0
    this.comboRecovery = undefined
    this.weaponTrail?.dispose()
    this.weaponTrail = undefined

    const weapon = this.weapon

    if (weapon.id === 'unarmed') {
      this.player.playIdle()
      return
    }

    const held = await ItemEntity.loadItem(this, weapon.modelPath)

    if (
      !this.player.attachToHand(held.container, weapon.handLength, {
        rotation: weapon.rotation,
        offset: weapon.offset,
        holdAngle: weapon.holdAngle,
        holdRoll: weapon.holdRoll,
      })
    ) {
      held.removeFromScene()
      return
    }

    if (weapon.level > 0) {
      this.applyWeaponAura(held.container, weapon)
    }

    const trail = new WeaponTrail(this.third.scene, weapon.color ?? '#ffd166')
    trail.setEnabled(this.quality.settings.weaponTrail)
    this.weaponTrail = trail
    this.deconstructor.add(() => {
      trail.dispose()

      if (this.weaponTrail === trail) {
        this.weaponTrail = undefined
      }
    })
  }

  /** Tints the held model's emissive channel to show the weapon's buff tier. */
  private applyWeaponAura(item: THREE.Object3D, weapon: RunWeapon) {
    this.applyTierAura(item, weapon.tierColor, weapon.level)
  }

  private applyTierAura(item: THREE.Object3D, tierColor: string, level: number, strength = 1) {
    const color = new THREE.Color(tierColor)
    // Keep the model's own material readable; rarity is only a faint glow.
    const intensity = (0.03 + level * 0.02) * strength

    item.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return
      }

      const source = child.material
      const materials = Array.isArray(source) ? source : [source]
      const tinted = materials.map((material) => {
        const clone = material.clone()

        if (clone instanceof THREE.MeshStandardMaterial || clone instanceof THREE.MeshPhongMaterial) {
          clone.emissive.copy(color)
          clone.emissiveIntensity = intensity
        }

        return clone
      })

      child.material = Array.isArray(source) ? tinted : tinted[0]
    })
  }

  /**
   * The hit lands a few frames into the swing instead of on the first frame.
   * Heavier/longer weapons wind up a little longer; strong attacks add the
   * extra ten-frame beat requested for their bigger payoff.
   */
  private meleeHitStart(weapon: WeaponDefinition, strong: boolean, duration: number) {
    const baseFrames = strong ? 10 : 5
    const reach = weapon.kind === 'ranged' ? 1.5 : weapon.reach
    const reachFrames = (reach - 1.6) * 2
    const power = (weapon.damageMultiplier + weapon.staggerPower + weapon.knockbackPower) / 3
    const powerFrames = (power - 1) * 2
    const frames = clamp(baseFrames + reachFrames + powerFrames, strong ? 7 : 3, strong ? 20 : 13)

    // Also keep the hit at least a fifth of the way through the clip, so slow
    // heavy swings do not connect before the weapon has moved.
    return Math.max(frames / 60, duration * (strong ? 0.3 : 0.22))
  }

  /** Start a swing/shot. Strong attacks are slower and hit harder. */
  private attack(strong = false) {
    if (!this.grounded || this.attackTimer > 0) {
      return
    }

    const weapon = this.weapon
    this.facingAngle = this.attackFacingAngle()
    const stamina = getRunStamina()
    const staminaCost = Math.max(1, Math.round(weapon.staminaCost * (strong ? STRONG_ATTACK_STAMINA : 1)))

    if (stamina < staminaCost) {
      return
    }

    const rangedNormal = !strong && weapon.kind === 'ranged'
    const unlimitedAmmo = rangedNormal && this.hasRunEffect('unlimited-ammo')
    const firing = rangedNormal && (unlimitedAmmo || getRunAmmo() > 0)
    const dryFire = rangedNormal && !firing
    this.attackIsMelee = weapon.kind === 'melee' || strong
    this.attackDryFire = dryFire
    const aimTarget = this.focusTarget ?? this.findAimAssistTarget(weapon)
    this.attackAimY = aimTarget ? aimTarget.y + aimTarget.height * 0.55 : undefined
    this.attackAimDistance = aimTarget ? Math.hypot(aimTarget.x - this.px, aimTarget.z - this.pz) : 0

    if (firing && !unlimitedAmmo) {
      setRunAmmo(getRunAmmo() - 1)
      this.ammoRegenTimer = 0
    }

    setRunStamina(stamina - staminaCost)
    this.staminaCooldown = STAMINA_REGEN_DELAY * this.stats.staminaDelay
    // Reflect the cost immediately instead of waiting for the first regen tick.
    this.ui?.invalidate()
    const duration = playerAttackDuration(weapon, this.stats.attackSpeed, strong)
    this.attackTimer = duration
    this.attackElapsed = 0

    if (this.attackIsMelee) {
      this.attackHitStart = this.meleeHitStart(weapon, strong, duration)
      this.attackHitEnd = this.attackHitStart + Math.max(4 / 60, duration * 0.16)
    } else {
      this.attackHitStart = rangedTriggerDelay(weapon)
      this.attackHitEnd = this.attackHitStart + Math.max(2 / 60, duration * 0.08)
    }
    this.attackDamage = Math.max(
      1,
      Math.round(
        (this.stats.damage * weapon.damageMultiplier + this.stats.elemental) * (strong ? STRONG_ATTACK_DAMAGE : 1),
      ),
    )
    this.attackStaggerPower = weapon.staggerPower * (strong ? STRONG_ATTACK_STAGGER : 1)
    this.attackKnockbackPower = weapon.knockbackPower * (strong ? STRONG_ATTACK_KNOCKBACK : 1)
    this.attackProjectileFired = false
    this.attackBurstRemaining = weapon.burst?.count ?? 0
    this.attackBurstTimer = this.attackHitStart
    this.attackHitTargets.clear()
    this.attackHitProps.clear()
    this.weaponTrail?.reset()
    this.vx = 0
    this.vz = 0
    const combo = this.attackIsMelee
    const comboIndex = this.comboStep

    if (combo) {
      this.comboStep += 1
      this.comboWindow = duration + COMBO_CHAIN_GRACE
    } else {
      this.comboStep = 0
      this.comboWindow = 0
      this.comboRecovery = undefined
    }

    if (this.attackIsMelee) {
      this.comboRecovery = this.player?.playMeleeAttack(strong, comboIndex, weapon.id === 'unarmed')
    } else {
      this.player?.playAttack(this.attackIsMelee ? 'slash' : weapon.animation, this.attackTimer)
    }

    if (this.attackIsMelee) {
      audio.play('swordSwing')
    }
  }

  /** Finds the nearest enemy inside the current facing cone for vertical aim assist. */
  private findAimAssistTarget(weapon: WeaponDefinition) {
    const dirX = Math.sin(this.facingAngle)
    const dirZ = Math.cos(this.facingAngle)
    const maxDistance = Math.max(10, weapon.reach * 1.2)
    const minForward = Math.cos(0.35)
    let best: Enemy | undefined
    let bestDistance = Infinity

    for (const enemy of this.enemies) {
      if (enemy.dying) {
        continue
      }

      const dx = enemy.x - this.px
      const dz = enemy.z - this.pz
      const distance = Math.hypot(dx, dz)

      if (distance < 0.1 || distance > maxDistance) {
        continue
      }

      const forward = (dx * dirX + dz * dirZ) / distance

      if (forward < minForward || distance >= bestDistance) {
        continue
      }

      best = enemy
      bestDistance = distance
    }

    return best
  }

  /** In focus mode, attacks always head toward the focused enemy. */
  private attackFacingAngle() {
    const target = this.focusTarget

    if (!target) {
      return this.lastMoveAngle
    }

    const dx = target.x - this.px
    const dz = target.z - this.pz

    return Math.hypot(dx, dz) > 0.001 ? Math.atan2(dx, dz) : this.lastMoveAngle
  }

  /** Applies damage only inside the weapon's active frames, once per target. */
  private processAttackHitWindow() {
    if (this.attackElapsed < this.attackHitStart || this.attackDryFire) {
      return
    }

    if (!this.attackIsMelee) {
      if (this.weapon.burst) {
        return
      }

      if (!this.attackProjectileFired) {
        this.attackProjectileFired = true
        this.rangedAttack(this.weapon, this.attackDamage)
      }

      return
    }

    if (this.attackElapsed <= this.attackHitEnd) {
      this.meleeAttack(this.weapon, this.attackDamage)
    }
  }

  /** Refills the passive ammo reserve while below the weapon's minimum. */
  private updateAmmoRegen(dt: number) {
    const weapon = this.weapon
    const regen = weapon.ammoRegen

    if (weapon.kind !== 'ranged' || !regen) {
      return
    }

    const target = Math.min(regen.min, weapon.maxAmmo ?? regen.min)

    if (getRunAmmo() >= target) {
      this.ammoRegenTimer = 0
      return
    }

    this.ammoRegenTimer += dt
    const interval = Math.max(0.05, regen.secondsPerRound)
    let recovered = false

    while (this.ammoRegenTimer >= interval && getRunAmmo() < target) {
      this.ammoRegenTimer -= interval
      setRunAmmo(getRunAmmo() + 1)
      recovered = true
    }

    this.ammoRegenUiTimer -= dt

    if (this.ammoRegenUiTimer <= 0) {
      this.ammoRegenUiTimer = 0.1
      this.ui?.invalidate()
    }

    if (recovered && getRunAmmo() >= target) {
      this.ammoRegenUiTimer = 0
      this.ui?.invalidate()
    }
  }

  /** Fires the remaining bullets of a burst even if the pose has finished. */
  private updateBurst(dt: number) {
    const burst = this.weapon.burst

    if (!burst || this.attackBurstRemaining <= 0 || this.attackDryFire || this.attackIsMelee) {
      return
    }

    this.attackBurstTimer -= dt

    while (this.attackBurstRemaining > 0 && this.attackBurstTimer <= 0) {
      const spread = burst.spread ?? 0
      const angle = spread > 0 ? (Math.random() * 2 - 1) * spread * 0.5 : 0
      this.rangedAttack(this.weapon, this.attackDamage, angle)
      this.attackBurstRemaining -= 1
      this.attackBurstTimer += burst.interval
    }
  }

  private meleeAttack(weapon: WeaponDefinition, damage: number) {
    const dirX = Math.sin(this.facingAngle)
    const dirZ = Math.cos(this.facingAngle)
    const y0 = this.py
    const y1 = this.py + PLAYER_HEIGHT
    const reach = (weapon.kind === 'ranged' ? 1.5 : weapon.reach) * (1 + this.stats.area)
    const halfAngle = Math.min(
      Math.PI * 0.95,
      (weapon.kind === 'ranged' ? 1.15 : (weapon.arcAngle ?? 1)) *
        MELEE_ARC_WIDTH_MULTIPLIER *
        (1 + this.stats.area * 0.6),
    )
    const inSwing = (dx: number, dz: number, extent: number) => {
      const distance = Math.hypot(dx, dz)

      if (distance > reach + extent) {
        return false
      }

      const forward = dx * dirX + dz * dirZ

      if (forward < -extent) {
        return false
      }

      const lateral = Math.abs(dx * dirZ - dz * dirX)
      const angle = Math.atan2(lateral, Math.max(0.001, forward))
      const angularTolerance = extent / Math.max(0.45, distance)
      return angle <= halfAngle + angularTolerance
    }

    for (const enemy of [...this.enemies]) {
      if (enemy.dying || this.attackHitTargets.has(enemy)) {
        continue
      }

      if (!inSwing(enemy.x - this.px, enemy.z - this.pz, enemy.halfWidth)) {
        continue
      }

      if (y1 <= enemy.y || y0 >= enemy.y + enemy.height) {
        continue
      }

      this.damageEnemy(enemy, damage, this.attackStaggerPower, this.attackKnockbackPower)
      this.attackHitTargets.add(enemy)
    }

    for (const prop of this.props) {
      if (this.attackHitProps.has(prop)) {
        continue
      }

      const center = this.propCenter(prop)
      const hitboxScale = prop.definition.hitboxScale ?? 1
      const extent = (Math.max(prop.definition.width, prop.definition.depth) / 2) * hitboxScale
      const ground = this.propGroundY(prop)

      if (!inSwing(center.x - this.px, center.z - this.pz, extent)) {
        continue
      }

      if (y1 <= ground || y0 >= ground + prop.definition.height * hitboxScale) {
        continue
      }

      this.damageProp(prop, damage)
      this.attackHitProps.add(prop)
    }
  }

  private rangedAttack(weapon: WeaponDefinition, damage: number, angleOffset = 0) {
    const projectile = weapon.projectile

    if (!projectile) {
      return
    }

    const shotSound = weaponShotSound(weapon)

    if (shotSound) {
      audio.play(shotSound)
    }

    const count = Math.max(1, Math.floor(projectile.projectiles ?? 1))
    const perProjectileDamage = damage / count
    const baseAngle = this.facingAngle + angleOffset
    const spread = projectile.spread ?? 0
    const radius = projectile.radius * PLAYER_PROJECTILE_RADIUS_SCALE
    const originX = this.px + Math.sin(baseAngle) * 0.7
    const originY = this.py + PLAYER_HEIGHT * 0.7
    const originZ = this.pz + Math.cos(baseAngle) * 0.7
    let baseVy = 0

    if (this.attackAimY !== undefined) {
      const horizontal = Math.max(0.001, this.attackAimDistance)
      baseVy = clamp(
        ((this.attackAimY - originY) / horizontal) * projectile.speed,
        -projectile.speed * 0.8,
        projectile.speed * 0.8,
      )
    }

    for (let index = 0; index < count; index += 1) {
      const offset = count === 1 ? 0 : (index / (count - 1) - 0.5) * spread
      const angle = baseAngle + offset + (Math.random() - 0.5) * spread * 0.08
      const dirX = Math.sin(angle)
      const dirZ = Math.cos(angle)
      const vx = dirX * projectile.speed
      const vy = baseVy + (Math.random() - 0.5) * (projectile.verticalSpread ?? 0)
      const vz = dirZ * projectile.speed
      const mesh = this.projectileVisuals.create(projectile, radius)
      mesh.position.set(originX, originY, originZ)

      if (projectile.modelPath) {
        mesh.lookAt(mesh.position.clone().add(new THREE.Vector3(vx, vy, vz).normalize()))
      }

      this.third.scene.add(mesh)
      this.projectiles.push({
        mesh,
        vx,
        vy,
        vz,
        radius,
        damage: perProjectileDamage,
        staggerPower: this.attackStaggerPower,
        knockbackPower: this.attackKnockbackPower,
        hostile: false,
        life: projectile.lifetime,
        trail: projectile.trail,
        trailColor: projectile.color,
        trailTimer: 0,
        ribbon: new WeaponTrail(this.third.scene, projectile.color),
      })
    }

    this.particles.spawn(originX, originY, originZ, projectile.color, 5, 0.6, 0.22)
  }

  private updateProjectiles(dt: number) {
    for (let index = this.projectiles.length - 1; index >= 0; index -= 1) {
      const projectile = this.projectiles[index]
      const speed = Math.hypot(projectile.vx, projectile.vy, projectile.vz)
      const steps = Math.max(1, Math.ceil((speed * dt) / 0.2))
      let hit = false

      for (let step = 0; step < steps && !hit; step += 1) {
        projectile.vy -= (projectile.gravity ?? 0) * (dt / steps)
        projectile.mesh.position.x += (projectile.vx * dt) / steps
        projectile.mesh.position.y += (projectile.vy * dt) / steps
        projectile.mesh.position.z += (projectile.vz * dt) / steps
        const point = projectile.mesh.position

        if (projectile.trail) {
          projectile.trailTimer -= dt / steps

          if (projectile.trailTimer <= 0) {
            projectile.trailTimer = projectile.trail === 'spit' ? 0.1 : 0.06
            this.particles.spawn(
              point.x,
              point.y,
              point.z,
              projectile.trailColor,
              projectile.trail === 'spit' ? 2 : 3,
              projectile.trail === 'spit' ? 0.2 : 0.4,
              projectile.trail === 'spit' ? 0.7 : 0.32,
            )
          }
        }

        // Actors take priority over scenery, especially on uneven terrain.
        if (projectile.hostile) {
          const hitPlayer =
            Math.hypot(point.x - this.px, point.z - this.pz) <= PLAYER_HALF_WIDTH + projectile.radius &&
            point.y >= this.py &&
            point.y <= this.py + PLAYER_HEIGHT

          if (hitPlayer && this.rollTimer <= 0) {
            this.hurt(projectile.damage, point.x - projectile.vx * 0.1, point.z - projectile.vz * 0.1)
            this.particles.spawn(point.x, point.y, point.z, '#ff6b6b', 16, 1.5, 0.5)
            hit = true
            break
          }
        } else {
          const enemy = this.projectileEnemyAt(point, projectile.radius)

          if (enemy) {
            this.damageEnemy(enemy, projectile.damage, projectile.staggerPower, projectile.knockbackPower)
            this.particles.spawn(point.x, point.y, point.z, '#ffe066', 18, 1.6, 0.55)
            hit = true
            break
          }
        }

        const propRadius = Math.max(0.04, projectile.radius * 0.2)
        const prop = this.projectilePropAt(point, propRadius)

        if (prop) {
          this.damageProp(prop, projectile.damage)
          this.particles.spawn(point.x, point.y, point.z, '#ffd166', 8, 1, 0.35)
          hit = true
          break
        }

        if (this.projectileHitsWall(point)) {
          this.particles.spawn(point.x, point.y, point.z, '#ffd166', 5, 0.7, 0.25)
          hit = true
          break
        }
      }

      if (!hit && projectile.ribbon) {
        const width = Math.max(0.025, projectile.radius * 0.65)
        const inner = projectile.mesh.position.clone()

        if (speed > 0.001) {
          inner.x -= (projectile.vx / speed) * width
          inner.y -= (projectile.vy / speed) * width
          inner.z -= (projectile.vz / speed) * width
        }

        projectile.ribbon.update(dt, projectile.mesh.position, inner)
      }

      projectile.life -= dt

      if (hit || projectile.life <= 0) {
        this.projectileVisuals.dispose(projectile.mesh)
        projectile.ribbon?.dispose()
        this.projectiles.splice(index, 1)
      }
    }
  }

  private projectileHitsWall(point: THREE.Vector3) {
    const level = this.level

    if (!level) {
      return false
    }

    if (this.testTerrain) {
      const ground = this.testTerrain.heightAt(point.x, point.z)
      return (
        point.y <= ground + 0.03 || Math.abs(point.x) > TEST_TERRAIN_LIMIT || Math.abs(point.z) > TEST_TERRAIN_LIMIT
      )
    }

    if (
      point.x < level.minX ||
      point.x > level.maxX ||
      point.z < level.minZ ||
      point.z > level.maxZ ||
      point.y < level.minY ||
      point.y > level.maxY
    ) {
      return true
    }

    return this.solid.has(
      cellKey(
        Math.floor(point.x / this.tileSize),
        Math.floor(point.y / this.tileSize),
        Math.floor(point.z / this.tileSize),
      ),
    )
  }

  private projectileEnemyAt(point: THREE.Vector3, radius: number) {
    for (const enemy of this.enemies) {
      if (enemy.dying) {
        continue
      }

      if (point.y < enemy.y - radius || point.y > enemy.y + enemy.height + radius) {
        continue
      }

      if (Math.hypot(point.x - enemy.x, point.z - enemy.z) <= enemy.halfWidth + radius) {
        return enemy
      }
    }

    return undefined
  }

  private clearProjectiles() {
    for (const projectile of this.projectiles) {
      this.projectileVisuals.dispose(projectile.mesh)
      projectile.ribbon.dispose()
    }

    this.projectiles.length = 0
  }

  private damageEnemy(enemy: Enemy, damage: number, staggerPower = 1, knockbackPower = 1, ignoreBlock = false) {
    const centerY = enemy.y + enemy.height / 2

    if (
      !ignoreBlock &&
      !enemy.dying &&
      enemy.blockTimer <= 0 &&
      enemy.blockChance > 0 &&
      Math.random() < enemy.blockChance
    ) {
      enemy.blockTimer = 1.2
      enemy.animationLock = 0.55
      enemy.attackPending = false
      enemy.burstRemaining = 0
      enemy.entity.playDuck()
      const dx = enemy.x - this.px
      const dz = enemy.z - this.pz
      const length = Math.hypot(dx, dz) || 1
      enemy.knockbackX = dx / length
      enemy.knockbackZ = dz / length
      enemy.knockbackSpeed = Math.max(3, 6 * knockbackPower)
      enemy.knockbackTimer = 0.3
      this.particles.spawn(enemy.x, centerY, enemy.z, '#8fd3ff', 20, 1.6, 0.5)
      return
    }

    enemy.hp -= damage
    enemy.burstRemaining = 0
    this.updateEnemyHealthBar(enemy)
    const died = enemy.hp <= 0 && !enemy.dying
    const reacts = staggerPower > 0 || knockbackPower > 0

    if (!died && reacts) {
      this.particles.spawn(enemy.x, centerY, enemy.z, '#ff5a5a', 10, 1.2, 0.32)
    }

    if (died) {
      enemy.hp = 0
      enemy.dying = true
      enemy.deathTimer = ENEMY_CORPSE_DURATION
      enemy.entity.playDeath()
      this.removeEnemyHealthBar(enemy)
      this.removeEnemyGlow(enemy)
      this.particles.spawn(enemy.x, centerY, enemy.z, '#ff5a5a', 48, 2.5, 0.9)
      this.particles.spawn(enemy.x, centerY, enemy.z, '#ffb86b', 18, 1.5, 0.65)
      audio.play('enemyDefeat')

      const depth = getArenaIndex()
      const multiplier = enemy.tier === 'boss' ? 4 : enemy.tier === 'elite' ? 2 : 1
      const rangedGold = this.weaponUsesAmmo() ? 1.35 : 1
      const gold = Math.round((3 + Math.random() * (5 + depth * 3)) * multiplier * rangedGold)
      const angle = Math.random() * Math.PI * 2
      const impulseX = Math.cos(angle) * 2.8
      const impulseZ = Math.sin(angle) * 2.8
      this.spawnPickup('gold', enemy.x, enemy.z, gold, { x: impulseX, z: impulseZ, lift: 5.2 })

      const secondaryChance = this.weaponUsesAmmo() ? 0.4 : 0.1

      if (Math.random() < secondaryChance) {
        const roll = Math.random()
        const secondary = this.weaponUsesAmmo()
          ? roll < 0.6
            ? 'ammo'
            : roll < 0.85
              ? 'potion'
              : 'buff'
          : roll < 0.6
            ? 'potion'
            : 'buff'

        if (secondary === 'buff') {
          this.spawnBuffPickup(enemy.x, enemy.z, {
            x: -impulseX * 0.9,
            z: -impulseZ * 0.9,
            lift: 5.6,
          })
        } else {
          this.spawnPickup(secondary, enemy.x, enemy.z, 0, {
            x: -impulseX * 0.9,
            z: -impulseZ * 0.9,
            lift: 5.6,
          })
        }
      }

      return
    }

    if (!enemy.dying && reacts) {
      const poiseDamage = Math.max(
        1,
        Math.round(staggerPower * 20 * (1 + this.stats.stagger) * (1 - enemy.staggerResistance)),
      )
      enemy.poise -= poiseDamage
      enemy.poiseRegenTimer = 1.2
      const poiseBroken = enemy.poise <= 0
      const dx = enemy.x - this.px
      const dz = enemy.z - this.pz
      const length = Math.hypot(dx, dz) || 1
      let stagger: number

      if (poiseBroken) {
        enemy.poise = enemy.maxPoise
        enemy.poiseRegenTimer = 1.6
        // A drained poise pool is the window for the long, punishing stagger.
        stagger = Math.max(0.5, 1.15 * (1 + this.stats.stagger) * (1 - enemy.staggerResistance))
      } else {
        // Every hit reacts, but lightly; the long stagger is reserved for a
        // poise break.
        stagger = Math.max(
          0.16,
          (0.18 + 0.08 * staggerPower) * (1 + this.stats.stagger * 0.5) * (1 - enemy.staggerResistance * 0.7),
        )
      }

      const knockback = poiseBroken
        ? Math.max(0, 9 * knockbackPower * (1 + this.stats.knockback) * (1 - enemy.knockbackResistance))
        : Math.max(0, 2.2 * knockbackPower * (1 + this.stats.knockback * 0.5) * (1 - enemy.knockbackResistance))

      enemy.knockbackX = dx / length
      enemy.knockbackZ = dz / length
      enemy.knockbackSpeed = knockback
      enemy.knockbackTimer = knockback > 0.1 ? (poiseBroken ? 0.35 : 0.14) : 0
      // Hit reactions interrupt the wind-up on every hit; a poise break holds
      // the enemy out of the fight for noticeably longer.
      enemy.attackTimer = Math.max(enemy.attackTimer, poiseBroken ? Math.max(0.45, stagger * 1.4) : stagger)
      enemy.attackPending = false
      enemy.animationLock = Math.max(enemy.animationLock, stagger)
      enemy.entity.playHit()
      this.particles.spawn(
        enemy.x,
        centerY,
        enemy.z,
        poiseBroken ? '#ffe066' : '#ffd8a8',
        poiseBroken ? 28 : 10,
        poiseBroken ? 1.9 : 1.1,
        poiseBroken ? 0.65 : 0.3,
      )
    }
  }

  private createEnemyHealthBar(enemy: Enemy): EnemyHealthBar {
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 20
    const ctx = canvas.getContext('2d')

    if (!ctx) {
      throw new Error('Unable to create an enemy health-bar canvas')
    }

    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearFilter
    texture.generateMipmaps = false
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
    const sprite = new THREE.Sprite(material)
    sprite.scale.set(Math.max(0.7, enemy.halfWidth * 3.2), 0.12, 1)
    sprite.renderOrder = 50
    this.third.scene.add(sprite)
    return { sprite, texture, ctx }
  }

  private updateEnemyHealthBar(enemy: Enemy) {
    const bar = enemy.healthBar

    if (!bar) {
      return
    }

    const ratio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp))
    bar.ctx.clearRect(0, 0, 128, 20)
    bar.ctx.fillStyle = 'rgba(5, 8, 12, 0.82)'
    bar.ctx.fillRect(0, 0, 128, 20)
    bar.ctx.fillStyle = ratio > 0.5 ? '#5ee07a' : ratio > 0.25 ? '#ffd166' : '#ff6b6b'
    bar.ctx.fillRect(2, 2, 124 * ratio, 16)
    bar.ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
    bar.ctx.lineWidth = 2
    bar.ctx.strokeRect(1, 1, 126, 18)
    bar.texture.needsUpdate = true
    this.positionEnemyHealthBar(enemy)
  }

  private positionEnemyHealthBar(enemy: Enemy) {
    enemy.healthBar?.sprite.position.set(enemy.x, enemy.y + enemy.height + 0.3, enemy.z)
  }

  private tintEnemy(enemy: EnemyBase, tier: Enemy['tier']) {
    if (tier === 'normal') {
      return
    }

    const tint = new THREE.Color(tier === 'boss' ? '#ff5a5a' : '#ffc766')
    const rimStrength = tier === 'boss' ? 1.1 : 0.75

    enemy.container.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return
      }

      const cloneMaterial = (source: THREE.Material) => {
        const material = source.clone()

        if (material instanceof THREE.MeshStandardMaterial) {
          material.emissive.copy(tint)
          material.emissiveIntensity = tier === 'boss' ? 0.4 : 0.25
          material.color.lerp(tint, tier === 'boss' ? 0.24 : 0.14)
          const rimColor = new THREE.Color(tint)
          material.onBeforeCompile = (shader) => {
            shader.uniforms.uRimColor = { value: rimColor }
            shader.uniforms.uRimStrength = { value: rimStrength }
            shader.fragmentShader = `uniform vec3 uRimColor;\nuniform float uRimStrength;\n${shader.fragmentShader}`
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <normal_fragment_begin>',
              `#include <normal_fragment_begin>
               float rim = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
               totalEmissiveRadiance += uRimColor * pow(rim, 2.2) * uRimStrength;`,
            )
          }
          material.customProgramCacheKey = () => `mcguffins-quest-rim-${tier}`
          material.needsUpdate = true
        }

        return material
      }

      child.material = Array.isArray(child.material) ? child.material.map(cloneMaterial) : cloneMaterial(child.material)
    })
  }

  private createEnemyGlow(enemy: Enemy): EnemyGlow | undefined {
    if (enemy.tier === 'normal') {
      return undefined
    }

    const material = new THREE.SpriteMaterial({
      map: getParticleTexture(),
      color: enemy.tier === 'boss' ? '#ff5a5a' : '#ffcf66',
      transparent: true,
      opacity: enemy.tier === 'boss' ? 0.55 : 0.42,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    const sprite = new THREE.Sprite(material)
    const scale = Math.max(enemy.halfWidth * 6, enemy.height * 1.6)
    sprite.scale.set(scale, scale, 1)
    sprite.renderOrder = 8
    sprite.visible = this.quality.settings.glows
    this.third.scene.add(sprite)
    return { sprite, material }
  }

  private positionEnemyGlow(enemy: Enemy) {
    enemy.glow?.sprite.position.set(enemy.x, enemy.y + enemy.height * 0.5, enemy.z)
  }

  private removeEnemyGlow(enemy: Enemy) {
    if (!enemy.glow) {
      return
    }

    this.third.scene.remove(enemy.glow.sprite)
    enemy.glow.material.dispose()
    enemy.glow = undefined
  }

  private removeEnemyHealthBar(enemy: Enemy) {
    const bar = enemy.healthBar

    if (!bar) {
      return
    }

    this.third.scene.remove(bar.sprite)
    bar.texture.dispose()
    ;(bar.sprite.material as THREE.SpriteMaterial).dispose()
    enemy.healthBar = undefined
  }

  /** Runs after the animation mixers so the ribbon uses this frame's pose. */
  preRender() {
    if (this.state !== 'paused') {
      for (const enemy of this.enemies) {
        enemy.entity.updateHeldItem()
      }

      this.player?.updateHeldItem()
      this.updateWeaponTrail(this.trailDelta)
    }
  }

  private updateWeaponTrail(dt: number) {
    const trail = this.weaponTrail

    if (!trail) {
      return
    }

    const swinging = this.state === 'playing' && this.attackTimer > 0 && this.attackIsMelee

    if (swinging && this.player?.getWeaponTrailPoints(this.trailTip, this.trailInner)) {
      trail.update(dt, this.trailTip, this.trailInner)
    } else {
      trail.update(dt)
    }
  }

  private checkArenaCleared() {
    if (
      this.arena?.kind === 'merchant' ||
      this.state !== 'playing' ||
      this.arenaCleared ||
      this.enemies.some((enemy) => !enemy.dying) ||
      this.waveDirector.hasPendingWaves
    ) {
      return
    }

    this.arenaCleared = true
    this.focusTarget = undefined
    this.revealExitDoor(true)
    audio.play('victory')
    this.ui?.invalidate()
  }

  // ---------------------------------------------------------------------------
  // World building
  // ---------------------------------------------------------------------------

  private async buildExitDoor(arena: ArenaConfig) {
    const exit = arena.exit ?? { x: Math.floor(arena.width / 2), z: 2 }
    const x = exit.x + 0.5
    const z = exit.z + 0.5
    const entity = await ItemEntity.loadItem(this, './assets/mixed/Arch Door.glb')
    const ground = groundHeightAt(this.testTerrain, x, z)
    entity.groundOnOrigin(3.2)
    entity.setPosition(x, z, ground)
    const angle = Math.atan2(arena.width / 2 - x, arena.depth / 2 - z)
    entity.faceAngle(angle)
    entity.addToScene()
    entity.container.visible = true

    const locked = arena.kind !== 'merchant' && isExitLocked(getRunSeed(), getArenaIndex())
    let lockEntity: ItemEntity | undefined

    if (locked) {
      lockEntity = await ItemEntity.loadItem(this, './assets/mixed/Padlock.glb')
      lockEntity.groundOnOrigin(1.05)
      lockEntity.faceAngle(angle)
      lockEntity.setPosition(x + Math.sin(angle) * 0.12, z + Math.cos(angle) * 0.48, ground + 1.25)
      lockEntity.addToScene()
    }

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getParticleTexture(),
        color: '#ffd166',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    )
    glow.scale.set(3.2, 3.2, 1)
    glow.position.set(x, ground + 0.7, z)
    glow.visible = this.quality.settings.glows
    glow.material.color.set(locked ? '#ff6b6b' : '#ffd166')
    glow.material.opacity = locked ? 0.28 : 0.4
    this.third.scene.add(glow)
    this.exitDoor = { entity, glow, x, z, active: !locked, locked, lockEntity }
  }

  private revealExitDoor(withBurst: boolean) {
    const door = this.exitDoor

    if (!door) {
      return
    }

    if (!door.locked) {
      return
    }

    door.lockEntity?.removeFromScene()
    door.lockEntity = undefined
    door.locked = false
    door.entity.container.visible = true
    door.glow.visible = this.quality.settings.glows
    door.glow.material.color.set('#ffd166')
    door.glow.material.opacity = 0.4
    door.active = true

    if (withBurst) {
      this.particles.spawn(door.x, 1.5, door.z, '#ffd166', 40, 2.4, 0.9)
      this.particles.spawn(door.x, 1.1, door.z, '#c58cff', 18, 1.7, 0.7)
      audio.play('powerup')
    }

    this.ui?.invalidate()
  }

  private clearExitDoor() {
    const door = this.exitDoor

    if (!door) {
      return
    }

    door.entity.removeFromScene()
    door.lockEntity?.removeFromScene()
    door.glow.removeFromParent()
    door.glow.material.dispose()
    this.exitDoor = undefined
    this.nearExitDoor = false
  }

  private isNearExitDoor() {
    const door = this.exitDoor
    return Boolean(door && Math.hypot(this.px - door.x, this.pz - door.z) <= DOOR_INTERACT_RANGE)
  }

  private async useExitDoor() {
    if (this.state !== 'playing' || !this.exitDoor) {
      return
    }

    if (this.exitDoor.locked) {
      audio.play('uiBack')
      return
    }

    const recapturePointer = document.pointerLockElement === this.third.renderer.domElement
    this.exitDoor.active = false
    audio.play('uiConfirm')
    void this.nextArena(recapturePointer)
  }

  private waitForPaint() {
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    })
  }

  /** Warm the next arena's tiles, props, monsters and merchant stock while the loading screen is up. */
  async preloadArena() {
    const arena = getCurrentArena()
    const level = parseLevel(buildArena(arena))
    await this.prepareModels(level)

    const enemyTypes = new Set(arena.enemies.map((enemy) => enemy.monster))
    const propIds = new Set<string>()

    for (const prop of arena.props ?? []) {
      propIds.add(prop.prop)
    }

    for (const rule of arena.propRules ?? []) {
      for (const id of rule.ids) {
        propIds.add(id)
      }
    }

    await Promise.all([
      ...[...enemyTypes].flatMap((id) => {
        const monster = getMonster(id)
        return (monster.modelPaths?.length ? monster.modelPaths : [monster.modelPath]).map((path) =>
          EnemyBase.loadTemplate(path),
        )
      }),
      ...[...propIds].map((id) => ItemEntity.loadTemplate(getProp(id).modelPath)),
      ...RING_MODELS.flat().map((path) => ItemEntity.loadTemplate(path)),
    ])

    if (arena.kind === 'merchant') {
      await PlayerBase.loadTemplate(getPlayerCharacter('male', 'worker').modelPath)
      const offers = getMerchantOffers()
      await Promise.all(
        offers.map((offer) =>
          ItemEntity.loadTemplate(offer.kind === 'weapon' ? offer.weapon.modelPath : offer.armor.modelPath),
        ),
      )
    }
  }

  private updateInteractionTargets() {
    const pickup = this.nearbyPickup()

    if (pickup !== this.contextPickup) {
      this.contextPickup = pickup
      this.ui?.invalidate()
    }

    const reward = this.nearbyReward()

    if (reward !== this.contextReward) {
      this.contextReward = reward
      this.ui?.invalidate()
    }

    const coinPile = this.nearbyCoinPile()

    if (coinPile !== this.contextCoinPile) {
      this.contextCoinPile = coinPile
      this.ui?.invalidate()
    }

    const nearDoor = this.isNearExitDoor()

    if (nearDoor !== this.nearExitDoor) {
      this.nearExitDoor = nearDoor
      this.ui?.invalidate()
    }

    if (this.exitDoor?.active) {
      this.exitDoor.glow.material.opacity = 0.32 + Math.sin(this.elapsed * 3) * 0.09
    }
  }

  private async spawnMerchantNpc() {
    const npc = await PlayerBase.loadCharacter(this, getPlayerCharacter('male', 'worker'))
    npc.groundOnOrigin(1.8)
    npc.setPosition(11.5, 7.8, 1)
    npc.faceAngle(0)
    npc.playIdle()
    npc.addToScene()
    this.merchantNpc = npc
  }

  private async spawnMerchantWares() {
    const offers = getMerchantOffers()
    const xs = [7.5, 10.5, 13.5, 16.5]

    for (let index = 0; index < offers.length; index += 1) {
      const offer = offers[index]

      if (!offer || offer.sold) {
        continue
      }

      const path = offer.kind === 'weapon' ? offer.weapon.modelPath : offer.armor.modelPath
      const color = offer.kind === 'weapon' ? offer.weapon.tierColor : offer.armor.tierColor
      const level = offer.kind === 'weapon' ? offer.weapon.level : offer.armor.level
      const x = xs[index] ?? 11
      const z = 9.5
      const entity = await ItemEntity.loadItem(this, path)
      entity.centerOnOrigin(offer.kind === 'weapon' ? 0.8 : 0.65)
      entity.setPosition(x, z, 2.5)
      entity.faceAngle(0)
      entity.addToScene()
      this.applyTierAura(entity.container, color, level)

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getParticleTexture(),
          color,
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      )
      glow.scale.set(1.1, 1.1, 1)
      glow.visible = this.quality.settings.glows
      entity.container.add(glow)
      this.merchantWares.push({ offer, entity, glow, x, z })
    }
  }

  /** Circular boundary shared by the invisible wall and the terrain bowl. */
  private buildArenaCylinder(arena: ArenaConfig): TerrainCylinder {
    const centerX = arena.width / 2
    const centerZ = arena.depth / 2

    if (arena.kind !== 'merchant') {
      // Leave a broad, flat fighting floor around the arena layout. The steep
      // terrain wall starts beyond this invisible boundary.
      return {
        x: centerX,
        z: centerZ,
        radius: Math.max(arena.width, arena.depth) / 2 + 1,
      }
    }

    const points: Array<{ x: number; z: number; radius: number }> = []
    const spawn = arena.spawn ?? { x: centerX, z: arena.depth - 3 }
    const exit = arena.exit ?? { x: centerX, z: 2 }

    points.push({ x: spawn.x + 0.5, z: spawn.z + 0.5, radius: 1.5 })
    points.push({ x: exit.x + 0.5, z: exit.z + 0.5, radius: 1.5 })

    for (const placement of arena.props ?? []) {
      const definition = getProp(placement.prop)
      points.push({
        x: placement.x + definition.width / 2,
        z: placement.z + definition.depth / 2,
        radius: Math.hypot(definition.width, definition.depth) / 2,
      })
    }

    if (this.outdoorMerchantSpot) {
      const spot = this.outdoorMerchantSpot
      for (let index = 0; index < 4; index += 1) {
        const { ware } = merchantMarketLayout(spot, index)
        points.push({ ...ware, radius: 1.5 })
      }

      const { npc } = merchantMarketLayout(spot)
      points.push({ ...npc, radius: 1 })
    }

    return fitMerchantCylinder(points, {
      x: centerX,
      z: centerZ,
      radius: Math.min(arena.width, arena.depth) / 2,
    })
  }

  /** Picks a four-table row away from both the exit and the player spawn. */
  private pickOutdoorMerchantSpot(arena: ArenaConfig) {
    return chooseOutdoorMerchantSpot(arena)
  }

  /** Four market tables placed on the outdoor terrain, using the same offers. */
  private async spawnOutdoorMerchant() {
    const spot = this.outdoorMerchantSpot

    if (!spot) {
      return
    }

    const { rowCenter } = merchantMarketLayout(spot)
    const rowCenterX = rowCenter.x
    const rowCenterZ = rowCenter.z

    // Level the whole row in one pass so each table shares the same ground.
    if (this.testTerrain) {
      this.testTerrain.flatten(rowCenterX, rowCenterZ, 8.5)
    }

    for (let index = 0; index < 4; index += 1) {
      const { table } = merchantMarketLayout(spot, index)
      await this.spawnProp({ prop: 'small-table', ...table, rotation: 0 })
    }

    const { npc: npcPosition } = merchantMarketLayout(spot)
    const npcX = npcPosition.x
    const npcZ = npcPosition.z
    const npcGround = groundHeightAt(this.testTerrain, npcX, npcZ)
    const npc = await PlayerBase.loadCharacter(this, getPlayerCharacter('male', 'worker'))
    npc.groundOnOrigin(1.8)
    npc.setPosition(npcX, npcZ, npcGround)
    npc.faceAngle(0)
    npc.playIdle()
    npc.addToScene()
    this.merchantNpc = npc

    const offers = getMerchantOffers()

    for (let index = 0; index < offers.length; index += 1) {
      const offer = offers[index]

      if (!offer || offer.sold) {
        continue
      }

      const path = offer.kind === 'weapon' ? offer.weapon.modelPath : offer.armor.modelPath
      const color = offer.kind === 'weapon' ? offer.weapon.tierColor : offer.armor.tierColor
      const level = offer.kind === 'weapon' ? offer.weapon.level : offer.armor.level
      const { ware: warePosition } = merchantMarketLayout(spot, index)
      const { x, z } = warePosition
      const tableGround = groundHeightAt(this.testTerrain, x, z)
      const entity = await ItemEntity.loadItem(this, path)
      entity.centerOnOrigin(offer.kind === 'weapon' ? 0.8 : 0.65)
      entity.setPosition(x, z, tableGround + 1.5)
      entity.faceAngle(0)
      entity.addToScene()
      this.applyTierAura(entity.container, color, level)

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getParticleTexture(),
          color,
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      )
      glow.scale.set(1.1, 1.1, 1)
      glow.visible = this.quality.settings.glows
      entity.container.add(glow)
      this.merchantWares.push({ offer, entity, glow, x, z })
    }
  }

  /** Bonfires and drifting embers around an infernal outdoor arena. */
  private updateMerchantWares() {
    const nearest = nearestTarget(this.merchantWares, { x: this.px, z: this.pz }, MERCHANT_INTERACT_RANGE, (ware) =>
      ware.offer.sold ? undefined : ware,
    )

    if (nearest !== this.nearbyWare) {
      this.nearbyWare = nearest
      this.ui?.invalidate()
    }
  }

  private removeMerchantWare(ware: MerchantWare) {
    const index = this.merchantWares.indexOf(ware)

    if (index >= 0) {
      this.merchantWares.splice(index, 1)
    }

    ware.entity.removeFromScene()
    ware.glow.material.dispose()

    if (this.nearbyWare === ware) {
      this.nearbyWare = undefined
    }
  }

  private clearMerchantWares() {
    for (const ware of this.merchantWares) {
      ware.entity.removeFromScene()
      ware.glow.material.dispose()
    }

    this.merchantWares.length = 0
    this.nearbyWare = undefined
  }

  private async buyMerchantWare(ware: MerchantWare) {
    if (this.state !== 'playing' || this.purchasing) {
      return
    }

    const offers = getMerchantOffers()
    const index = offers.indexOf(ware.offer)

    if (index < 0) {
      return
    }

    this.purchasing = true
    const result = purchaseMerchantOffer(index)

    if (result.ok) {
      if (result.weapon) {
        this.weapon = result.weapon
        await this.equipWeapon()
      }

      this.removeMerchantWare(ware)
      audio.play('powerup')
    }

    this.purchasing = false
    this.ui?.invalidate()
  }

  /**
   * Preloads only the static geometry needed to build the arena. The player,
   * weapon and monsters are loaded on demand: the menu loads the selected
   * character, and each wave loads only the monster types it actually spawns.
   */
  private async prepareModels(level: ParsedLevel) {
    const classes = new Set<EntityClass>()

    for (const tile of level.tiles) {
      classes.add(getModelType(tile.type).entity)
    }

    for (const entity of level.entities) {
      const model = getModelType(entity.type)

      if (model.kind !== 'player' && model.kind !== 'enemy') {
        classes.add(model.entity)
      }
    }

    await Promise.all([
      ...[...classes].map((entity) => entity.prepare()),
      // Opened chests replace a chest the moment the channel finishes; keep the
      // model warm so loot appears without a hitch.
      ItemEntity.loadTemplate(getProp('chest-open').modelPath),
    ])
  }

  private buildTile(tile: PlacedTile) {
    const model = getModelType(tile.type)
    const entity = model.entity.spawn(this)
    entity.centerOnOrigin(tile.size)
    entity.setPosition(tile.worldX, tile.worldZ, tile.worldY)
    entity.faceAngle(THREE.MathUtils.degToRad(tile.rotation))
    entity.addToScene()

    if (tile.type === 'brick' && tile.worldY >= 3) {
      this.grappleSurfaces.push(entity.container)
    }
  }

  /** City skyscrapers use one flat mesh each instead of hundreds of brick models. */
  private buildCitySkyscrapers(level: ParsedLevel, arena: ArenaConfig) {
    const cells = new Set<string>()
    const brickMaterial = new THREE.MeshStandardMaterial({ color: '#9b806b', roughness: 0.88 })
    this.deconstructor.add(() => brickMaterial.dispose())

    for (const structure of arena.structures ?? []) {
      const totalHeight = structure.height + (structure.cap ? 1 : 0)
      const geometry = new THREE.BoxGeometry(structure.width, totalHeight, structure.depth)
      const mesh = new THREE.Mesh(geometry, brickMaterial)
      mesh.position.set(structure.x + structure.width / 2, 1 + totalHeight / 2, structure.z + structure.depth / 2)
      mesh.castShadow = true
      mesh.receiveShadow = true
      this.third.scene.add(mesh)
      this.grappleSurfaces.push(mesh)
      this.deconstructor.add(() => {
        this.third.scene.remove(mesh)
        geometry.dispose()
      })

      for (let x = structure.x; x < structure.x + structure.width; x += 1) {
        for (let z = structure.z; z < structure.z + structure.depth; z += 1) {
          for (let y = 1; y < 1 + totalHeight; y += 1) {
            cells.add(cellKey(x, y, z))
          }
        }
      }
    }

    for (const tile of level.tiles) {
      if (!cells.has(cellKey(tile.x, tile.y, tile.z))) {
        this.buildTile(tile)
      }
    }
  }

  private findSafePlayerSpawn(x: number, z: number) {
    const blocked = (worldX: number, worldZ: number) => {
      if (!this.hasGroundAt(worldX, worldZ, PLAYER_HALF_WIDTH)) {
        return true
      }

      const tile = this.tileSize
      const half = PLAYER_HALF_WIDTH
      const x0 = Math.floor((worldX - half + 0.05) / tile)
      const x1 = Math.floor((worldX + half - 0.05) / tile)
      const z0 = Math.floor((worldZ - half + 0.05) / tile)
      const z1 = Math.floor((worldZ + half - 0.05) / tile)

      for (let cx = x0; cx <= x1; cx += 1) {
        for (let cz = z0; cz <= z1; cz += 1) {
          if (this.solid.has(cellKey(cx, 1, cz)) || this.solid.has(cellKey(cx, 2, cz))) {
            return true
          }
        }
      }

      return false
    }

    if (!blocked(x, z)) {
      return { x, z }
    }

    const cellX = Math.floor(x / this.tileSize)
    const cellZ = Math.floor(z / this.tileSize)

    for (let radius = 1; radius <= 8; radius += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        for (let dz = -radius; dz <= radius; dz += 1) {
          const candidateX = (cellX + dx + 0.5) * this.tileSize
          const candidateZ = (cellZ + dz + 0.5) * this.tileSize

          if (!blocked(candidateX, candidateZ)) {
            return { x: candidateX, z: candidateZ }
          }
        }
      }
    }

    return { x, z }
  }

  private async buildPlayer(entity: PlacedEntity) {
    const player = await PlayerBase.loadCharacter(this, getSelectedCharacter())
    player.groundOnOrigin(entity.size)
    player.addToScene()
    player.playIdle()
    this.player = player

    const spawn = this.findSafePlayerSpawn(entity.worldX, entity.worldZ)
    this.px = spawn.x
    this.py = entity.worldY
    this.pz = spawn.z
    player.setPosition(this.px, this.pz, this.py)
    player.faceAngle(this.facingAngle)
  }

  /** Split the scaled roster into 1-3 waves. The first wave is present on arrival. */
  private setupWaves(enemies: EnemySpawn[], arenaIndex: number) {
    const { first, remaining } = createWavePlan(enemies, getRunSeed(), arenaIndex, this.arenaCylinder)
    this.waveDirector.reset({ first, remaining })
  }

  private async spawnInitialWave() {
    if (this.spawning) {
      return
    }

    this.spawning = true

    try {
      for (const spawn of this.waveDirector.takeInitialWave()) {
        await this.spawnEnemy(spawn, false)

        if (this.state !== 'playing') {
          return
        }
      }
    } finally {
      this.spawning = false
    }
  }

  /**
   * Spawns one enemy at a time from the active wave. Cleared waves wait briefly
   * before the next wave begins; arriving enemies use particles and are placed
   * away from the player.
   */
  private async updateWaveSpawning(dt: number) {
    if (this.state !== 'playing' || this.spawning) {
      return
    }

    const action = this.waveDirector.tick(
      dt,
      this.enemies.some((enemy) => !enemy.dying),
    )
    if (action.type === 'spawn') {
      this.spawning = true

      try {
        await this.spawnEnemy(action.spawn, action.announce)
      } finally {
        this.spawning = false
      }
    }

    if (action.type === 'clear') this.checkArenaCleared()
  }

  /** Picks a configured spawn point far from the player for arriving waves. */
  private arrivalMinDistance() {
    const arena = this.arena

    if (!arena) {
      return ENEMY_ARRIVAL_MIN_DISTANCE
    }

    return arrivalDistanceForArena(
      arena.width,
      arena.depth,
      ENEMY_ARRIVAL_MIN_DISTANCE,
      ENEMY_ARRIVAL_MAX_DISTANCE,
      ENEMY_ARRIVAL_DISTANCE_RATIO,
    )
  }

  private resolveEnemySpawn(spawn: EnemySpawn, announce: boolean) {
    const base = { x: spawn.x + 0.5, z: spawn.z + 0.5 }

    if (!announce && this.hasGroundAt(base.x, base.z, 0.45)) {
      return base
    }

    const minDistance = announce ? this.arrivalMinDistance() : 0
    const farEnough = (x: number, z: number) =>
      Math.hypot(x - this.px, z - this.pz) >= minDistance && this.hasGroundAt(x, z, 0.45)

    const occupied = (x: number, z: number) => this.enemies.some((enemy) => Math.hypot(enemy.x - x, enemy.z - z) < 1.4)

    if (farEnough(base.x, base.z) && !occupied(base.x, base.z)) {
      return base
    }

    const configured = (this.arena?.enemies ?? [])
      .map((entry) => ({ x: entry.x + 0.5, z: entry.z + 0.5 }))
      .filter((point) => farEnough(point.x, point.z) && !occupied(point.x, point.z))

    if (configured.length) {
      return configured[Math.floor(Math.random() * configured.length)]
    }

    const arena = this.arena

    if (arena) {
      for (let attempt = 0; attempt < 48; attempt += 1) {
        const cellX = 2 + Math.floor(Math.random() * Math.max(1, arena.width - 4))
        const cellZ = 2 + Math.floor(Math.random() * Math.max(1, arena.depth - 4))
        const x = cellX + 0.5
        const z = cellZ + 0.5

        if (
          !farEnough(x, z) ||
          occupied(x, z) ||
          this.solid.has(cellKey(cellX, 1, cellZ)) ||
          !this.hasGroundAt(x, z, 0.45)
        ) {
          continue
        }

        return { x, z }
      }
    }

    let farthest = base
    let farthestDistance = -1

    for (const point of (this.arena?.enemies ?? []).map((entry) => ({
      x: entry.x + 0.5,
      z: entry.z + 0.5,
    }))) {
      const distance = Math.hypot(point.x - this.px, point.z - this.pz)

      if (distance > farthestDistance) {
        farthest = point
        farthestDistance = distance
      }
    }

    return farthest
  }

  private async spawnEnemy(spawn: EnemySpawn, announce = false) {
    let monster = getMonster(spawn.monster)
    const scaling = getEnemyScaling()
    const arenaIndex = getArenaIndex()
    const bossChance = arenaIndex < 5 ? 0 : Math.min(0.25, 0.015 + (arenaIndex - 5) * 0.02)

    // Boss models are only allowed once the run is deep enough, and even then
    // the chance ramps up slowly so early boss encounters stay rare.
    if (monster.tier === 'boss' && (arenaIndex < 5 || Math.random() >= bossChance)) {
      const fallback = NON_BOSS_MONSTERS[Math.floor(Math.random() * NON_BOSS_MONSTERS.length)]

      if (fallback) {
        monster = getMonster(fallback)
      }
    }

    const eliteChance = arenaIndex < 2 ? 0 : Math.min(0.4, 0.02 + (arenaIndex - 1) * 0.035)
    const tier = monster.tier === 'boss' ? 'boss' : Math.random() < eliteChance ? 'elite' : 'normal'
    const tierHealth = tier === 'elite' ? 1.5 : 1
    const tierDamage = tier === 'elite' ? 1.25 : 1
    const tierSize = tier === 'boss' ? 1.5 : tier === 'elite' ? 1.2 : 1
    // Stronger monsters also grow slightly, so the visual size communicates
    // the run's stat scaling and elite rank.
    const sizeScale = Math.max(0.85, Math.min(2.2, Math.pow(scaling.health, 0.5) * tierSize))
    const size = monster.size * sizeScale
    const weapon = monster.weaponId ? getWeapon(monster.weaponId) : undefined
    const modelPaths = monster.modelPaths?.length ? monster.modelPaths : [monster.modelPath]
    const modelPath = modelPaths[Math.floor(Math.random() * modelPaths.length)]
    const enemy = await EnemyBase.loadEnemy(this, modelPath === monster.modelPath ? monster : { ...monster, modelPath })
    const clipNames = enemy.animationNames.map((name) => name.toLowerCase())
    const runs = clipNames.includes('run') && Math.random() < 0.5
    const canJump = clipNames.includes('jump') && Math.random() < 0.55
    const blockChance = clipNames.includes('duck') ? 0.3 : 0
    const position = this.resolveEnemySpawn(spawn, announce)
    const x = position.x
    const z = position.z
    const y = groundHeightAt(this.testTerrain, x, z)
    enemy.groundOnOrigin(size)
    enemy.setPosition(x, z, y)
    enemy.addToScene()
    enemy.playWalk()
    this.tintEnemy(enemy, tier)

    if (weapon) {
      const held = await ItemEntity.loadItem(this, weapon.modelPath)
      const attached = enemy.attachToHand(held.container, weapon.handLength, {
        rotation: weapon.rotation,
        offset: weapon.offset,
        holdAngle: weapon.holdAngle,
        holdRoll: weapon.holdRoll,
      })

      if (!attached) {
        held.removeFromScene()
      }
    }

    const hp = Math.max(1, Math.round((spawn.health ?? monster.hp) * scaling.health * tierHealth))
    const tierPoise = tier === 'boss' ? 2.5 : tier === 'elite' ? 1.5 : 1
    const maxPoise = Math.max(4, Math.round(monster.poise * (1 + getArenaIndex() * 0.08) * tierPoise))
    const damage = Math.max(
      1,
      Math.round(monster.damage * scaling.damage * tierDamage * (weapon?.damageMultiplier ?? 1)),
    )
    const baseProjectile = weapon ? (enemyProjectileFromWeapon(weapon) ?? monster.projectile) : monster.projectile
    const projectile = baseProjectile
      ? {
          ...baseProjectile,
          gravity: enemyProjectileGravity(monster.id, baseProjectile, Boolean(weapon)),
        }
      : undefined
    const preferredRange = monster.preferredRange ?? (monster.behavior === 'ranged' ? 6 : 3.5)
    const attackRange = monster.attackRange ?? preferredRange + 1.5
    const rangedRoll = Math.random()
    const rangedMode: RangedMode =
      monster.behavior !== 'ranged' ? 'hold' : rangedRoll < 0.38 ? 'hold' : rangedRoll < 0.72 ? 'strafe' : 'reposition'

    this.enemies.push({
      entity: enemy,
      type: monster.id,
      x,
      y,
      z,
      vy: 0,
      dirX: 0,
      dirZ: 0,
      halfWidth: size * ENEMY_HALF_WIDTH_RATIO * monster.hitboxScale,
      height: size * ENEMY_HEIGHT_RATIO,
      speed: monster.speed * scaling.speed,
      stationary: monster.stationary ?? monster.behavior === 'stationary',
      damage,
      behavior: monster.behavior,
      preferredRange,
      attackRange,
      projectile,
      weapon,
      circleDir: Math.random() < 0.5 ? 1 : -1,
      rangedMode,
      rangedModeTimer: 0.8 + Math.random() * 1.8,
      propAttackTimer: 0,
      runs,
      canJump,
      jumpCooldown: 1 + Math.random() * 3,
      blockChance,
      blockTimer: 0,
      tier,
      staggerResistance: monster.staggerResistance,
      knockbackResistance: monster.knockbackResistance,
      hp,
      maxHp: hp,
      poise: maxPoise,
      maxPoise,
      poiseRegenTimer: 0,
      attackTimer: 0.55 + Math.random() * 1.75,
      animationLock: 0,
      attackPending: false,
      attackWindup: 0,
      burstRemaining: 0,
      burstTimer: 0,
      knockbackX: 0,
      knockbackZ: 0,
      knockbackSpeed: 0,
      knockbackTimer: 0,
      healthBar: undefined,
      glow: undefined,
      dying: false,
      deathTimer: 0,
    })

    const record = this.enemies[this.enemies.length - 1]
    record.healthBar = this.createEnemyHealthBar(record)
    record.glow = this.createEnemyGlow(record)
    this.updateEnemyHealthBar(record)
    this.positionEnemyGlow(record)

    if (announce) {
      const color = tier === 'boss' ? '#ff5a5a' : tier === 'elite' ? '#ffcf66' : '#c58cff'
      this.particles.spawn(x, 1.15, z, color, 30, 2.0, 0.8)
      this.particles.spawn(x, 1.45, z, '#ffffff', 10, 1.2, 0.55)
    }
  }

  private buildEntity(entity: PlacedEntity) {
    const model = getModelType(entity.type)
    const prop = model.entity.spawn(this)

    if (entity.anchor === 'center') {
      prop.centerOnOrigin(entity.size)
    } else {
      prop.groundOnOrigin(entity.size)
    }

    prop.setPosition(entity.worldX, entity.worldZ, entity.worldY)
    prop.faceAngle(THREE.MathUtils.degToRad(entity.rotation))
    prop.addToScene()
  }

  private async spawnProps() {
    const arena = this.arena

    if (!arena) {
      return
    }

    const reserved = new Set<string>()
    const spawn = arena.spawn ?? {
      x: Math.floor(arena.width / 2),
      z: arena.depth - 3,
    }

    // Keep the player's opening space clear, plus a margin around every enemy
    // spawn point so a prop cannot trap a monster on arrival.
    for (let x = spawn.x - 2; x <= spawn.x + 2; x += 1) {
      for (let z = spawn.z - 2; z <= spawn.z + 2; z += 1) {
        reserved.add(cellKey(x, 1, z))
      }
    }

    for (const enemy of arena.enemies) {
      const monster = getMonster(enemy.monster)
      const radius = Math.max(1, Math.ceil(monster.size / 2))

      for (let x = enemy.x - radius; x <= enemy.x + radius; x += 1) {
        for (let z = enemy.z - radius; z <= enemy.z + radius; z += 1) {
          reserved.add(cellKey(x, 1, z))
        }
      }
    }

    // Keep the exit door and its approach clear of generated and hand-placed props.
    const exit = arena.exit ?? { x: Math.floor(arena.width / 2), z: 2 }

    for (let x = exit.x - 2; x <= exit.x + 2; x += 1) {
      for (let z = exit.z - 1; z <= exit.z + 2; z += 1) {
        reserved.add(cellKey(x, 1, z))
      }
    }

    // Leave room for the outdoor market stall row and its approach.
    if (this.outdoorMerchantSpot) {
      for (let x = this.outdoorMerchantSpot.x - 2; x <= this.outdoorMerchantSpot.x + 11; x += 1) {
        for (let z = this.outdoorMerchantSpot.z - 3; z <= this.outdoorMerchantSpot.z + 3; z += 1) {
          reserved.add(cellKey(x, 1, z))
        }
      }
    }

    const rng = createRng(hashString(`${getRunSeed()}:${arena.id}:${getArenaIndex()}`))
    const generated = generatePropPlacements(
      arena.width,
      arena.depth,
      arena.propRules ?? [],
      new Set(this.solid),
      reserved,
      rng,
    )

    const handProps =
      arena.kind === 'merchant' && this.testTerrain
        ? (arena.props ?? []).filter((placement) => placement.prop !== 'small-table')
        : (arena.props ?? [])

    for (const placement of [...handProps, ...generated]) {
      const definition = getProp(placement.prop)

      const propCenterX = placement.x + definition.width / 2
      const propCenterZ = placement.z + definition.depth / 2
      const propRadius = Math.hypot(definition.width, definition.depth) / 2

      if (this.arenaCylinder) {
        const distance = Math.hypot(propCenterX - this.arenaCylinder.x, propCenterZ - this.arenaCylinder.z)

        if (distance + propRadius > this.arenaCylinder.radius - 0.5) {
          continue
        }
      }

      if (this.testTerrain?.hasGroundAt && !this.hasGroundAt(propCenterX, propCenterZ, propRadius)) {
        continue
      }

      let blocked = false

      for (let x = placement.x; x < placement.x + definition.width && !blocked; x += 1) {
        for (let z = placement.z; z < placement.z + definition.depth; z += 1) {
          if (reserved.has(cellKey(x, 1, z))) {
            blocked = true
            break
          }
        }
      }

      if (blocked) {
        continue
      }

      // Keep every prop inside the flat playable floor, well before the
      // steep exterior wall begins.
      if (this.testTerrain && this.level && isLootProp(definition.behavior)) {
        const inset = 0.75
        const minX = this.level.minX + inset
        const maxX = this.level.maxX - inset
        const minZ = this.level.minZ + inset
        const maxZ = this.level.maxZ - inset

        if (
          placement.x < minX ||
          placement.x + definition.width > maxX ||
          placement.z < minZ ||
          placement.z + definition.depth > maxZ
        ) {
          continue
        }
      }

      try {
        await this.spawnProp(placement)
      } catch (error) {
        console.warn(`Failed to spawn prop "${placement.prop}"`, error)
      }
    }
  }

  private async spawnProp(placement: PropPlacement) {
    const definition = getProp(placement.prop)
    const entity = await ItemEntity.loadItem(this, definition.modelPath)
    entity.groundOnOrigin(definition.size)
    const centerX = placement.x + definition.width / 2
    const centerZ = placement.z + definition.depth / 2
    const insideBounds =
      !this.level ||
      (centerX > this.level.minX && centerX < this.level.maxX && centerZ > this.level.minZ && centerZ < this.level.maxZ)

    if (this.testTerrain && BUILDING_PROPS.has(definition.id) && insideBounds) {
      const footprint = Math.hypot(definition.width, definition.depth) * this.tileSize * 0.5
      this.testTerrain.flatten(centerX, centerZ, footprint + BUILDING_FLATTEN_MARGIN)
    }

    const ground = groundHeightAt(this.testTerrain, centerX, centerZ)
    const baseY = Math.max(1, Math.floor(ground / this.tileSize))
    entity.setPosition(centerX, centerZ, ground)
    entity.faceAngle(THREE.MathUtils.degToRad(placement.rotation ?? 0))
    entity.addToScene()

    let rackWeapon: RunWeapon | undefined
    let rackDisplay: ItemEntity | undefined

    if (definition.behavior === 'rack') {
      rackWeapon = createRackWeapon(getArenaIndex())
      rackDisplay = await ItemEntity.loadItem(this, rackWeapon.modelPath)
      rackDisplay.centerOnOrigin(1)
      const angle = THREE.MathUtils.degToRad(placement.rotation ?? 0)
      rackDisplay.setPosition(centerX + Math.sin(angle) * 0.35, centerZ + Math.cos(angle) * 0.35, ground + 0.85)
      rackDisplay.faceAngle(angle)
      rackDisplay.addToScene()
      this.applyTierAura(rackDisplay.container, rackWeapon.tierColor, rackWeapon.level)
    }

    const prop: PropInstance = {
      definition,
      entity,
      x: placement.x,
      z: placement.z,
      baseY,
      hp: definition.hp ?? 0,
      cells: [],
      rackWeapon,
      rackDisplay,
    }

    if (definition.behavior !== 'decor' && definition.behavior !== 'coin-pile') {
      this.addPropSolid(prop)
    }

    this.props.push(prop)
  }

  private addPropSolid(prop: PropInstance) {
    const definition = prop.definition
    const top = Math.max(1, Math.ceil(definition.height))

    for (let x = prop.x; x < prop.x + definition.width; x += 1) {
      for (let z = prop.z; z < prop.z + definition.depth; z += 1) {
        for (let y = prop.baseY; y < prop.baseY + top; y += 1) {
          const key = cellKey(x, y, z)
          this.solid.add(key)
          this.propByCell.set(key, prop)
          prop.cells.push(key)
        }
      }
    }
  }

  private removePropSolid(prop: PropInstance) {
    for (const key of prop.cells) {
      if (this.propByCell.get(key) === prop) {
        this.propByCell.delete(key)
        this.solid.delete(key)
      }
    }

    prop.cells = []
  }

  private clearProps() {
    for (const prop of this.props) {
      this.removePropSolid(prop)
      prop.entity.removeFromScene()
      prop.rackDisplay?.removeFromScene()
    }

    this.props.length = 0
    this.propByCell.clear()
    this.attackHitProps.clear()
  }

  private propCenter(prop: PropInstance) {
    const x = prop.x + prop.definition.width / 2
    const z = prop.z + prop.definition.depth / 2
    const ground = groundHeightAt(this.testTerrain, x, z, prop.baseY * this.tileSize)

    return {
      x,
      y: ground + prop.definition.height / 2,
      z,
    }
  }

  private propGroundY(prop: PropInstance) {
    const center = this.propCenter(prop)
    return center.y - prop.definition.height / 2
  }

  private damageProp(prop: PropInstance, damage: number) {
    const center = this.propCenter(prop)

    if (prop.definition.behavior !== 'destructible') {
      this.particles.spawn(center.x, center.y, center.z, '#ffd166', 5, 0.7, 0.25)
      return
    }

    prop.hp -= damage

    if (prop.hp > 0) {
      this.particles.spawn(center.x, center.y, center.z, '#8b5a2b', 14, 1.2, 0.42)
      return
    }

    this.removePropSolid(prop)
    prop.entity.removeFromScene()
    const index = this.props.indexOf(prop)

    if (index >= 0) {
      this.props.splice(index, 1)
    }

    this.particles.spawn(center.x, center.y, center.z, '#ff8a80', 42, 2.2, 0.85)
    this.particles.spawn(center.x, center.y, center.z, '#8b5a2b', 24, 1.8, 0.65)
    audio.play('enemyDefeat')

    // Breakables are not guaranteed loot, but they are the most reliable ammo
    // source for magazine weapons.
    if (Math.random() < 0.7) {
      const roll = Math.random()
      const kind: PickupKind =
        roll < 0.25
          ? 'gold'
          : roll < 0.45
            ? 'potion'
            : roll < 0.9 && this.weaponUsesAmmo()
              ? 'ammo'
              : roll < 0.9
                ? 'potion'
                : 'buff'
      const depth = getArenaIndex()

      if (kind === 'buff') {
        this.spawnBuffPickup(center.x, center.z)
      } else {
        const gold = kind === 'gold' ? Math.round(5 + depth * 3) : 0
        this.spawnPickup(kind, center.x, center.z, gold)
      }
    }
  }

  private projectilePropAt(point: THREE.Vector3, radius: number) {
    for (const prop of this.props) {
      if (prop.definition.behavior === 'decor' || prop.definition.behavior === 'coin-pile') {
        continue
      }

      const center = this.propCenter(prop)
      const hitboxScale = prop.definition.hitboxScale ?? 1
      const halfWidth = (prop.definition.width / 2) * hitboxScale
      const halfDepth = (prop.definition.depth / 2) * hitboxScale
      const ground = this.propGroundY(prop)

      if (
        point.x >= center.x - halfWidth - radius &&
        point.x <= center.x + halfWidth + radius &&
        point.z >= center.z - halfDepth - radius &&
        point.z <= center.z + halfDepth + radius &&
        point.y >= ground - radius &&
        point.y <= ground + prop.definition.height * hitboxScale + radius
      ) {
        return prop
      }
    }

    return undefined
  }

  private spawnPickup(
    kind: PickupKind,
    x: number,
    z: number,
    valueOverride = 0,
    impulse?: { x: number; z: number; lift?: number },
    effectId?: string,
  ) {
    const depth = getArenaIndex()
    const group = new THREE.Group()
    let color: string
    let label: string
    let description: string
    let value = 0
    let stacks = 0
    let boons: BoonId[] | undefined
    let ringModelPath: string | undefined
    let ringTier = 0
    let sharedGeometry = false

    if (kind === 'potion') {
      value = 12 + depth * 2
      color = '#ff6b6b'
      label = 'Potion'
      description = `Restores ${value} HP`
      const liquid = new THREE.MeshStandardMaterial({
        color: '#ff5a5a',
        emissive: '#7a1010',
        emissiveIntensity: 0.7,
        roughness: 0.25,
      })
      const glass = new THREE.MeshStandardMaterial({
        color: '#ffd1d1',
        transparent: true,
        opacity: 0.45,
        roughness: 0.15,
      })
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glass)
      body.scale.y = 1.25
      const contents = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), liquid)
      contents.scale.y = 1.1
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.2, 8), glass)
      neck.position.y = 0.24
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 8), liquid)
      cork.position.y = 0.36
      group.add(body, contents, neck, cork)
    } else if (kind === 'gold') {
      color = '#ffd166'
      value = valueOverride || 20 + depth * 10
      label = 'Gold'
      description = `+${value} gold`
      const material = new THREE.MeshStandardMaterial({
        color: '#ffd166',
        emissive: '#6b4a00',
        emissiveIntensity: 0.7,
        metalness: 0.4,
        roughness: 0.35,
      })
      const geometry = new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16)
      const lower = new THREE.Mesh(geometry, material)
      lower.position.y = -0.05
      const upper = new THREE.Mesh(geometry, material)
      upper.position.y = 0.04
      group.add(lower, upper)
    } else if (kind === 'buff') {
      const effect = effectId ? EFFECTS[effectId] : undefined
      color = effect?.color ?? '#5ee07a'
      label = effect?.name ?? 'Buff'
      description = effect?.description ?? ''
      value = 0
      const liquid = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      })
      const glass = new THREE.MeshStandardMaterial({
        color: '#f5f7fb',
        transparent: true,
        opacity: 0.35,
        roughness: 0.15,
      })
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glass)
      body.scale.y = 1.25
      const contents = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), liquid)
      contents.scale.y = 1.1
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.2, 8), glass)
      neck.position.y = 0.24
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 8), liquid)
      cork.position.y = 0.36
      group.add(body, contents, neck, cork)
    } else if (kind === 'ammo') {
      color = '#8fd3ff'
      value = valueOverride || Math.max(4, Math.round(((this.weapon.maxAmmo ?? 8) * 0.25 + depth * 0.2) * 2))
      label = 'Ammo'
      description = `+${value} ammo`
      const material = new THREE.MeshStandardMaterial({
        color: '#8fd3ff',
        emissive: '#1b4f7a',
        emissiveIntensity: 0.8,
        metalness: 0.55,
        roughness: 0.3,
      })
      const casing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.24), material)
      group.add(casing)

      for (const dx of [-0.11, 0, 0.11]) {
        const bullet = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 8), material)
        bullet.position.set(dx, 0.16, 0)
        group.add(bullet)
      }
    } else {
      const ringLevel = ringLevelForArena(depth)
      const models = RING_MODELS[ringLevel] ?? RING_MODELS[0]
      color = ringTierColor(ringLevel)
      ringTier = ringLevel
      ringModelPath = models[Math.floor(Math.random() * models.length)]
      sharedGeometry = true
      stacks = 1 + Math.floor(depth / 2)
      boons = rollRandomBoons(stacks)
      const primary = boons[0] ? BOONS[boons[0]].name : 'Power'
      label = `${RING_TIER_NAMES[ringLevel]} Ring of ${primary}`
      description = boons
        .map((id) => BOONS[id].name)
        .filter((name, index, names) => names.indexOf(name) === index)
        .join(' · ')
    }

    const glowMaterial = new THREE.SpriteMaterial({
      map: getParticleTexture(),
      color,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    const glow = new THREE.Sprite(glowMaterial)
    glow.scale.set(1.1, 1.1, 1)
    glow.visible = this.quality.settings.glows
    group.add(glow)

    const angle = Math.random() * Math.PI * 2
    const impulseX = impulse?.x ?? Math.cos(angle) * 2.4
    const impulseZ = impulse?.z ?? Math.sin(angle) * 2.4
    const ground = groundHeightAt(this.testTerrain, x, z)
    group.position.set(x, ground + 0.5, z)
    this.third.scene.add(group)

    if (ringModelPath) {
      void this.attachRingModel(group, ringModelPath, color, ringTier)
    }

    this.pickups.push({
      kind,
      label,
      description,
      color,
      group,
      glow,
      x,
      y: ground + 0.5,
      z,
      vx: impulseX,
      vy: impulse?.lift ?? 4.8,
      vz: impulseZ,
      restY: pickupRestHeight(kind, ground),
      landed: false,
      age: 0,
      value,
      stacks,
      effectId,
      boons,
      sharedGeometry,
    })
  }

  private async attachRingModel(group: THREE.Group, modelPath: string, color: string, level: number) {
    try {
      const entity = await ItemEntity.loadItem(this, modelPath)

      if (!group.parent) {
        return
      }

      entity.centerOnOrigin(0.5)
      this.applyTierAura(entity.container, color, level, 4)
      group.add(entity.container)
    } catch (error) {
      console.warn(`Failed to load ring model "${modelPath}"`, error)

      if (!group.parent) {
        return
      }

      const material = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: level === 0 ? 0.12 : 0.4,
        metalness: 0.6,
        roughness: 0.25,
      })
      group.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 10, 24), material))
    }
  }

  private async spawnWeaponPickup(x: number, z: number, weapon: RunWeapon) {
    const arena = this.arena
    const group = new THREE.Group()
    const color = weapon.tierColor
    let sharedGeometry = true

    try {
      const entity = await ItemEntity.loadItem(this, weapon.modelPath)

      if (this.arena !== arena) {
        return
      }

      entity.centerOnOrigin(0.9)
      this.applyTierAura(entity.container, color, weapon.level)
      group.add(entity.container)
    } catch (error) {
      console.warn(`Failed to load dropped weapon "${weapon.name}"`, error)
      sharedGeometry = false
      const material = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.3,
        metalness: 0.6,
        roughness: 0.3,
      })
      group.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.08), material))
    }

    if (this.arena !== arena) {
      return
    }

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getParticleTexture(),
        color,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    )
    glow.scale.set(1.1, 1.1, 1)
    glow.visible = this.quality.settings.glows
    group.add(glow)

    const ground = groundHeightAt(this.testTerrain, x, z)
    group.position.set(x, ground + 0.6, z)
    this.third.scene.add(group)
    this.pickups.push({
      kind: 'weapon',
      label: weapon.name,
      description:
        weapon.level > 0
          ? `LV ${weapon.level} · ${weapon.summary.join(' · ')}`
          : `${weapon.kind === 'ranged' ? 'Ranged' : 'Melee'} · DMG ×${weapon.damageMultiplier.toFixed(2)} · SPD ×${weapon.attackSpeedMultiplier.toFixed(2)}`,
      color,
      group,
      glow,
      x,
      y: ground + 0.6,
      z,
      vx: 0,
      vy: 3.2,
      vz: 0,
      restY: pickupRestHeight('weapon', ground),
      landed: false,
      age: 0,
      value: 0,
      stacks: 0,
      weapon,
      sharedGeometry,
    })
  }

  private hasRunEffect(id: string) {
    return getActiveEffects().some((effect) => effect.id === id)
  }

  /** Any ranged weapon with a magazine uses ammo drops, not only guns. */
  private weaponUsesAmmo() {
    return this.weapon.kind === 'ranged' && (this.weapon.maxAmmo ?? 0) > 0
  }

  private spawnBuffPickup(x: number, z: number, impulse?: { x: number; z: number; lift?: number }) {
    const ids = ['stamina-surge', 'blessing-of-might', 'blessing-of-speed', 'unlimited-ammo']
    const effectId = ids[Math.floor(Math.random() * ids.length)]
    this.spawnPickup('buff', x, z, 0, impulse, effectId)
  }

  private updatePickups(dt: number) {
    for (let index = this.pickups.length - 1; index >= 0; index -= 1) {
      const pickup = this.pickups[index]
      pickup.age += dt

      if (!pickup.landed) {
        pickup.vy -= 18 * dt
        pickup.x += pickup.vx * dt
        pickup.z += pickup.vz * dt
        pickup.y += pickup.vy * dt
        pickup.restY = pickupRestHeight(pickup.kind, groundHeightAt(this.testTerrain, pickup.x, pickup.z))
        pickup.vx *= Math.max(0, 1 - 2.5 * dt)
        pickup.vz *= Math.max(0, 1 - 2.5 * dt)

        const cell = cellKey(Math.floor(pickup.x / this.tileSize), 1, Math.floor(pickup.z / this.tileSize))

        if (this.solid.has(cell)) {
          pickup.vx = 0
          pickup.vz = 0
        }

        if (pickup.y <= pickup.restY) {
          pickup.y = pickup.restY
          pickup.vy = 0
          pickup.landed = true
        }
      } else {
        pickup.group.rotation.y += dt * 1.8
        pickup.glow.material.opacity = 0.32 + Math.sin(pickup.age * 4) * 0.08
      }

      if (pickup.kind === 'gold') {
        if (pickup.age >= GOLD_LIFETIME) {
          this.removePickup(pickup, index)
          continue
        }

        if (pickup.age > GOLD_LIFETIME - GOLD_FADE_DURATION) {
          const fade = goldPickupFade(pickup.age, GOLD_LIFETIME, GOLD_FADE_DURATION)
          if (fade !== undefined) this.setPickupFade(pickup, fade)
        }
      }

      pickup.group.position.set(pickup.x, pickup.y, pickup.z)
    }
  }

  private beginGather(pickup: PickupInstance) {
    if (this.gatherTimer > 0 || this.channelTimer > 0) {
      return
    }

    this.gatherTimer = GATHER_DURATION
    this.gatherPickup = pickup
    this.vx = 0
    this.vz = 0
    this.player?.playInteract()
    this.ui?.invalidate()
  }

  private nearbyPickup() {
    return nearestTarget(this.pickups, { x: this.px, z: this.pz }, PICKUP_INTERACT_RANGE, (pickup) =>
      !isGatherablePickup(pickup.kind, pickup.landed) ? undefined : pickup,
    )
  }

  private nearbyCoinPile() {
    let nearest: PropInstance | undefined
    let nearestDistance = PICKUP_INTERACT_RANGE

    for (const prop of this.props) {
      if (prop.definition.behavior !== 'coin-pile') {
        continue
      }

      const center = this.propCenter(prop)
      const distance = Math.hypot(this.px - center.x, this.pz - center.z)

      if (distance < nearestDistance) {
        nearest = prop
        nearestDistance = distance
      }
    }

    return nearest
  }

  private collectCoinPile(prop: PropInstance) {
    const index = this.props.indexOf(prop)

    if (index < 0) {
      return
    }

    const center = this.propCenter(prop)
    this.removePropSolid(prop)
    prop.entity.removeFromScene()
    this.props.splice(index, 1)

    if (this.contextCoinPile === prop) {
      this.contextCoinPile = undefined
    }

    const value = 8 + getArenaIndex() * 3 + Math.floor(Math.random() * 7)
    addRunGold(value)
    this.particles.spawn(center.x, center.y, center.z, '#ffd166', 24, 1.6, 0.55)
    this.particles.spawn(center.x, center.y, center.z, '#fff2a8', 10, 1.1, 0.35)
    audio.play('pickup')
    this.ui?.invalidate()
  }

  private nearbyWeaponPickup() {
    return nearestTarget(this.pickups, { x: this.px, z: this.pz }, PICKUP_INTERACT_RANGE, (pickup) =>
      !isWeaponPickup(pickup.kind, pickup.landed, Boolean(pickup.weapon)) ? undefined : pickup,
    )
  }

  private nearbyReward() {
    return nearestTarget(this.pickups, { x: this.px, z: this.pz }, 4.5, (pickup) =>
      isRewardPickup(pickup.kind, pickup.landed) ? pickup : undefined,
    )
  }

  private setPickupFade(pickup: PickupInstance, fade: number) {
    const materials = new Set<THREE.Material>()

    pickup.group.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) {
        return
      }

      const entries = Array.isArray(child.material) ? child.material : [child.material]

      for (const material of entries) {
        materials.add(material)
      }
    })

    for (const material of materials) {
      const baseOpacity = material.userData.baseOpacity ?? material.opacity
      material.userData.baseOpacity = baseOpacity
      material.transparent = true
      material.opacity = baseOpacity * fade
    }

    pickup.glow.material.opacity = (0.32 + Math.sin(pickup.age * 4) * 0.08) * fade
    pickup.group.scale.setScalar(0.9 + 0.1 * fade)
  }

  private removePickup(pickup: PickupInstance, index = this.pickups.indexOf(pickup)) {
    if (this.gatherPickup === pickup) {
      this.gatherTimer = 0
      this.gatherPickup = undefined
    }

    if (this.contextPickup === pickup) {
      this.contextPickup = undefined
    }

    if (this.contextReward === pickup) {
      this.contextReward = undefined
    }

    if (index >= 0) {
      this.pickups.splice(index, 1)
    }

    this.third.scene.remove(pickup.group)
    disposeObject3D(pickup.group, !pickup.sharedGeometry)
  }

  /** Swaps the equipped weapon for a ground weapon and drops the old one back. */
  private takeWeaponPickup(pickup: PickupInstance) {
    const weapon = pickup.weapon

    if (!weapon) {
      return
    }

    const previous = this.weapon
    this.removePickup(pickup)

    if (this.contextReward === pickup) {
      this.contextReward = undefined
    }

    equipRunWeapon(weapon)
    this.weapon = weapon
    void this.equipWeapon()

    // Leave the old weapon on the ground where the new one was so the player
    // can immediately swap back if the new one does not suit them.
    void this.spawnWeaponPickup(pickup.x, pickup.z, previous)
    this.particles.spawn(pickup.x, pickup.y, pickup.z, weapon.tierColor, 12, 1.0, 0.4)
    audio.play('pickup')
    this.ui?.invalidate()
  }

  private collectPickup(pickup: PickupInstance) {
    this.removePickup(pickup)

    if (pickup.kind === 'potion') {
      setRunHealth(Math.min(getRunStats().maxHealth, getRunHealth() + pickup.value))
    } else if (pickup.kind === 'gold') {
      addRunGold(pickup.value)
    } else if (pickup.kind === 'ammo') {
      addRunAmmo(pickup.value)
    } else if (pickup.kind === 'buff') {
      if (pickup.effectId) {
        addRunEffect(pickup.effectId)
      }
    } else if (pickup.kind === 'weapon' && pickup.weapon) {
      equipRunWeapon(pickup.weapon)
      this.weapon = pickup.weapon
      void this.equipWeapon()
    } else if (pickup.boons?.length) {
      grantBoons(pickup.boons)

      if (pickup.kind === 'ring') {
        this.showRingNotice(pickup)
      }
    } else {
      grantRandomBoon(pickup.stacks)
    }

    this.particles.spawn(pickup.x, pickup.y, pickup.z, pickup.color, 16, 1.2, 0.45)
    audio.play('pickup')
    this.ui?.invalidate()
  }

  private showRingNotice(pickup: PickupInstance) {
    this.pickupNotice = {
      label: pickup.label,
      lines: boonNoticeLines(pickup.boons, (id) => BOONS[id], pickup.description),
      color: pickup.color,
      remaining: 4,
    }
  }

  private updatePickupNotice(dt: number) {
    if (!this.pickupNotice) {
      return
    }

    this.pickupNotice.remaining -= dt

    if (this.pickupNotice.remaining <= 0) {
      this.pickupNotice = undefined
    }

    this.ui?.invalidate()
  }

  private clearPickups() {
    for (const pickup of this.pickups) {
      this.third.scene.remove(pickup.group)
      disposeObject3D(pickup.group, !pickup.sharedGeometry)
    }

    this.pickups.length = 0
  }

  // ---------------------------------------------------------------------------
  // Camera
  // ---------------------------------------------------------------------------

  private requestPointerCapture() {
    const dom = this.third.renderer.domElement

    if (typeof dom.requestPointerLock === 'function' && document.pointerLockElement !== dom) {
      void dom.requestPointerLock()
    }
  }

  private releasePointerLock() {
    if (this.keepPointerLock) {
      return
    }

    if (typeof document !== 'undefined' && document.pointerLockElement === this.third.renderer.domElement) {
      document.exitPointerLock()
    }
  }

  private updateCameraInput(dt: number) {
    if (this.focusTarget) {
      return
    }

    const pad = firstGamepad()
    let turn = 0
    let pitch = 0

    if (this.isDown('arrowleft')) turn -= 1
    if (this.isDown('arrowright')) turn += 1
    if (this.isDown('arrowup')) pitch -= 1
    if (this.isDown('arrowdown')) pitch += 1

    if (pad) {
      if (pad.buttons[GAMEPAD_DPAD_LEFT]?.pressed) turn -= 1
      if (pad.buttons[GAMEPAD_DPAD_RIGHT]?.pressed) turn += 1

      const lookX = pad.axes[2] ?? 0
      const lookY = pad.axes[3] ?? 0

      if (Math.abs(lookX) > STICK_DEADZONE) turn += lookX
      if (Math.abs(lookY) > STICK_DEADZONE) pitch += lookY
    }

    this.cameraYaw -= turn * CAMERA_TURN_SPEED * dt
    this.cameraPitch = clamp(
      this.cameraPitch + pitch * CAMERA_TURN_SPEED * 0.6 * dt,
      CAMERA_MIN_PITCH,
      CAMERA_MAX_PITCH,
    )
  }

  private focusDistance(enemy: Enemy) {
    return Math.hypot(enemy.x - this.px, enemy.z - this.pz)
  }

  private focusCandidates() {
    return this.enemies
      .filter((enemy) => !enemy.dying && this.focusDistance(enemy) <= FOCUS_RANGE)
      .sort((a, b) => this.focusDistance(a) - this.focusDistance(b))
  }

  /** Toggles focus on the closest nearby enemy, or back to free camera. */
  private toggleFocus() {
    if (this.focusTarget) {
      this.focusTarget = undefined
      return
    }

    this.focusTarget = this.focusCandidates()[0]
  }

  /** Cycles through nearby enemies in distance order; enters focus when needed. */
  private cycleFocus(direction: 1 | -1) {
    const candidates = this.focusCandidates()

    if (!candidates.length) {
      this.focusTarget = undefined
      return
    }

    if (!this.focusTarget) {
      this.focusTarget = candidates[0]
      return
    }

    const index = candidates.indexOf(this.focusTarget)

    if (index < 0) {
      this.focusTarget = candidates[0]
      return
    }

    this.focusTarget = candidates[(index + direction + candidates.length) % candidates.length]
  }

  /** Keeps the camera behind the player relative to the focused enemy. */
  private updateFocus(dt: number) {
    this.focusWheelCooldown = Math.max(0, this.focusWheelCooldown - dt)
    let target = this.focusTarget

    if (!target) {
      this.updateFocusMarker(undefined)
      return
    }

    if (target.dying || !this.enemies.includes(target) || this.focusDistance(target) > FOCUS_RANGE) {
      target = this.focusCandidates()[0]
      this.focusTarget = target

      if (!target) {
        this.updateFocusMarker(undefined)
        return
      }
    }

    const dx = target.x - this.px
    const dz = target.z - this.pz

    if (Math.hypot(dx, dz) > 0.001) {
      const desiredYaw = Math.atan2(-dx, -dz)
      const blend = 1 - Math.exp(-9 * dt)
      const delta = Math.atan2(Math.sin(desiredYaw - this.cameraYaw), Math.cos(desiredYaw - this.cameraYaw))
      this.cameraYaw += delta * blend
    }

    this.cameraPitch = THREE.MathUtils.lerp(this.cameraPitch, CAMERA_PITCH, 1 - Math.exp(-9 * dt))
    this.updateFocusMarker(target)
  }

  /** A small world-space dot above the focused enemy, always billboarded. */
  private updateFocusMarker(target: Enemy | undefined) {
    let marker = this.focusMarker

    if (!target) {
      if (marker) {
        marker.visible = false
      }

      return
    }

    if (!marker) {
      marker = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getFocusTexture(),
          transparent: true,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          fog: false,
        }),
      )
      marker.renderOrder = 60
      this.third.scene.add(marker)
      this.focusMarker = marker
    }

    marker.visible = true
    marker.position.set(target.x, target.y + target.height + 0.55, target.z)
    const scale = clamp(this.third.camera.position.distanceTo(marker.position) * 0.022, 0.14, 0.55)
    marker.scale.set(scale, scale, 1)
    marker.material.opacity = 0.82 + Math.sin(this.elapsed * 4) * 0.12
  }

  private disposeFocusMarker() {
    const marker = this.focusMarker

    if (!marker) {
      return
    }

    marker.removeFromParent()
    marker.material.dispose()
    this.focusMarker = undefined
  }

  private updateCamera() {
    if (!(this.third.camera instanceof THREE.PerspectiveCamera)) {
      return
    }

    const target = new THREE.Vector3(this.px, this.py + CAMERA_TARGET_HEIGHT, this.pz)
    const focus = this.focusTarget

    if (focus) {
      target.lerp(new THREE.Vector3(focus.x, focus.y + focus.height * 0.55, focus.z), 0.45)
    }

    const cos = Math.cos(this.cameraPitch)
    let cameraDistance = this.cameraDistance

    if (this.cameraPitch < 0) {
      const ground = this.testTerrain ? groundHeightAt(this.testTerrain, this.px, this.pz, this.py) : 1
      const availableHeight = Math.max(CAMERA_MIN_DISTANCE, target.y - ground - 0.2)
      cameraDistance = Math.min(cameraDistance, availableHeight / -Math.sin(this.cameraPitch))
    }

    const desired = new THREE.Vector3(
      target.x + Math.sin(this.cameraYaw) * cos * cameraDistance,
      target.y + Math.sin(this.cameraPitch) * cameraDistance,
      target.z + Math.cos(this.cameraYaw) * cos * cameraDistance,
    )

    const cameraBounds =
      this.arena?.outdoor && this.arenaCylinder
        ? this.arenaCylinder
        : this.level
          ? {
              minX: this.level.minX,
              maxX: this.level.maxX,
              minZ: this.level.minZ,
              maxZ: this.level.maxZ,
            }
          : undefined

    if (cameraBounds) {
      const bounded = clampCameraToBounds(
        desired.x,
        desired.z,
        cameraBounds,
        this.arena?.outdoor ? this.tileSize * 0.5 : this.tileSize,
      )
      desired.x = bounded.x
      desired.z = bounded.z
    }

    const groundAtCamera = this.testTerrain ? groundHeightAt(this.testTerrain, desired.x, desired.z, 1) : 1
    desired.y = Math.max(desired.y, groundAtCamera + 0.2)

    // If the camera itself ends up inside a wall, pull it in to the first hit.
    const centerHits = this.collectCellHits(target, desired)
    const cameraCell = this.cellAtPoint(desired)

    if (cameraCell && this.solid.has(cameraCell) && centerHits.length) {
      const direction = desired.clone().sub(target)
      const distance = direction.length()

      if (distance > 0.001) {
        direction.normalize()
        const stop = Math.max(0.7, centerHits[0].distance - 0.25)
        desired.copy(target).addScaledVector(direction, stop)
      }
    }

    this.third.camera.position.copy(desired)
    this.third.camera.lookAt(target)
  }

  /** Cells crossed by a segment, nearest first. */
  private collectCellHits(from: THREE.Vector3, to: THREE.Vector3) {
    const tile = this.tileSize
    const dx = to.x - from.x
    const dy = to.y - from.y
    const dz = to.z - from.z
    const length = Math.hypot(dx, dy, dz)

    if (length < 0.001) {
      return [] as Array<{ key: string; distance: number }>
    }

    let x = Math.floor(from.x / tile)
    let y = Math.floor(from.y / tile)
    let z = Math.floor(from.z / tile)
    const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0
    const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0
    const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0
    const tDeltaX = stepX === 0 ? Infinity : Math.abs(tile / dx)
    const tDeltaY = stepY === 0 ? Infinity : Math.abs(tile / dy)
    const tDeltaZ = stepZ === 0 ? Infinity : Math.abs(tile / dz)
    let tMaxX = stepX === 0 ? Infinity : (stepX > 0 ? (x + 1) * tile - from.x : from.x - x * tile) / Math.abs(dx)
    let tMaxY = stepY === 0 ? Infinity : (stepY > 0 ? (y + 1) * tile - from.y : from.y - y * tile) / Math.abs(dy)
    let tMaxZ = stepZ === 0 ? Infinity : (stepZ > 0 ? (z + 1) * tile - from.z : from.z - z * tile) / Math.abs(dz)
    const hits: Array<{ key: string; distance: number }> = []
    const seen = new Set<string>()

    for (let step = 0; step < 256; step += 1) {
      const t = Math.min(tMaxX, tMaxY, tMaxZ)

      if (t > 1) {
        break
      }

      if (tMaxX <= tMaxY && tMaxX <= tMaxZ) {
        x += stepX
        tMaxX += tDeltaX
      } else if (tMaxY <= tMaxZ) {
        y += stepY
        tMaxY += tDeltaY
      } else {
        z += stepZ
        tMaxZ += tDeltaZ
      }

      const key = cellKey(x, y, z)

      if (seen.has(key)) {
        continue
      }

      seen.add(key)

      if (this.solid.has(key)) {
        hits.push({ key, distance: t * length })
      }
    }

    return hits
  }

  private cellAtPoint(point: THREE.Vector3) {
    const tile = this.tileSize
    return cellKey(Math.floor(point.x / tile), Math.floor(point.y / tile), Math.floor(point.z / tile))
  }

  private toggleDebug() {
    this.debugEnabled = !this.debugEnabled
    this.debugOverlay ??= new DebugOverlay(this.third.scene)
    this.debugOverlay.setEnabled(this.debugEnabled)
    this.ui?.invalidate()
  }

  /** Immediate-mode wireframe view of hitboxes, collision cells and ranges. */
  private updateDebugOverlay() {
    const overlay = this.debugOverlay

    if (!overlay?.isEnabled) {
      return
    }

    overlay.begin()

    // Player capsule and facing/aim line.
    overlay.cylinder(this.px, this.pz, PLAYER_HALF_WIDTH, PLAYER_HEIGHT, this.py, '#5ee07a', 16)
    const eye = this.py + PLAYER_HEIGHT * 0.8
    overlay.line(
      this.px,
      eye,
      this.pz,
      this.px + Math.sin(this.facingAngle) * 3.5,
      eye,
      this.pz + Math.cos(this.facingAngle) * 3.5,
      '#7fe3c4',
    )

    // Enemy hurtboxes, facing and attack reach.
    for (const enemy of this.enemies) {
      const color = enemy.dying
        ? '#6b7280'
        : enemy.tier === 'boss'
          ? '#ff5a5a'
          : enemy.tier === 'elite'
            ? '#ffcf66'
            : '#ff8a80'
      overlay.cylinder(enemy.x, enemy.z, enemy.halfWidth, enemy.height, enemy.y, color)
      overlay.line(
        enemy.x,
        enemy.y + enemy.height * 0.55,
        enemy.z,
        enemy.x + enemy.dirX * 1.4,
        enemy.y + enemy.height * 0.55,
        enemy.z + enemy.dirZ * 1.4,
        color,
      )
      if (enemy.behavior === 'ranged') {
        if (Number.isFinite(enemy.attackRange)) {
          overlay.cylinder(enemy.x, enemy.z, enemy.attackRange, 0.03, enemy.y + 0.01, '#ffb86b', 20)
        }
      } else {
        overlay.cylinder(enemy.x, enemy.z, enemy.halfWidth + PLAYER_HALF_WIDTH, 0.03, enemy.y + 0.01, '#ffb86b', 20)
      }
    }

    // Prop hitboxes use the same scale as combat.
    for (const prop of this.props) {
      const center = this.propCenter(prop)
      const scale = prop.definition.hitboxScale ?? 1
      overlay.box(
        center.x,
        center.y,
        center.z,
        prop.definition.width * scale,
        prop.definition.height * scale,
        prop.definition.depth * scale,
        '#ffcf66',
      )
    }

    for (const pickup of this.pickups) {
      overlay.sphere(pickup.x, pickup.y + 0.45, pickup.z, 0.45, '#5aa9ff')
    }

    for (const projectile of this.projectiles) {
      const point = projectile.mesh.position
      overlay.sphere(
        point.x,
        point.y,
        point.z,
        Math.max(0.08, projectile.radius),
        projectile.hostile ? '#ff5a5a' : '#5ee07a',
      )
    }

    for (const hazard of this.fire.debugHazards()) {
      overlay.cylinder(hazard.x, hazard.z, hazard.radius, 1.4, hazard.y, '#ff7a1a', 16)
    }

    if (this.arenaCylinder) {
      const baseY = groundHeightAt(this.testTerrain, this.arenaCylinder.x, this.arenaCylinder.z, this.level?.minY ?? 0)
      overlay.cylinder(this.arenaCylinder.x, this.arenaCylinder.z, this.arenaCylinder.radius, 4, baseY, '#8b5cf6', 32)
    }

    if (this.exitDoor?.active) {
      overlay.cylinder(
        this.exitDoor.x,
        this.exitDoor.z,
        DOOR_INTERACT_RANGE,
        1.2,
        this.exitDoor.entity.position.y,
        '#ffd166',
        16,
      )
    }

    for (const ware of this.merchantWares) {
      overlay.cylinder(ware.x, ware.z, MERCHANT_INTERACT_RANGE, 1.2, ware.entity.position.y, '#ffd166', 16)
    }

    // Nearby solid cells are the invisible collision grid used by movement.
    const tile = this.tileSize
    const range = 26
    const playerCenterY = this.py + PLAYER_HEIGHT * 0.5

    for (const key of this.solid) {
      const [x, y, z] = key.split(',').map(Number)

      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        continue
      }

      const centerX = (x + 0.5) * tile
      const centerY = (y + 0.5) * tile
      const centerZ = (z + 0.5) * tile

      if (Math.hypot(centerX - this.px, centerZ - this.pz) > range || Math.abs(centerY - playerCenterY) > tile * 3) {
        continue
      }

      overlay.box(centerX, centerY, centerZ, tile * 0.96, tile * 0.96, tile * 0.96, '#3b82f6')
    }

    overlay.commit()
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  private attachInput() {
    const moveOverlayFocus = (event: KeyboardEvent, key: string) => {
      if (key === 'arrowup' || key === 'w') {
        event.preventDefault()
        this.ui?.moveFocus(0, -1)
        return true
      }

      if (key === 'arrowdown' || key === 's') {
        event.preventDefault()
        this.ui?.moveFocus(0, 1)
        return true
      }

      if (key === 'arrowleft' || key === 'a') {
        event.preventDefault()
        this.ui?.moveFocus(-1, 0)
        return true
      }

      if (key === 'arrowright' || key === 'd') {
        event.preventDefault()
        this.ui?.moveFocus(1, 0)
        return true
      }

      return false
    }

    const onKeyDown = (event: KeyboardEvent) => {
      audio.unlock()
      const key = event.key.toLowerCase()

      if (this.state === 'loading') {
        return
      }

      if (key === 'f3') {
        event.preventDefault()

        if (!event.repeat) {
          this.toggleDebug()
        }

        return
      }

      if (this.state === 'dead') {
        if (key === 'escape') {
          event.preventDefault()
          void this.returnToMenu()
        } else if (!event.repeat && key === 'r') {
          event.preventDefault()
          void this.retryRun()
        } else if (moveOverlayFocus(event, key)) {
          return
        } else if (!event.repeat && (key === 'enter' || key === ' ' || key === 'e' || key === 'f')) {
          event.preventDefault()
          this.ui?.activateFocus()
        }
        return
      }

      if (this.state === 'interstitial') {
        if (event.repeat) {
          return
        }

        if (key === '1' || key === '2' || key === '3') {
          event.preventDefault()
          this.chooseBoon(Number(key) - 1)
        } else if (key === 'arrowleft' || key === 'arrowup' || key === 'a' || key === 'w') {
          event.preventDefault()
          this.moveBoonSelection(-1)
        } else if (key === 'arrowright' || key === 'arrowdown' || key === 'd' || key === 's') {
          event.preventDefault()
          this.moveBoonSelection(1)
        } else if (key === 'enter' || key === 'e' || key === 'f' || key === ' ') {
          event.preventDefault()
          this.chooseBoon(this.selectedBoonIndex)
        } else if (key === 'escape') {
          event.preventDefault()
          void this.returnToMenu()
        }

        return
      }

      if (this.state === 'paused') {
        if (key === 'escape' || key === 'e') {
          event.preventDefault()
          this.resume()
        } else if (!event.repeat && key === 'r') {
          event.preventDefault()
          void this.retryRun()
        } else if (moveOverlayFocus(event, key)) {
          return
        } else if (!event.repeat && (key === 'enter' || key === ' ')) {
          event.preventDefault()
          this.ui?.activateFocus()
        }
        return
      }

      if (key === 'escape') {
        this.pause()
        return
      }

      if (key === 'q') {
        event.preventDefault()

        if (!event.repeat) {
          this.toggleFocus()
        }

        return
      }

      if (key === 'tab') {
        event.preventDefault()

        if (!event.repeat) {
          this.cycleFocus(event.shiftKey ? -1 : 1)
        }

        return
      }

      if (key === ' ') {
        event.preventDefault()
        if (!event.repeat && this.state === 'playing') {
          this.rollQueued = true
        }

        return
      }

      if (key === 'f') {
        event.preventDefault()

        if (!event.repeat && this.state === 'playing') {
          this.jumpQueued = true
        }

        return
      }

      if (key === 'e' || key === 'enter') {
        if (!event.repeat && this.state === 'playing') {
          this.interactQueued = true
        }

        return
      }

      this.keys.add(key)
    }

    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      this.keys.delete(key)
    }

    const onBlur = () => {
      this.keys.clear()
      this.grappleHeld = false
      this.grappleQueued = false
      this.clearGrapple()
    }

    let touchLookPointer: number | null = null
    let touchLookX = 0
    let touchLookY = 0

    // Mouse: click captures the pointer, mouse movement looks, left click
    // attacks and right click grapples. Wheel zooms.
    const onPointerDown = (event: PointerEvent) => {
      audio.unlock()

      if (event.pointerType !== 'mouse') {
        if (event.target !== this.third.renderer.domElement || touchLookPointer !== null) {
          return
        }

        touchLookPointer = event.pointerId
        touchLookX = event.clientX
        touchLookY = event.clientY

        try {
          this.third.renderer.domElement.setPointerCapture(event.pointerId)
        } catch {
          // Synthetic pointers have nothing to capture.
        }

        return
      }

      if (this.state !== 'playing' || event.target !== this.third.renderer.domElement) {
        return
      }

      if (this.ui?.isOverButton(event.clientX, event.clientY)) {
        return
      }

      if (event.button === 2) {
        event.preventDefault()
        this.requestPointerCapture()
        this.grappleHeld = true
        this.grappleQueued = true
        return
      }

      if (event.button !== 0) {
        return
      }

      this.requestPointerCapture()

      if (event.shiftKey) {
        this.strongAttackQueued = true
      } else {
        this.attackQueued = true
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') {
        if (event.pointerId === touchLookPointer) {
          this.cameraYaw -= (event.clientX - touchLookX) * 0.008
          this.cameraPitch = clamp(
            this.cameraPitch + (event.clientY - touchLookY) * 0.006,
            CAMERA_MIN_PITCH,
            CAMERA_MAX_PITCH,
          )
          touchLookX = event.clientX
          touchLookY = event.clientY
        }

        return
      }

      if (this.focusTarget || document.pointerLockElement !== this.third.renderer.domElement) {
        return
      }

      this.cameraYaw -= event.movementX * 0.0025
      this.cameraPitch = clamp(this.cameraPitch + event.movementY * 0.002, CAMERA_MIN_PITCH, CAMERA_MAX_PITCH)
    }

    const onPointerUp = (event: PointerEvent) => {
      if (event.button === 2 && this.grappleHeld) {
        this.grappleHeld = false
        this.grappleQueued = false
        this.clearGrapple()
      }

      if (event.pointerId === touchLookPointer) {
        touchLookPointer = null
      }
    }

    const onPointerLockChange = () => {
      this.ui?.invalidate()
    }

    const onWheel = (event: WheelEvent) => {
      if (this.ui?.isOverButton(event.clientX, event.clientY)) {
        return
      }

      event.preventDefault()

      if (this.focusTarget) {
        if (this.focusWheelCooldown <= 0 && event.deltaY !== 0) {
          this.focusWheelCooldown = 0.16
          this.cycleFocus(event.deltaY > 0 ? 1 : -1)
        }

        return
      }

      this.cameraDistance = clamp(this.cameraDistance + event.deltaY * 0.01, CAMERA_MIN_DISTANCE, CAMERA_MAX_DISTANCE)
    }

    const onContextMenu = (event: MouseEvent) => event.preventDefault()

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('contextmenu', onContextMenu)
    document.addEventListener('pointerlockchange', onPointerLockChange)

    this.deconstructor.add(() => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('contextmenu', onContextMenu)
      document.removeEventListener('pointerlockchange', onPointerLockChange)
      this.releasePointerLock()
      this.disposeFocusMarker()
      this.debugOverlay?.dispose()
    })
  }

  private isDown(...keys: string[]) {
    return keys.some((key) => this.keys.has(key))
  }

  /** Turns gamepad button presses into one-shot jump/attack inputs. */
  private pollGamepad() {
    const pad = firstGamepad()
    const jump = pad?.buttons[GAMEPAD_JUMP_BUTTON]?.pressed ?? false
    const dash = pad?.buttons[GAMEPAD_DASH_BUTTON]?.pressed ?? false
    const interact = pad?.buttons[GAMEPAD_INTERACT_BUTTON]?.pressed ?? false
    const attack = pad?.buttons[GAMEPAD_ATTACK_BUTTON]?.pressed ?? false
    const strongAttack = pad?.buttons[GAMEPAD_STRONG_ATTACK_BUTTON]?.pressed ?? false
    const start = pad?.buttons[GAMEPAD_START_BUTTON]?.pressed ?? false
    const focusPress = pad?.buttons[GAMEPAD_FOCUS_BUTTON]?.pressed ?? false

    if (jump && !this.padJumpPressed) this.jumpQueued = true
    if (dash && !this.padRollPressed) this.rollQueued = true
    if (interact && !this.padInteractPressed) this.interactQueued = true
    if (attack && !this.padAttackPressed) this.attackQueued = true
    if (strongAttack && !this.padStrongAttackPressed) this.strongAttackQueued = true
    if (start && !this.padStartPressed) this.pause()

    const focusStick = pad?.axes[2] ?? 0

    if (focusPress && !this.padFocusPressed) {
      this.toggleFocus()
      this.padFocusStickHeld = Math.abs(focusStick) > FOCUS_STICK_RELEASE
    }

    if (this.focusTarget) {
      if (Math.abs(focusStick) > FOCUS_STICK_THRESHOLD) {
        if (!this.padFocusStickHeld) {
          this.padFocusStickHeld = true
          this.cycleFocus(focusStick > 0 ? 1 : -1)
        }
      } else if (Math.abs(focusStick) < FOCUS_STICK_RELEASE) {
        this.padFocusStickHeld = false
      }
    } else {
      this.padFocusStickHeld = Math.abs(focusStick) > FOCUS_STICK_RELEASE
    }

    this.padJumpPressed = jump
    this.padRollPressed = dash
    this.padInteractPressed = interact
    this.padAttackPressed = attack
    this.padStrongAttackPressed = strongAttack
    this.padStartPressed = start
    this.padFocusPressed = focusPress
  }

  /** Pause/death menus: d-pad moves the highlight, A confirms, Start resumes. */
  private pollOverlayGamepad(paused: boolean) {
    const input = this.overlayGamepad.poll()

    if (paused && input.start) {
      this.resume()
      return
    }

    if (input.up) {
      this.ui?.moveFocus(0, -1)
    } else if (input.down) {
      this.ui?.moveFocus(0, 1)
    } else if (input.left) {
      this.ui?.moveFocus(-1, 0)
    } else if (input.right) {
      this.ui?.moveFocus(1, 0)
    }

    if (input.confirm || input.start) {
      this.ui?.activateFocus()
    }
  }

  /** Boon selection: d-pad moves the highlight, A/Y/RB/Start confirms. */
  private pollBoonGamepad() {
    const pad = firstGamepad()
    const previous =
      (pad?.buttons[GAMEPAD_DPAD_LEFT]?.pressed ?? false) || (pad?.buttons[GAMEPAD_DPAD_UP]?.pressed ?? false)
    const next =
      (pad?.buttons[GAMEPAD_DPAD_RIGHT]?.pressed ?? false) || (pad?.buttons[GAMEPAD_DPAD_DOWN]?.pressed ?? false)
    const confirm =
      (pad?.buttons[GAMEPAD_JUMP_BUTTON]?.pressed ?? false) ||
      (pad?.buttons[GAMEPAD_ACTION_BUTTON]?.pressed ?? false) ||
      (pad?.buttons[GAMEPAD_ATTACK_BUTTON]?.pressed ?? false) ||
      (pad?.buttons[GAMEPAD_START_BUTTON]?.pressed ?? false)

    if (previous && !this.padBoonLeftPressed) this.moveBoonSelection(-1)
    if (next && !this.padBoonRightPressed) this.moveBoonSelection(1)

    if (confirm && !this.padBoonConfirmPressed) {
      this.chooseBoon(this.selectedBoonIndex)
    }

    this.padBoonLeftPressed = previous
    this.padBoonRightPressed = next
    this.padBoonConfirmPressed = confirm
  }

  private pause() {
    if (this.state !== 'playing') {
      return
    }

    this.state = 'paused'
    this.pauseStatsVisible = false
    this.touch?.setEnabled(false)
    this.releasePointerLock()
    this.keys.clear()
    this.jumpQueued = false
    this.attackQueued = false
    this.vx = 0
    this.vz = 0
    this.ui?.invalidate()
    this.overlayGamepad.reset()
    this.ui?.focusFirst()
  }

  private resume() {
    if (this.state !== 'paused') {
      return
    }

    this.state = 'playing'
    this.touch?.setEnabled(true)
    this.ui?.clearFocus()
    this.ui?.invalidate()
  }

  private async retryRun() {
    startRun()
    audio.prepareMusic()
    await this.restartArena()
  }

  private async nextArena(recapturePointer = false) {
    this.state = 'loading'
    audio.pauseMusic()
    this.touch?.setEnabled(false)
    this.keys.clear()
    this.jumpQueued = false
    this.attackQueued = false
    this.strongAttackQueued = false
    this.rollQueued = false
    this.ui?.invalidate()
    await this.waitForPaint()

    const leavingMerchant = getCurrentArena().kind === 'merchant'
    advanceArena()

    // Each merchant stop is a chapter break, so swap to the other track once
    // the player steps through the door instead of looping one track all run.
    if (leavingMerchant) {
      audio.nextMusic()
    }

    await this.preloadArena()
    await this.restartArena(recapturePointer)
  }

  private moveBoonSelection(delta: number) {
    const count = this.boonChoices.length

    if (!count) {
      return
    }

    this.selectedBoonIndex = (this.selectedBoonIndex + delta + count) % count
    this.ui?.invalidate()
  }

  private chooseBoon(index: number) {
    if (this.state !== 'interstitial' || this.choosingBoon) {
      return
    }

    const id = this.boonChoices[index]

    if (!id) {
      return
    }

    this.choosingBoon = true
    const recapturePointer = document.pointerLockElement !== this.third.renderer.domElement

    // The boon click/keypress is still a user gesture here, so ask for pointer
    // lock before the scene restarts and keep it across the transition.
    if (recapturePointer) {
      this.requestPointerCapture()
    }

    selectBoon(id)
    audio.play('uiConfirm')
    void this.nextArena(recapturePointer)
  }

  private async restartArena(recapturePointer = false) {
    this.keepPointerLock = recapturePointer

    if (!recapturePointer) {
      this.releasePointerLock()
    }

    try {
      const restarted = new Promise<void>((resolve) => this.events.once('create', resolve))
      this.scene.restart()
      await restarted
    } finally {
      this.keepPointerLock = false
    }

    if (recapturePointer) {
      // Fallback for browsers that drop pointer lock while the scene restarts.
      this.requestPointerCapture()
    }
  }

  private async returnToMenu() {
    this.releasePointerLock()
    audio.stopMusic()
    this.scene.start('main-menu')
  }

  // ---------------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------------

  private drawButton(
    ctx: CanvasRenderingContext2D,
    button: UiButton,
    label: string,
    rect: { x: number; y: number; width: number; height: number },
    hovered: boolean,
    pressed: boolean,
    focused: boolean,
  ) {
    button.rect = rect
    roundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 8)
    ctx.fillStyle = pressed ? '#e39a4f' : hovered || focused ? '#ffd09c' : '#ffb86b'
    ctx.fill()

    if (focused) {
      ctx.lineWidth = 3
      ctx.strokeStyle = '#fff4e0'
      ctx.stroke()
    }

    ctx.fillStyle = '#1c120b'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `800 16px ${FONT}`
    ctx.fillText(label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 1)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }

  /**
   * Circular ammo gauge: the inner arc is current/max ammo, the green dot marks
   * the passive-reserve threshold, and the outer arc shows regen progress.
   */
  private drawAmmoGauge(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number) {
    const max = this.weapon.maxAmmo ?? 0

    if (max <= 0) {
      return
    }

    const ammo = Math.min(max, getRunAmmo())
    const regen = this.weapon.ammoRegen
    const target = regen ? Math.min(regen.min, max) : 0
    const unlimited = this.hasRunEffect('unlimited-ammo')
    const ratio = unlimited ? 1 : ammo / max
    const start = -Math.PI / 2

    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(8, 12, 18, 0.82)'
    ctx.lineWidth = 7
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(cx, cy, radius, start, start + Math.PI * 2 * ratio)
    ctx.strokeStyle = unlimited || ammo > target ? (this.weapon.color ?? '#8fd3ff') : '#ffd166'
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.stroke()

    if (target > 0) {
      const angle = start + Math.PI * 2 * (target / max)
      ctx.beginPath()
      ctx.arc(cx + Math.cos(angle) * (radius + 6), cy + Math.sin(angle) * (radius + 6), 2.5, 0, Math.PI * 2)
      ctx.fillStyle = '#5ee07a'
      ctx.fill()
    }

    if (!unlimited && regen && ammo < target) {
      const progress = clamp(this.ammoRegenTimer / Math.max(0.05, regen.secondsPerRound), 0, 1)
      ctx.beginPath()
      ctx.arc(cx, cy, radius + 6, start, start + Math.PI * 2 * progress)
      ctx.strokeStyle = '#5ee07a'
      ctx.lineWidth = 2
      ctx.stroke()
    }

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = unlimited || ammo <= target ? '#ffd166' : '#f5f7fb'
    ctx.font = `800 ${Math.round(radius * 0.9)}px ${FONT}`
    ctx.fillText(unlimited ? '∞' : `${ammo}`, cx, cy + 1)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.lineCap = 'butt'
  }

  private drawHud({ ctx, width, height, hoveredId, pressedId, focusedId }: UiFrame) {
    // Overlay buttons are only live while their overlay is shown.
    this.menuButton.rect = { x: 0, y: 0, width: 0, height: 0 }
    this.retryButton.rect = { x: 0, y: 0, width: 0, height: 0 }
    this.resumeButton.rect = { x: 0, y: 0, width: 0, height: 0 }
    this.pauseStatsButton.rect = { x: 0, y: 0, width: 0, height: 0 }
    for (const button of this.boonButtons) {
      button.rect = { x: 0, y: 0, width: 0, height: 0 }
    }

    if (this.state === 'loading') {
      this.drawLoading(ctx, width, height)
      return
    }

    if (this.state === 'dead') {
      this.drawDeath(ctx, width, height, hoveredId, pressedId, focusedId)
      return
    }

    if (this.state === 'paused') {
      this.drawPause(ctx, width, height, hoveredId, pressedId, focusedId)
      return
    }

    if (this.state === 'interstitial') {
      this.drawInterstitial(ctx, width, height, hoveredId, pressedId)
      return
    }

    const compact = width <= 640
    const pad = compact ? 16 : 28
    const arena = this.arena

    if (this.state === 'playing') {
      const x = width / 2
      const y = height / 2
      const color = this.grappleAnchor ? '#a8dcff' : this.grappleTarget ? '#7cffb2' : '#ffffff'
      ctx.save()
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.lineCap = 'round'
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)'
      ctx.shadowBlur = 4
      ctx.beginPath()
      ctx.moveTo(x - 11, y)
      ctx.lineTo(x - 4, y)
      ctx.moveTo(x + 4, y)
      ctx.lineTo(x + 11, y)
      ctx.moveTo(x, y - 11)
      ctx.lineTo(x, y - 4)
      ctx.moveTo(x, y + 4)
      ctx.lineTo(x, y + 11)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, y, 1.7, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)'
      ctx.font = `600 ${Math.round(clamp(width * 0.012, 11, 14))}px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.fillText(
        this.grappleAnchor
          ? 'REELING IN · RELEASE RIGHT CLICK TO DROP'
          : this.grappleTarget
            ? 'HOLD RIGHT CLICK TO SWING'
            : 'AIM AT A BRICK',
        x,
        y + 18,
      )
      ctx.restore()
    }

    if (this.damageFlash > 0) {
      ctx.fillStyle = `rgba(220, 40, 40, ${(this.damageFlash / DAMAGE_FLASH_TIME) * 0.18})`
      ctx.fillRect(0, 0, width, height)
    }

    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
    ctx.shadowBlur = 14
    ctx.shadowOffsetY = 2

    const titleSize = clamp(width * 0.02, 16, 24)
    ctx.fillStyle = '#f5f7fb'
    ctx.font = `800 ${titleSize}px ${FONT}`
    ctx.fillText(arena?.name ?? 'Arena', pad, pad)

    const hintSize = clamp(width * 0.012, 11, 14)
    ctx.fillStyle = 'rgba(226, 232, 240, 0.7)'
    ctx.font = `600 ${hintSize}px ${FONT}`
    ctx.fillText(`ARENA ${getArenaIndex() + 1}`, pad, pad + titleSize + 6)

    const barWidth = clamp(width * 0.22, 160, 260)
    const barHeight = 12
    const healthY = pad + titleSize + 6 + hintSize * 2.1
    const healthRatio = Math.max(0, this.health / this.maxHealth)

    ctx.fillStyle = 'rgba(8, 12, 18, 0.72)'
    ctx.fillRect(pad, healthY, barWidth, barHeight)
    ctx.fillStyle = healthRatio > 0.5 ? '#5ee07a' : healthRatio > 0.25 ? '#ffd166' : '#ff6b6b'
    ctx.fillRect(pad, healthY, barWidth * healthRatio, barHeight)
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)'
    ctx.lineWidth = 1
    ctx.strokeRect(pad + 0.5, healthY + 0.5, barWidth - 1, barHeight - 1)

    ctx.fillStyle = 'rgba(226, 232, 240, 0.8)'
    ctx.font = `700 ${hintSize}px ${FONT}`
    ctx.fillText(
      `HP ${this.health} / ${this.maxHealth}   ·   GOLD ${getRunGold()}   ·   ${this.weapon.name.toUpperCase()}`,
      pad,
      healthY + barHeight + 5,
    )

    const stamina = getRunStamina()
    const staminaRatio = Math.max(0, stamina / this.stats.maxStamina)
    const staminaY = healthY + barHeight + hintSize * 2
    ctx.fillStyle = 'rgba(8, 12, 18, 0.72)'
    ctx.fillRect(pad, staminaY, barWidth, 8)
    ctx.fillStyle = '#8fd3ff'
    ctx.fillRect(pad, staminaY, barWidth * staminaRatio, 8)

    if (this.weapon.kind === 'ranged' && (this.weapon.maxAmmo ?? 0) > 0) {
      const gaugeRadius = clamp(width * 0.018, 18, 24)
      const gaugeY = pad + gaugeRadius + (isTouchControlsEnabled() ? 30 : 8)
      this.drawAmmoGauge(ctx, width / 2, gaugeY, gaugeRadius)
    }

    ctx.textAlign = 'right'

    const boons = getRunBoons()
    if (boons.length) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.65)'
      ctx.font = `700 ${hintSize}px ${FONT}`
      ctx.fillText(boons.map((id) => BOONS[id].name.toUpperCase()).join('  ·  '), width - pad, pad + titleSize + 6)
    }

    const effects = getActiveEffects()
    if (effects.length) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.8)'
      ctx.font = `600 ${hintSize}px ${FONT}`
      const effectLabel = effects
        .map((effect) => {
          const definition = EFFECTS[effect.id]
          const name = definition?.name ?? effect.id
          return effect.remaining === undefined ? name : `${name} ${Math.ceil(effect.remaining)}s`
        })
        .join('  ·  ')
      ctx.fillText(effectLabel, width - pad, pad + titleSize + 6 + hintSize * 1.6)
    }

    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0

    if (this.channelTimer > 0) {
      const barWidth = clamp(width * 0.32, 240, 380)
      const barHeight = 14
      const barX = width / 2 - barWidth / 2
      const barY = height - pad - 68
      const progress = 1 - this.channelTimer / CHANNEL_DURATION

      ctx.fillStyle = 'rgba(8, 12, 18, 0.8)'
      ctx.fillRect(barX, barY, barWidth, barHeight)
      ctx.fillStyle = '#ffd166'
      ctx.fillRect(barX, barY, barWidth * progress, barHeight)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'
      ctx.lineWidth = 1
      ctx.strokeRect(barX + 0.5, barY + 0.5, barWidth - 1, barHeight - 1)
    }

    if (this.gatherTimer > 0) {
      const barWidth = clamp(width * 0.22, 160, 260)
      const barHeight = 10
      const barX = width / 2 - barWidth / 2
      const barY = height - pad - 44
      const progress = 1 - this.gatherTimer / GATHER_DURATION

      ctx.fillStyle = 'rgba(8, 12, 18, 0.8)'
      ctx.fillRect(barX, barY, barWidth, barHeight)
      ctx.fillStyle = '#ffd166'
      ctx.fillRect(barX, barY, barWidth * progress, barHeight)
    }

    if (this.debugEnabled) {
      ctx.textAlign = 'left'
      ctx.fillStyle = '#7fe3c4'
      ctx.font = `800 ${hintSize}px ${FONT}`
      ctx.fillText('DEBUG · F3', pad, height - pad)
    }

    this.drawInteractionPanel(ctx, width, height)
    ctx.textAlign = 'left'
  }

  private drawInteractionPanel(ctx: CanvasRenderingContext2D, width: number, height: number) {
    const ware = this.nearbyWare

    if (ware) {
      const offer = ware.offer
      const weapon = offer.kind === 'weapon' ? offer.weapon : undefined
      const armor = offer.kind === 'armor' ? offer.armor : undefined
      const name = weapon?.name ?? armor?.name ?? 'Wares'
      const level = weapon?.level ?? armor?.level ?? 1
      const color = weapon?.tierColor ?? armor?.tierColor ?? '#ffd166'
      const summary = weapon?.summary ?? armor?.summary ?? []
      const affordable = getRunGold() >= offer.price
      const panelWidth = clamp(width * 0.34, 280, 420)
      const panelHeight = clamp(height * 0.2, 104, 128)
      const x = (width - panelWidth) / 2
      const y = height - panelHeight - 18

      roundedRect(ctx, x, y, panelWidth, panelHeight, 10)
      ctx.fillStyle = 'rgba(8, 12, 18, 0.94)'
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = color
      ctx.stroke()
      ctx.fillStyle = color
      ctx.fillRect(x, y, 5, panelHeight)

      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      ctx.fillStyle = '#f5f7fb'
      ctx.font = `800 ${clamp(width * 0.018, 14, 18)}px ${FONT}`
      ctx.fillText(name, x + 16, y + 14)

      ctx.fillStyle = color
      ctx.font = `700 ${clamp(width * 0.012, 10, 12)}px ${FONT}`
      ctx.fillText(`${weapon ? 'WEAPON' : 'ARMOR'} · LV ${level}`, x + 16, y + 34)

      for (let pip = 0; pip < 5; pip += 1) {
        const pipX = x + panelWidth - 16 - (4 - pip) * 10
        const pipY = y + 20
        ctx.beginPath()
        ctx.arc(pipX, pipY, 3, 0, Math.PI * 2)
        ctx.fillStyle = pip < level ? color : 'rgba(226,232,240,0.16)'
        ctx.fill()
      }

      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)'
      ctx.font = `500 ${clamp(width * 0.013, 10, 13)}px ${FONT}`
      summary.slice(0, 2).forEach((line, index) => {
        ctx.fillText(line, x + 16, y + 54 + index * 16)
      })

      ctx.fillStyle = affordable ? '#ffd166' : '#ff8a80'
      ctx.font = `700 ${clamp(width * 0.013, 10, 13)}px ${FONT}`
      ctx.fillText(
        affordable ? 'E / USE — BUY' : `NEED ${offer.price - getRunGold()} MORE GOLD`,
        x + 16,
        y + panelHeight - 20,
      )
      ctx.textAlign = 'right'
      ctx.fillText(`${offer.price} G`, x + panelWidth - 16, y + panelHeight - 20)
      ctx.textAlign = 'left'
      return
    }

    if (this.nearExitDoor) {
      this.drawActionPrompt(
        ctx,
        width,
        height,
        this.exitDoor?.locked ? 'LOCKED — DEFEAT ALL ENEMIES' : 'E / USE — OPEN DOOR',
      )
    } else if (this.contextReward) {
      this.drawPickupPanel(ctx, width, height, this.contextReward)
    } else {
      const prop = this.nearbyContainer()

      if (prop) {
        this.drawActionPrompt(
          ctx,
          width,
          height,
          prop.definition.behavior === 'rack' ? 'E / USE — TAKE WEAPON' : 'E / USE — OPEN CHEST',
        )
      } else if (this.contextPickup) {
        this.drawActionPrompt(ctx, width, height, `E / USE — PICK UP ${this.contextPickup.label.toUpperCase()}`)
      } else if (this.contextCoinPile) {
        this.drawActionPrompt(ctx, width, height, 'E / USE — COLLECT COIN PILE')
      }
    }

    if (this.pickupNotice) {
      this.drawPickupNotice(ctx, width, height)
    }
  }

  private drawPickupNotice(ctx: CanvasRenderingContext2D, width: number, height: number) {
    const notice = this.pickupNotice

    if (!notice) {
      return
    }

    const panelWidth = clamp(width * 0.42, 300, 480)
    const panelHeight = 58 + notice.lines.length * 17 + 14
    const x = (width - panelWidth) / 2
    const y = clamp(height * 0.07, 18, 54)
    const fade = Math.min(1, notice.remaining / 0.65)

    ctx.save()
    ctx.globalAlpha = fade
    roundedRect(ctx, x, y, panelWidth, panelHeight, 10)
    ctx.fillStyle = 'rgba(8, 12, 18, 0.94)'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = notice.color
    ctx.stroke()
    ctx.fillStyle = notice.color
    ctx.fillRect(x, y, 5, panelHeight)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillStyle = notice.color
    ctx.font = `800 ${clamp(width * 0.018, 14, 18)}px ${FONT}`
    ctx.fillText(notice.label, x + 16, y + 14)

    ctx.fillStyle = 'rgba(226, 232, 240, 0.82)'
    ctx.font = `500 ${clamp(width * 0.013, 10, 13)}px ${FONT}`
    notice.lines.forEach((line, index) => {
      ctx.fillText(line, x + 16, y + 42 + index * 17)
    })

    ctx.restore()
  }

  private drawPickupPanel(ctx: CanvasRenderingContext2D, width: number, height: number, pickup: PickupInstance) {
    const counts = new Map<BoonId, number>()

    for (const id of pickup.boons ?? []) {
      counts.set(id, (counts.get(id) ?? 0) + 1)
    }

    const lines = counts.size
      ? [...counts].map(([id, count]) => `${BOONS[id].name}${count > 1 ? ` ×${count}` : ''} — ${BOONS[id].description}`)
      : [pickup.description]
    const panelWidth = clamp(width * 0.36, 280, 440)
    const panelHeight = 58 + Math.min(6, lines.length) * 16 + 24
    const x = (width - panelWidth) / 2
    const y = height - panelHeight - 18

    roundedRect(ctx, x, y, panelWidth, panelHeight, 10)
    ctx.fillStyle = 'rgba(8, 12, 18, 0.94)'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = pickup.color
    ctx.stroke()
    ctx.fillStyle = pickup.color
    ctx.fillRect(x, y, 5, panelHeight)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillStyle = '#f5f7fb'
    ctx.font = `800 ${clamp(width * 0.018, 14, 18)}px ${FONT}`
    ctx.fillText(pickup.label, x + 16, y + 14)

    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)'
    ctx.font = `500 ${clamp(width * 0.013, 10, 13)}px ${FONT}`
    lines.slice(0, 6).forEach((line, index) => {
      ctx.fillText(line, x + 16, y + 44 + index * 16)
    })

    ctx.fillStyle = pickup.color
    ctx.font = `700 ${clamp(width * 0.012, 10, 12)}px ${FONT}`
    const inRange = Math.hypot(this.px - pickup.x, this.pz - pickup.z) <= PICKUP_INTERACT_RANGE
    const footer =
      pickup.kind === 'weapon'
        ? inRange
          ? 'E / USE — TAKE WEAPON'
          : 'MOVE CLOSER TO SWAP'
        : inRange
          ? 'E / USE — PICK UP'
          : 'MOVE CLOSER TO PICK UP'
    ctx.fillText(footer, x + 16, y + panelHeight - 20)
    ctx.textAlign = 'left'
  }

  private drawActionPrompt(ctx: CanvasRenderingContext2D, width: number, height: number, label: string) {
    const promptWidth = clamp(width * 0.3, 220, 320)
    const promptHeight = 34
    const x = (width - promptWidth) / 2
    const y = height - promptHeight - 18

    roundedRect(ctx, x, y, promptWidth, promptHeight, 8)
    ctx.fillStyle = 'rgba(8, 12, 18, 0.9)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffd166'
    ctx.font = `700 13px ${FONT}`
    ctx.fillText(label, width / 2, y + promptHeight / 2 + 1)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }

  private drawLoading(ctx: CanvasRenderingContext2D, width: number, height: number) {
    ctx.fillStyle = '#080b10'
    ctx.fillRect(0, 0, width, height)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffb86b'
    ctx.font = `800 ${clamp(width * 0.05, 34, 64)}px ${FONT}`
    ctx.fillText('DESCENDING', width / 2, height * 0.42)
    ctx.fillStyle = 'rgba(226, 232, 240, 0.65)'
    ctx.font = `600 ${clamp(width * 0.015, 12, 16)}px ${FONT}`
    ctx.fillText('Preparing the next arena…', width / 2, height * 0.42 + clamp(width * 0.05, 34, 64) * 0.9)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }

  private drawDeath(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    hoveredId: string | null,
    pressedId: string | null,
    focusedId: string | null,
  ) {
    ctx.fillStyle = 'rgba(18, 5, 8, 0.84)'
    ctx.fillRect(0, 0, width, height)

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const titleSize = clamp(width * 0.06, 40, 84)
    ctx.fillStyle = '#ff6b6b'
    ctx.font = `800 ${titleSize}px ${FONT}`
    ctx.fillText('YOU DIED', width / 2, height * 0.33)

    const buttonWidth = clamp(width * 0.18, 150, 220)
    const buttonHeight = 52
    const gap = 14
    const left = width / 2 - (buttonWidth * 2 + gap) / 2
    const y = height * 0.55

    this.drawButton(
      ctx,
      this.retryButton,
      'RETRY RUN',
      { x: left, y, width: buttonWidth, height: buttonHeight },
      hoveredId === this.retryButton.id,
      pressedId === this.retryButton.id,
      focusedId === this.retryButton.id,
    )

    this.drawButton(
      ctx,
      this.menuButton,
      'MAIN MENU',
      { x: left + buttonWidth + gap, y, width: buttonWidth, height: buttonHeight },
      hoveredId === this.menuButton.id,
      pressedId === this.menuButton.id,
      focusedId === this.menuButton.id,
    )

    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }

  private drawPause(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    hoveredId: string | null,
    pressedId: string | null,
    focusedId: string | null,
  ) {
    ctx.fillStyle = 'rgba(6, 9, 13, 0.72)'
    ctx.fillRect(0, 0, width, height)

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const titleSize = clamp(width * 0.05, 30, 58)
    ctx.fillStyle = '#f5f7fb'
    ctx.font = `800 ${titleSize}px ${FONT}`
    ctx.fillText(this.pauseStatsVisible ? 'CHARACTER STATS' : 'PAUSED', width / 2, height * 0.11)

    if (this.pauseStatsVisible) {
      this.drawPauseStats(ctx, width, height)
    }

    const buttonWidth = Math.min(clamp(width * 0.29, 108, 210), width * 0.42)
    const buttonHeight = clamp(height * 0.095, 38, 52)
    const gap = 12
    const left = width / 2 - buttonWidth - gap / 2
    const y = height * (this.pauseStatsVisible ? 0.78 : 0.48)

    this.drawButton(
      ctx,
      this.resumeButton,
      'RESUME',
      { x: left, y, width: buttonWidth, height: buttonHeight },
      hoveredId === this.resumeButton.id,
      pressedId === this.resumeButton.id,
      focusedId === this.resumeButton.id,
    )

    this.drawButton(
      ctx,
      this.pauseStatsButton,
      this.pauseStatsVisible ? 'BACK' : 'STATS',
      { x: left + buttonWidth + gap, y, width: buttonWidth, height: buttonHeight },
      hoveredId === this.pauseStatsButton.id,
      pressedId === this.pauseStatsButton.id,
      focusedId === this.pauseStatsButton.id,
    )

    this.drawButton(
      ctx,
      this.retryButton,
      'RETRY RUN',
      { x: left, y: y + buttonHeight + gap, width: buttonWidth, height: buttonHeight },
      hoveredId === this.retryButton.id,
      pressedId === this.retryButton.id,
      focusedId === this.retryButton.id,
    )

    this.drawButton(
      ctx,
      this.menuButton,
      'MAIN MENU',
      { x: left + buttonWidth + gap, y: y + buttonHeight + gap, width: buttonWidth, height: buttonHeight },
      hoveredId === this.menuButton.id,
      pressedId === this.menuButton.id,
      focusedId === this.menuButton.id,
    )

    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }

  private drawPauseStats(ctx: CanvasRenderingContext2D, width: number, height: number) {
    const x = width * 0.09
    const y = height * 0.19
    const panelWidth = width * 0.82
    const panelHeight = height * 0.53
    const stats = getRunStats()
    const weapon = getRunWeapon()
    const armor = getRunArmor()
    const columnWidth = panelWidth * 0.46
    const leftX = x + 20
    const rightX = x + panelWidth * 0.53
    const rowHeight = Math.min(37, panelHeight / 6)
    const textSize = clamp(width * 0.018, 11, 16)

    ctx.fillStyle = 'rgba(9, 14, 22, 0.94)'
    ctx.fillRect(x, y, panelWidth, panelHeight)
    ctx.strokeStyle = 'rgba(143, 211, 255, 0.52)'
    ctx.lineWidth = 1
    ctx.strokeRect(x + 0.5, y + 0.5, panelWidth - 1, panelHeight - 1)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = `800 ${textSize}px ${FONT}`
    ctx.fillStyle = '#8fd3ff'
    ctx.fillText('ATTRIBUTES', leftX, y + 18)
    ctx.fillText('COMBAT & EQUIPMENT', rightX, y + 18)

    const leftStats = [
      ['VIGOR', `${stats.health} / ${stats.maxHealth}`, 'Health and survivability'],
      ['ENDURANCE', `${Math.round(getRunStamina())} / ${stats.maxStamina}`, 'Stamina for attacks and rolls'],
      ['STRENGTH', `${Math.round(stats.damage * weapon.damageMultiplier)} damage`, 'Melee power'],
      [
        'DEXTERITY',
        `×${(weapon.attackSpeedMultiplier * (1 + stats.attackSpeed)).toFixed(2)} / +${Math.round(stats.moveSpeed * 100)}%`,
        'Attack speed / movement speed',
      ],
      ['INTELLIGENCE', `+${Math.round(stats.elemental)} bonus damage`, 'Elemental and spell power'],
    ]
    const rightStats = [
      ['WEAPON', weapon.name, weapon.kind === 'ranged' ? 'Ranged attacks' : 'Close combat'],
      ['REACH', `${(weapon.reach * (1 + stats.area)).toFixed(1)} m`, 'Attack reach'],
      ['DEFENSE', `${Math.round(stats.damageAbsorption * 100)}% reduction`, armor?.name ?? 'Unarmored'],
      ['STAGGER', `×${(weapon.staggerPower * (1 + stats.stagger)).toFixed(2)}`, 'Impact on enemies'],
      ['KNOCKBACK', `×${(weapon.knockbackPower * (1 + stats.knockback)).toFixed(2)}`, 'Force on enemies'],
    ]

    const drawRows = (rows: string[][], rowX: number) => {
      rows.forEach(([label, value, hint], index) => {
        const rowY = y + 39 + rowHeight * index
        ctx.fillStyle = '#f5f7fb'
        ctx.font = `800 ${textSize}px ${FONT}`
        ctx.fillText(label, rowX, rowY)
        ctx.textAlign = 'right'
        ctx.fillStyle = '#ffd166'
        ctx.fillText(value, rowX + columnWidth - 12, rowY)
        ctx.textAlign = 'left'
        ctx.fillStyle = 'rgba(226, 232, 240, 0.58)'
        ctx.font = `500 ${Math.max(9, textSize - 2)}px ${FONT}`
        ctx.fillText(hint, rowX, rowY + 12)
      })
    }

    drawRows(leftStats, leftX)
    drawRows(rightStats, rightX)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }

  private drawInterstitial(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    hoveredId: string | null,
    pressedId: string | null,
  ) {
    ctx.fillStyle = 'rgba(6, 9, 13, 0.86)'
    ctx.fillRect(0, 0, width, height)

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const titleSize = clamp(width * 0.055, 38, 76)
    ctx.fillStyle = '#ffd166'
    ctx.font = `800 ${titleSize}px ${FONT}`
    ctx.fillText('ARENA CLEARED', width / 2, height * 0.2)

    const bodySize = clamp(width * 0.017, 15, 20)
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)'
    ctx.font = `500 ${bodySize}px ${FONT}`
    ctx.fillText(this.arena?.name ?? 'Arena', width / 2, height * 0.2 + titleSize * 0.95)

    ctx.fillStyle = 'rgba(226, 232, 240, 0.65)'
    ctx.font = `700 ${bodySize}px ${FONT}`
    ctx.fillText('CHOOSE A BOON', width / 2, height * 0.2 + titleSize * 0.95 + bodySize * 2.2)

    const pad = 36
    const cardWidth = (width - pad * 2 - 16 * 2) / 3
    const cardHeight = 118
    const gap = 16
    const startX = pad
    const startY = height * 0.38

    this.boonChoices.forEach((id, index) => {
      const button = this.boonButtons[index]
      const definition = BOONS[id]

      if (!button || !definition) {
        if (button) button.rect = { x: 0, y: 0, width: 0, height: 0 }
        return
      }

      const rect = {
        x: startX + index * (cardWidth + gap),
        y: startY,
        width: cardWidth,
        height: cardHeight,
      }
      button.rect = rect
      const active = hoveredId === button.id || pressedId === button.id || this.selectedBoonIndex === index
      roundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 10)
      ctx.fillStyle = active ? '#222a39' : '#151a24'
      ctx.fill()
      ctx.lineWidth = active ? 2.5 : 1.5
      ctx.strokeStyle = active ? definition.color : 'rgba(120, 132, 156, 0.35)'
      ctx.stroke()

      ctx.fillStyle = definition.color
      ctx.fillRect(rect.x, rect.y, 5, rect.height)

      ctx.textAlign = 'left'
      ctx.fillStyle = '#f5f7fb'
      ctx.font = `800 18px ${FONT}`
      ctx.fillText(definition.name, rect.x + 18, rect.y + 30)

      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)'
      ctx.font = `500 14px ${FONT}`
      ctx.fillText(definition.description, rect.x + 18, rect.y + 58)

      ctx.fillStyle = 'rgba(226, 232, 240, 0.4)'
      ctx.font = `700 12px ${FONT}`
      ctx.fillText(`${index + 1}`, rect.x + 18, rect.y + rect.height - 22)
      ctx.textAlign = 'center'
    })

    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }
}
