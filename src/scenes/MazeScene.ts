import { drawPanel, drawText, inset } from '@coverslide/enable3d-canvasui'
import { THREE } from '@enable3d/phaser-extension'
import { CanvasUi, canvasUiOptions, type UiButton, type UiFrame } from '../ui/CanvasUi'
import { generateMaze, openMazeGate, type Maze } from '../maze/generator'
import { CELL_SIZE, PLAYER_RADIUS, WALL_THICKNESS, movePlayer } from '../maze/movement'
import { PlayerBase } from '../entities/PlayerBase'
import { loadGLTF } from '../entities/loadGLTF'
import { getPlayerCharacter } from '../players/characters'
import { GameScene3D } from './GameScene3D'
import { hideLoading, showLoading } from '../ui/loading'
import { calculateFogCells } from '../maze/visibility'
import { MazeTouchControls } from '../input/MazeTouchControls'
import { createCaveSurface } from '../maze/caveSurface'

type Options = { rows: number; columns: number; blank: number; keys: number; fog: boolean }
const PITCH = CELL_SIZE
const GATE_HEIGHT = 6.7
const WALK_SPEED = 2.1
const RUN_SPEED = 4.2
const EXIT_COLOR = 0x5df0b5
const FOG_RADIUS = 7.5
const FOG_SOFTNESS = 2.5
const KEY_COLORS = [
  { name: 'RED', color: 0xf04450 },
  { name: 'YELLOW', color: 0xffd347 },
  { name: 'BLUE', color: 0x4b8cff },
  { name: 'GREEN', color: 0x54d68a },
  { name: 'PURPLE', color: 0xb77aff },
] as const
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

function initialTouchControls() {
  try {
    const saved = localStorage.getItem('maze-runner:touch-controls')
    if (saved !== null) return saved === 'true'
  } catch {
    // Fall back to device detection when browser storage is unavailable.
  }
  return window.matchMedia?.('(pointer: coarse)').matches ?? false
}

const options: Options & { touch: boolean } = {
  rows: 12,
  columns: 12,
  blank: 8,
  keys: 3,
  fog: true,
  touch: initialTouchControls(),
}

export class MazeMenuScene extends GameScene3D {
  private ui?: CanvasUi
  private readonly buttons: UiButton[] = []
  private startButton: UiButton = {
    id: 'start',
    rect: { x: 0, y: 0, width: 0, height: 0 },
    onClick: () => this.scene.start('maze'),
  }
  private addButton(id: string, callback: () => void): UiButton {
    const button: UiButton = {
      id,
      rect: { x: 0, y: 0, width: 0, height: 0 },
      onClick: () => {
        callback()
        this.ui?.invalidate()
      },
    }
    this.buttons.push(button)
    return button
  }
  private controls = [
    { label: 'ROWS', key: 'rows' as const, min: 5, max: 20, step: 1 },
    { label: 'COLUMNS', key: 'columns' as const, min: 5, max: 20, step: 1 },
    { label: 'WALLED OFF', key: 'blank' as const, min: 0, max: 30, step: 5 },
    { label: 'KEYS', key: 'keys' as const, min: 0, max: 5, step: 1 },
  ].map((control) => ({
    ...control,
    minus: this.addButton(`${control.key}-`, () => {
      options[control.key] = clamp(options[control.key] - control.step, control.min, control.max)
    }),
    plus: this.addButton(`${control.key}+`, () => {
      options[control.key] = clamp(options[control.key] + control.step, control.min, control.max)
    }),
  }))
  private fogButton = this.addButton('fog', () => {
    options.fog = !options.fog
  })
  private touchButton = this.addButton('touch', () => {
    options.touch = !options.touch
    try {
      localStorage.setItem('maze-runner:touch-controls', String(options.touch))
    } catch {
      // The in-memory preference remains active for this visit.
    }
  })

  constructor() {
    super({ key: 'menu' })
  }

  create() {
    this.third.scene.background = new THREE.Color(0x0b1118)
    this.third.scene.fog = new THREE.Fog(0x0b1118, 24, 80)
    this.third.lights.hemisphereLight({ skyColor: 0x9cbce0, groundColor: 0x132019, intensity: 1.8 })
    const light = this.third.lights.directionalLight({ color: 0xffd9a0, intensity: 2 })
    light.position.set(-4, 10, 5)
    this.third.camera.position.set(0, 11, 12)
    this.third.camera.lookAt(0, 0, 0)
    this.buttons.push(this.startButton)
    this.ui = new CanvasUi(this, (frame) => this.drawMenu(frame), this.buttons, canvasUiOptions())
    this.ui.focusFirst()
    hideLoading()
    const key = (event: KeyboardEvent) => {
      if (event.key === 'ArrowDown' || event.key.toLowerCase() === 's') this.ui?.moveFocus(0, 1)
      if (event.key === 'ArrowUp' || event.key.toLowerCase() === 'w') this.ui?.moveFocus(0, -1)
      if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') this.ui?.moveFocus(-1, 0)
      if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') this.ui?.moveFocus(1, 0)
      if (event.key === 'Enter' || event.key === ' ') this.ui?.activateFocus()
    }
    window.addEventListener('keydown', key)
    this.deconstructor.add(() => window.removeEventListener('keydown', key))
  }

  update() {
    this.ui?.update()
  }
  setSize(width: number, height: number) {
    super.setSize(width, height)
    this.ui?.resize()
  }

  private drawMenu(frame: UiFrame) {
    const { ctx, width, height } = frame
    const compact = width < 600
    const panelWidth = Math.min(520, width - 32)
    const left = (width - panelWidth) / 2
    const lineHeight = compact ? 48 : 58
    const top = Math.max(24, (height - (lineHeight * 8 + 150)) / 2)
    drawPanel(
      ctx,
      { x: left, y: top - 8, width: panelWidth, height: lineHeight * 8 + 144 },
      { fill: 'rgba(12,20,27,.94)', stroke: '#304452', radius: 18, lineWidth: 2 },
    )
    const title = inset({ x: left + 28, y: top + 8, width: panelWidth - 56, height: 58 }, { left: 0, right: 0 })
    drawText(ctx, 'MAZE RUNNER', title, {
      color: '#b9f2ce',
      font: `800 ${compact ? 31 : 42}px system-ui`,
      align: 'center',
    })
    drawText(
      ctx,
      'Recursive backtracker • find the exit',
      { x: left + 24, y: top + 66, width: panelWidth - 48, height: 32 },
      { color: '#a9bac1', font: '15px system-ui', align: 'center' },
    )
    const rowY = top + 116
    const rowGap = lineHeight
    this.controls.forEach((control, index) => {
      const y = rowY + index * rowGap
      drawText(
        ctx,
        control.label,
        { x: left + 26, y, width: panelWidth * 0.42, height: 38 },
        { color: '#e0e9e4', font: '700 15px system-ui' },
      )
      drawText(
        ctx,
        `${options[control.key]}${control.key === 'blank' ? '%' : ''}`,
        { x: left + panelWidth * 0.38, y, width: 74, height: 38 },
        { color: '#b9f2ce', font: '700 18px system-ui', align: 'center' },
      )
      this.drawControl(ctx, control.minus, '−', { x: left + panelWidth - 118, y: y - 6, width: 42, height: 40 }, frame)
      this.drawControl(ctx, control.plus, '+', { x: left + panelWidth - 66, y: y - 6, width: 42, height: 40 }, frame)
    })
    const fy = rowY + 4 * rowGap
    drawText(
      ctx,
      `FOG OF WAR  ${options.fog ? 'ON' : 'OFF'}`,
      { x: left + 26, y: fy, width: panelWidth - 52, height: 38 },
      { color: options.fog ? '#9debd4' : '#aab3b9', font: '700 15px system-ui' },
    )
    this.drawControl(
      ctx,
      this.fogButton,
      'TOGGLE',
      { x: left + panelWidth - 118, y: fy - 6, width: 94, height: 40 },
      frame,
    )
    const ty = fy + rowGap
    drawText(
      ctx,
      `TOUCH CONTROLS  ${options.touch ? 'ON' : 'OFF'}`,
      { x: left + 26, y: ty, width: panelWidth - 52, height: 38 },
      { color: options.touch ? '#9debd4' : '#aab3b9', font: '700 15px system-ui' },
    )
    this.drawControl(
      ctx,
      this.touchButton,
      'TOGGLE',
      { x: left + panelWidth - 118, y: ty - 6, width: 94, height: 40 },
      frame,
    )
    this.drawControl(
      ctx,
      this.startButton,
      'ENTER THE MAZE',
      { x: left + 26, y: ty + rowGap + 4, width: panelWidth - 52, height: 50 },
      frame,
      true,
    )
    drawText(
      ctx,
      'WASD / arrows / left stick • Run by default • Shift to walk',
      { x: left + 20, y: ty + rowGap + 62, width: panelWidth - 40, height: 24 },
      { color: '#91a1a8', font: '12px system-ui', align: 'center' },
    )
  }

  private drawControl(
    ctx: CanvasRenderingContext2D,
    button: UiButton,
    label: string,
    rect: UiButton['rect'],
    frame: UiFrame,
    primary = false,
  ) {
    button.rect = rect
    const active = frame.hoveredId === button.id || frame.focusedId === button.id
    drawPanel(ctx, rect, {
      fill: frame.pressedId === button.id ? '#32795f' : active ? '#3d8568' : primary ? '#286b55' : '#25343d',
      stroke: active ? '#d5ffe5' : '#48616c',
      radius: 9,
      lineWidth: 2,
    })
    drawText(ctx, label, rect, { color: '#f2fff6', font: '700 15px system-ui', align: 'center' })
  }
}

type WallEntry = { cell: number; object: THREE.Mesh }
type Treasure = { id: number; cell: number; object: THREE.Group }

function addCaveFog(
  material: THREE.MeshStandardMaterial,
  center: THREE.Vector3,
  texture: THREE.DataTexture,
  columns: number,
  rows: number,
) {
  const enabled = { value: 1 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMazeFogCenter = { value: center }
    shader.uniforms.uMazeFogColor = { value: new THREE.Color(0x071017) }
    shader.uniforms.uMazeExploredColor = { value: new THREE.Color(0x39464a) }
    shader.uniforms.uMazeFogRadius = { value: FOG_RADIUS }
    shader.uniforms.uMazeFogSoftness = { value: FOG_SOFTNESS }
    shader.uniforms.uMazeVisibilityMap = { value: texture }
    shader.uniforms.uMazeGridSize = { value: new THREE.Vector2(columns, rows) }
    shader.uniforms.uMazeFogEnabled = enabled
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMazeWorldPosition;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMazeWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vMazeWorldPosition;\nuniform vec3 uMazeFogCenter;\nuniform vec3 uMazeFogColor;\nuniform vec3 uMazeExploredColor;\nuniform float uMazeFogRadius;\nuniform float uMazeFogSoftness;\nuniform sampler2D uMazeVisibilityMap;\nuniform vec2 uMazeGridSize;\nuniform float uMazeFogEnabled;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (uMazeFogEnabled > 0.5) {
  vec2 mazeCell = floor((vMazeWorldPosition.xz + ${CELL_SIZE.toFixed(1)} * 0.5) / ${CELL_SIZE.toFixed(1)});
  vec2 mazeUv = (clamp(mazeCell, vec2(0.0), uMazeGridSize - 1.0) + 0.5) / uMazeGridSize;
  vec2 mazeState = texture2D(uMazeVisibilityMap, mazeUv).rg;
  float mazeDistance = distance(vMazeWorldPosition.xz, uMazeFogCenter.xz);
  float mazeRadial = 1.0 - smoothstep(uMazeFogRadius - uMazeFogSoftness, uMazeFogRadius + uMazeFogSoftness, mazeDistance);
  vec3 mazeMemoryColor = mix(uMazeFogColor, uMazeExploredColor, mazeState.g);
  diffuseColor.rgb = mix(mazeMemoryColor, diffuseColor.rgb, mazeState.r * mazeRadial);
}`,
      )
  }
  material.customProgramCacheKey = () => 'maze-runner-cave-visibility-v1'
  return { enabled }
}

function addRadialFog(material: THREE.MeshStandardMaterial, center: THREE.Vector3) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMazeFogCenter = { value: center }
    shader.uniforms.uMazeFogColor = { value: new THREE.Color(0x071017) }
    shader.uniforms.uMazeFogRadius = { value: FOG_RADIUS }
    shader.uniforms.uMazeFogSoftness = { value: FOG_SOFTNESS }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMazeWorldPosition;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMazeWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vMazeWorldPosition;\nuniform vec3 uMazeFogCenter;\nuniform vec3 uMazeFogColor;\nuniform float uMazeFogRadius;\nuniform float uMazeFogSoftness;',
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nfloat mazeFogDistance = distance(vMazeWorldPosition.xz, uMazeFogCenter.xz);\nfloat mazeFogVisibility = 1.0 - smoothstep(uMazeFogRadius - uMazeFogSoftness, uMazeFogRadius + uMazeFogSoftness, mazeFogDistance);\ndiffuseColor.rgb = mix(uMazeFogColor, diffuseColor.rgb, mazeFogVisibility);',
      )
  }
  material.customProgramCacheKey = () => 'maze-runner-radial-fog-v1'
}

export class MazeRunScene extends GameScene3D {
  private maze!: Maze
  private player?: PlayerBase
  private exitLadder?: THREE.Group
  private ui?: CanvasUi
  private readonly walls: WallEntry[] = []
  private readonly floors: WallEntry[] = []
  private readonly markers: WallEntry[] = []
  private readonly treasures: Treasure[] = []
  private readonly exploredCells = new Set<number>()
  private caveMesh?: THREE.Mesh
  private caveVisibility?: THREE.DataTexture
  private caveVisibilityData?: Uint8Array
  private caveFogState?: { enabled: { value: number } }
  private readonly gateMeshes = new Map<number, THREE.Mesh>()
  private readonly collectedKeys = new Set<number>()
  private readonly fogCenter = new THREE.Vector3()
  private remaining = 0
  private currentCell = 0
  private movementMode: 'idle' | 'walk' | 'run' = 'idle'
  private readonly cameraOffset = new THREE.Vector3(0, 5.2, 7)
  private fogRefreshElapsed = 0
  private elapsedSeconds = 0
  private statusMessage = ''
  private statusTimer = 0
  private completed = false
  private gamepadInteractPressed = false
  private moveKey?: (event: KeyboardEvent) => void
  private touch?: MazeTouchControls

  constructor() {
    super({ key: 'maze' })
  }

  async create() {
    showLoading('Building the maze…')
    this.walls.length = 0
    this.floors.length = 0
    this.markers.length = 0
    this.treasures.length = 0
    this.gateMeshes.clear()
    this.collectedKeys.clear()
    this.exploredCells.clear()
    this.fogRefreshElapsed = 0
    this.elapsedSeconds = 0
    this.statusTimer = 0
    this.completed = false
    this.gamepadInteractPressed = false
    this.touch?.dispose()
    this.touch = undefined
    this.maze = generateMaze(options.rows, options.columns, options.blank, Math.random, options.keys)
    this.remaining = this.maze.keys.length
    this.currentCell = this.maze.start
    this.third.scene.background = new THREE.Color(0x071017)
    this.third.scene.fog = null
    this.third.lights.hemisphereLight({ skyColor: 0xa5d5e8, groundColor: 0x10221a, intensity: 1.6 })
    const lamp = this.third.lights.directionalLight({ color: 0xffe0ae, intensity: 2.4 })
    lamp.position.set(-4, 12, 6)
    const camera = this.third.camera
    camera.position.copy(this.cameraOffset)
    camera.lookAt(0, 0.8, 0)

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x87938a,
      emissive: 0x111612,
      roughness: 0.94,
      side: THREE.DoubleSide,
    })
    const exploredFloorMat = new THREE.MeshStandardMaterial({ color: 0x39464a, roughness: 1 })
    const exploredWallMat = new THREE.MeshStandardMaterial({ color: 0x505a5d, roughness: 1 })
    const exploredTreasureMat = new THREE.MeshStandardMaterial({ color: 0x77766a, roughness: 1 })
    const exploredGateMat = new THREE.MeshStandardMaterial({ color: 0x505a5d, roughness: 1 })
    this.caveVisibilityData = new Uint8Array(this.maze.cells.length * 4)
    this.caveVisibility = new THREE.DataTexture(
      this.caveVisibilityData,
      this.maze.columns,
      this.maze.rows,
      THREE.RGBAFormat,
    )
    this.caveVisibility.magFilter = THREE.NearestFilter
    this.caveVisibility.minFilter = THREE.NearestFilter
    this.caveVisibility.generateMipmaps = false
    this.caveVisibility.needsUpdate = true
    this.caveFogState = addCaveFog(wallMat, this.fogCenter, this.caveVisibility, this.maze.columns, this.maze.rows)
    this.caveMesh = createCaveSurface(this.maze, wallMat)
    this.caveMesh.userData.baseMaterial = wallMat
    this.third.scene.add(this.caveMesh)
    this.third.scene.userData.mazeExploredMaterials = {
      floor: exploredFloorMat,
      wall: exploredWallMat,
      treasure: exploredTreasureMat,
      gate: exploredGateMat,
    }
    for (const gate of this.maze.gates) this.createGate(gate)
    const exitCell = this.maze.cells[this.maze.exit]!
    const exitPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: EXIT_COLOR, emissive: 0x126342, metalness: 0.25, roughness: 0.5 }),
    )
    exitPad.position.set(exitCell.column * PITCH, 0.04, exitCell.row * PITCH)
    exitPad.userData.baseMaterial = exitPad.material
    this.third.scene.add(exitPad)
    this.markers.push({ cell: this.maze.exit, object: exitPad })
    for (const key of this.maze.keys) this.createKey(key.id, key.cell)
    this.ui = new CanvasUi(this, (frame) => this.drawHud(frame), [], canvasUiOptions())
    this.moveKey = (event) => {
      if (event.key === 'Escape' || (event.key === 'Enter' && this.completed)) this.scene.start('menu')
      else if (event.key.toLowerCase() === 'e') this.tryOpenNearbyGate()
    }
    window.addEventListener('keydown', this.moveKey)
    this.deconstructor.add(() => this.moveKey && window.removeEventListener('keydown', this.moveKey))
    const [player, ladderAsset] = await Promise.all([
      PlayerBase.loadCharacter(this, getPlayerCharacter('male')),
      loadGLTF('./assets/exit/ladder.glb'),
    ])
    player.groundOnOrigin(1.6)
    const startCell = this.maze.cells[this.maze.start]!
    player.position.set(startCell.column * PITCH, 0, startCell.row * PITCH)
    player.addToScene()
    player.playIdle()
    this.player = player
    if (options.touch) {
      this.touch = new MazeTouchControls(
        this,
        () => this.tryOpenNearbyGate(),
        () => this.scene.start('menu'),
      )
    }
    const ladder = ladderAsset.scene.clone(true)
    ladder.scale.setScalar(1.8)
    ladder.position.set(exitCell.column * PITCH, 0.1, exitCell.row * PITCH)
    ladder.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = true
        node.receiveShadow = true
        const originals = Array.isArray(node.material) ? node.material : [node.material]
        const originalsCopy = originals.map((material) => material)
        const dimmed = originals.map((material) => {
          const clone = material.clone()
          if ('color' in clone && clone.color instanceof THREE.Color) clone.color.setHex(0x5f6b70)
          return clone
        })
        node.userData.baseMaterials = originalsCopy
        node.userData.exploredMaterials = dimmed
        node.material = Array.isArray(node.material) ? dimmed : dimmed[0]!
      }
    })
    this.third.scene.add(ladder)
    this.exitLadder = ladder
    this.deconstructor.add(() => player.removeFromScene())
    this.movementMode = 'idle'
    this.fogCenter.copy(player.position)
    this.statusMessage = ''
    this.collectKeyAtCurrentCell()
    this.refreshVisibility()
    camera.position.copy(player.position).add(this.cameraOffset)
    camera.lookAt(player.position.x, 0.8, player.position.z)
    hideLoading()
  }

  setSize(width: number, height: number) {
    super.setSize(width, height)
    this.ui?.resize()
  }
  update(_time: number, delta: number) {
    this.ui?.update()
    const player = this.player
    if (!player) return

    const previousSecond = Math.floor(this.elapsedSeconds)
    if (!this.completed) this.elapsedSeconds += delta / 1000
    if (Math.floor(this.elapsedSeconds) !== previousSecond) this.ui?.invalidate()
    if (this.statusTimer > 0) {
      this.statusTimer = Math.max(0, this.statusTimer - delta / 1000)
      if (this.statusTimer === 0) this.ui?.invalidate()
    }

    const keys = this.input.keyboard
    const pad = navigator.getGamepads?.().find((gamepad) => gamepad?.connected)
    const interactPressed = pad?.buttons[0]?.pressed ?? false
    if (interactPressed && !this.gamepadInteractPressed) this.tryOpenNearbyGate()
    this.gamepadInteractPressed = interactPressed
    let inputX =
      Number(Boolean(keys?.addKey('RIGHT')?.isDown || keys?.addKey('D')?.isDown)) -
      Number(Boolean(keys?.addKey('LEFT')?.isDown || keys?.addKey('A')?.isDown))
    let inputZ =
      Number(Boolean(keys?.addKey('DOWN')?.isDown || keys?.addKey('S')?.isDown)) -
      Number(Boolean(keys?.addKey('UP')?.isDown || keys?.addKey('W')?.isDown))
    const keyboardActive = inputX !== 0 || inputZ !== 0
    if (!keyboardActive) {
      inputX = pad?.axes[0] ?? 0
      inputZ = pad?.axes[1] ?? 0
    }
    if (!keyboardActive && Math.hypot(inputX, inputZ) < 0.18 && this.touch) {
      inputX = this.touch.moveX
      inputZ = this.touch.moveY
    }
    const magnitude = Math.hypot(inputX, inputZ)
    const deadZone = 0.18
    if (!this.completed && magnitude > deadZone) {
      const strength = keyboardActive ? 1 : Math.min(1, (magnitude - deadZone) / (1 - deadZone))
      const directionX = inputX / magnitude
      const directionZ = inputZ / magnitude
      const walk = Boolean(keys?.addKey('SHIFT')?.isDown)
      const speed = walk ? WALK_SPEED : RUN_SPEED
      const moved = movePlayer(
        this.maze,
        { x: player.position.x, z: player.position.z },
        {
          x: directionX * strength * speed * Math.min(delta / 1000, 0.05),
          z: directionZ * strength * speed * Math.min(delta / 1000, 0.05),
        },
        PLAYER_RADIUS,
        WALL_THICKNESS,
      )
      player.position.set(moved.position.x, player.position.y, moved.position.z)
      this.fogCenter.copy(player.position)
      player.facePoint(moved.position.x + directionX, moved.position.z + directionZ)
      this.setMovementMode(walk ? 'walk' : 'run')
      if (moved.cell !== this.currentCell) {
        this.currentCell = moved.cell
        this.collectKeyAtCurrentCell()
        this.refreshVisibility()
        if (
          this.currentCell === this.maze.exit &&
          this.remaining === 0 &&
          this.maze.gates.every((gate) => gate.opened)
        ) {
          this.completed = true
          this.setMovementMode('idle')
          this.statusMessage = `ESCAPED IN ${this.formatTime(this.elapsedSeconds)} · PRESS ENTER`
          this.ui?.invalidate()
        }
      }
    } else {
      this.setMovementMode('idle')
    }

    this.fogRefreshElapsed += delta
    if (options.fog && this.fogRefreshElapsed >= 100) {
      this.fogRefreshElapsed = 0
      this.refreshVisibility()
    }

    const targetCamera = player.position.clone().add(this.cameraOffset)
    const follow = 1 - Math.exp(-Math.min(delta, 100) / 140)
    this.third.camera.position.lerp(targetCamera, follow)
    this.third.camera.lookAt(player.position.x, 0.8, player.position.z)
  }

  private setMovementMode(mode: 'idle' | 'walk' | 'run') {
    if (!this.player || this.movementMode === mode) return
    this.movementMode = mode
    if (mode === 'walk') this.player.playWalk()
    else if (mode === 'run') this.player.playRun()
    else this.player.playIdle()
  }

  private collectKeyAtCurrentCell() {
    const key = this.treasures.findIndex((item) => item.cell === this.currentCell)
    if (key < 0) return
    const item = this.treasures[key]!
    item.object.visible = false
    this.collectedKeys.add(item.id)
    this.treasures.splice(key, 1)
    this.remaining--
    this.setStatusMessage(`${KEY_COLORS[item.id - 1]!.name} KEY FOUND`)
    this.ui?.invalidate()
  }

  private createKey(id: number, cellIndex: number) {
    const cell = this.maze.cells[cellIndex]!
    const color = KEY_COLORS[id - 1]!
    const material = new THREE.MeshStandardMaterial({
      color: color.color,
      emissive: color.color,
      emissiveIntensity: 0.24,
      metalness: 0.55,
      roughness: 0.35,
    })
    const object = new THREE.Group()
    const head = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.055, 8, 14), material)
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.075, 0.075), material)
    shaft.position.x = 0.28
    const toothA = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.15, 0.075), material)
    toothA.position.set(0.43, -0.08, 0)
    const toothB = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.075), material)
    toothB.position.set(0.25, -0.06, 0)
    object.add(head, shaft, toothA, toothB)
    object.position.set(cell.column * PITCH, 0.62, cell.row * PITCH)
    object.userData.keyId = id
    object.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = true
        node.userData.baseMaterials = [material]
      }
    })
    this.third.scene.add(object)
    this.treasures.push({ id, cell: cellIndex, object })
  }

  private createGate(gate: Maze['gates'][number]) {
    const cell = this.maze.cells[gate.from]!
    const edge = [
      { direction: 'north' as const, dx: 0, dz: -1 },
      { direction: 'east' as const, dx: 1, dz: 0 },
      { direction: 'south' as const, dx: 0, dz: 1 },
      { direction: 'west' as const, dx: -1, dz: 0 },
    ].find((candidate) => candidate.direction === gate.direction)!
    const horizontalOpening = gate.direction === 'north' || gate.direction === 'south'
    const color = KEY_COLORS[gate.keyId - 1]!.color
    const material = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.2,
      metalness: 0.5,
      roughness: 0.4,
    })
    if (options.fog) addRadialFog(material, this.fogCenter)
    const geometry = horizontalOpening
      ? new THREE.BoxGeometry(gate.openingWidth, GATE_HEIGHT, WALL_THICKNESS * 1.2)
      : new THREE.BoxGeometry(WALL_THICKNESS * 1.2, GATE_HEIGHT, gate.openingWidth)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(
      cell.column * PITCH + (edge.dx * PITCH) / 2,
      GATE_HEIGHT / 2,
      cell.row * PITCH + (edge.dz * PITCH) / 2,
    )
    mesh.userData.baseMaterial = material
    mesh.userData.isGate = true
    this.third.scene.add(mesh)
    this.gateMeshes.set(gate.id, mesh)
    this.markers.push({ cell: gate.from, object: mesh })
  }

  private setStatusMessage(message: string) {
    this.statusMessage = message
    this.statusTimer = 2.5
  }

  private nearbyGatePrompt() {
    const player = this.player
    if (!player) return ''
    const gate = this.maze.gates.find((candidate) => {
      if (candidate.opened || (this.currentCell !== candidate.from && this.currentCell !== candidate.to)) return false
      const cell = this.maze.cells[candidate.from]!
      const edge = [
        { direction: 'north' as const, dx: 0, dz: -1 },
        { direction: 'east' as const, dx: 1, dz: 0 },
        { direction: 'south' as const, dx: 0, dz: 1 },
        { direction: 'west' as const, dx: -1, dz: 0 },
      ].find((candidateEdge) => candidateEdge.direction === candidate.direction)!
      const x = cell.column * PITCH + (edge.dx * PITCH) / 2
      const z = cell.row * PITCH + (edge.dz * PITCH) / 2
      return Math.hypot(player.position.x - x, player.position.z - z) <= PITCH * 0.68
    })
    if (!gate) return ''
    const color = KEY_COLORS[gate.keyId - 1]!.name
    return this.collectedKeys.has(gate.keyId) ? `E: UNLOCK ${color} GATE` : `${color} KEY REQUIRED`
  }

  private tryOpenNearbyGate() {
    const player = this.player
    if (!player) return
    const gate = this.maze.gates.find((candidate) => {
      if (candidate.opened || (this.currentCell !== candidate.from && this.currentCell !== candidate.to)) return false
      const cell = this.maze.cells[candidate.from]!
      const edge = [
        { direction: 'north' as const, dx: 0, dz: -1 },
        { direction: 'east' as const, dx: 1, dz: 0 },
        { direction: 'south' as const, dx: 0, dz: 1 },
        { direction: 'west' as const, dx: -1, dz: 0 },
      ].find((candidateEdge) => candidateEdge.direction === candidate.direction)!
      const x = cell.column * PITCH + (edge.dx * PITCH) / 2
      const z = cell.row * PITCH + (edge.dz * PITCH) / 2
      return Math.hypot(player.position.x - x, player.position.z - z) <= PITCH * 0.68
    })
    if (!gate || !this.collectedKeys.has(gate.keyId)) {
      const prompt = this.nearbyGatePrompt()
      this.setStatusMessage(prompt || 'NO LOCKED GATE NEARBY')
      this.ui?.invalidate()
      return
    }
    if (!openMazeGate(this.maze, gate.id)) return
    const mesh = this.gateMeshes.get(gate.id)
    if (mesh) mesh.visible = false
    this.setStatusMessage(`${KEY_COLORS[gate.keyId - 1]!.name} GATE OPEN`)
    this.refreshVisibility()
    this.ui?.invalidate()
  }

  private formatTime(seconds: number) {
    const minutes = Math.floor(seconds / 60)
    const remainder = seconds - minutes * 60
    return `${String(minutes).padStart(2, '0')}:${remainder.toFixed(1).padStart(4, '0')}`
  }

  private refreshVisibility() {
    if (!options.fog) {
      if (this.caveFogState) this.caveFogState.enabled.value = 0
      if (this.caveMesh) this.caveMesh.visible = true
      for (const entry of [...this.walls, ...this.floors]) entry.object.visible = true
      for (const entry of this.markers) entry.object.visible = true
      for (const entry of [...this.walls, ...this.floors, ...this.markers]) {
        entry.object.material = entry.object.userData.baseMaterial as THREE.Material
      }
      this.treasures.forEach((item) => {
        item.object.visible = true
        item.object.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            const base = node.userData.baseMaterials as THREE.Material[]
            node.material = Array.isArray(node.material) ? base : base[0]!
          }
        })
      })
      if (this.exitLadder) this.exitLadder.visible = true
      return
    }
    const fog = calculateFogCells(
      this.maze,
      this.currentCell,
      { x: this.fogCenter.x, z: this.fogCenter.z },
      FOG_RADIUS,
      FOG_SOFTNESS,
    )
    for (const cell of fog.newlyExplored) this.exploredCells.add(cell)
    if (this.caveFogState && this.caveVisibility && this.caveVisibilityData) {
      this.caveFogState.enabled.value = 1
      if (this.caveMesh) this.caveMesh.visible = true
      this.maze.cells.forEach((_, index) => {
        const visible = fog.visible.has(index)
        const explored = visible || this.exploredCells.has(index)
        const pixel = index * 4
        this.caveVisibilityData![pixel] = visible ? 255 : 0
        this.caveVisibilityData![pixel + 1] = explored ? 255 : 0
        this.caveVisibilityData![pixel + 2] = 0
        this.caveVisibilityData![pixel + 3] = 255
      })
      this.caveVisibility.needsUpdate = true
    }
    const exploredMaterials = this.third.scene.userData.mazeExploredMaterials as {
      floor: THREE.Material
      wall: THREE.Material
      treasure: THREE.Material
      gate: THREE.Material
    }
    for (const entry of this.floors) {
      const isVisible = fog.visible.has(entry.cell)
      entry.object.visible = isVisible || this.exploredCells.has(entry.cell)
      entry.object.material = isVisible
        ? (entry.object.userData.baseMaterial as THREE.Material)
        : exploredMaterials.floor
    }
    for (const entry of this.walls) {
      const isVisible = fog.visible.has(entry.cell)
      entry.object.visible = isVisible || this.exploredCells.has(entry.cell)
      entry.object.material = isVisible
        ? (entry.object.userData.baseMaterial as THREE.Material)
        : exploredMaterials.wall
    }
    for (const entry of this.markers) {
      const isVisible = fog.visible.has(entry.cell)
      entry.object.visible = isVisible || this.exploredCells.has(entry.cell)
      entry.object.material = isVisible
        ? (entry.object.userData.baseMaterial as THREE.Material)
        : entry.object.userData.isGate
          ? exploredMaterials.gate
          : exploredMaterials.wall
    }
    this.treasures.forEach((item) => {
      const isVisible = fog.visible.has(item.cell)
      item.object.visible = isVisible || this.exploredCells.has(item.cell)
      item.object.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return
        const base = node.userData.baseMaterials as THREE.Material[]
        node.material = isVisible ? (Array.isArray(node.material) ? base : base[0]!) : exploredMaterials.treasure
      })
    })
    if (this.exitLadder) {
      const isVisible = fog.visible.has(this.maze.exit)
      this.exitLadder.visible = isVisible || this.exploredCells.has(this.maze.exit)
      this.exitLadder.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return
        const base = node.userData.baseMaterials as THREE.Material[]
        const dimmed = node.userData.exploredMaterials as THREE.Material[]
        const materials = isVisible ? base : dimmed
        node.material = Array.isArray(node.material) ? materials : materials[0]!
      })
    }
  }

  private drawHud(frame: UiFrame) {
    const { ctx, width } = frame
    drawPanel(
      ctx,
      { x: 14, y: 14, width: Math.min(620, width - 28), height: 68 },
      { fill: 'rgba(7,16,23,.78)', stroke: '#426257', radius: 10 },
    )
    drawText(
      ctx,
      `TIME ${this.formatTime(this.elapsedSeconds)}   •   KEYS ${this.remaining}/${this.maze.keys.length}   •   ${this.movementMode.toUpperCase()}`,
      { x: 28, y: 21, width: Math.min(590, width - 56), height: 26 },
      { color: '#ddf8e6', font: '700 13px system-ui' },
    )
    const inventory = KEY_COLORS.filter((_, index) => this.collectedKeys.has(index + 1)).map((color) => color.name)
    drawText(
      ctx,
      this.completed
        ? this.statusMessage
        : this.statusTimer > 0
          ? this.statusMessage
          : this.nearbyGatePrompt() || `CARRIED: ${inventory.join(', ') || 'NONE'}   •   E OPEN GATE   •   ESC MENU`,
      { x: 28, y: 43, width: Math.min(590, width - 56), height: 24 },
      { color: this.completed ? '#b9f2ce' : '#aab9bb', font: '12px system-ui' },
    )
  }
}
