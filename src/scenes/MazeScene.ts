import { drawPanel, drawText } from '@coverslide/enable3d-canvasui'
import { THREE } from '@enable3d/phaser-extension'
import { CanvasUi, canvasUiOptions, type UiButton, type UiFrame } from '../ui/CanvasUi'
import { createCaveFootprint, getCavePrismBounds, type CaveFootprint } from '../maze/caveMap'
import { generateMaze, openMazeGate, type Maze } from '../maze/generator'
import { CELL_SIZE, PLAYER_RADIUS } from '../maze/movement'
import { moveCavePlayer } from '../maze/caveMovement'
import { ModelEntity } from '../entities/ModelEntity'
import { PlayerBase } from '../entities/PlayerBase'
import { getPlayerCharacter } from '../players/characters'
import { GameScene3D } from './GameScene3D'
import { hideLoading, showLoading } from '../ui/loading'
import { MazeTouchControls } from '../input/MazeTouchControls'
import { CAVE_FLOOR_HEIGHT, CAVE_WALL_TOP, caveSolidDistance } from '../maze/caveGeometry'
import { createCaveNoise } from '../maze/caveNoise'
import { createCaveSurface } from '../maze/caveSurface'
import { segmentIntersectsSolid, XRayOverlay } from '../maze/xray'

type Options = { rows: number; columns: number; blank: number; keys: number; touch: boolean }
const WALK_SPEED = 2.1
const RUN_SPEED = 4.2
const CAMERA_WALL_CLEARANCE = 3.5
const GATE_COLORS = [0xf04450, 0xffd347, 0x4b8cff, 0x54d68a, 0xb77aff]
const XRAY_REFRESH_MS = 120
const PLAYER_XRAY_COLOR = 0x49e9ff
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

type XRayTarget = { root: THREE.Object3D; overlay: XRayOverlay; height: number }

function fitAndGround(object: THREE.Object3D, width: number, height: number, depth: number) {
  const initialBounds = new THREE.Box3().setFromObject(object)
  const initialSize = initialBounds.getSize(new THREE.Vector3())
  object.scale.set(width / initialSize.x, height / initialSize.y, depth / initialSize.z)
  object.updateMatrixWorld(true)
  const scaledBounds = new THREE.Box3().setFromObject(object)
  const center = scaledBounds.getCenter(new THREE.Vector3())
  object.position.x -= center.x
  object.position.y -= scaledBounds.min.y
  object.position.z -= center.z
  object.updateMatrixWorld(true)
}

function tintModel(object: THREE.Object3D, color: number) {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    const originals = Array.isArray(child.material) ? child.material : [child.material]
    const tinted = originals.map((material) => {
      const clone = material.clone()
      if ('color' in clone && clone.color instanceof THREE.Color) clone.color.set(color)
      return clone
    })
    child.material = Array.isArray(child.material) ? tinted : tinted[0]!
  })
}

function cloneModelMaterials(object: THREE.Object3D) {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    child.material = Array.isArray(child.material)
      ? child.material.map((material) => material.clone())
      : child.material.clone()
  })
}

function disposeModelMaterials(object: THREE.Object3D) {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    const materials = Array.isArray(child.material) ? child.material : [child.material]
    for (const material of materials) material.dispose()
  })
}

function initialTouchControls() {
  try {
    const saved = localStorage.getItem('maze-runner:touch-controls')
    if (saved !== null) return saved === 'true'
  } catch {
    // Fall back to device detection when browser storage is unavailable.
  }
  return window.matchMedia?.('(pointer: coarse)').matches ?? false
}

const options: Options = { rows: 12, columns: 12, blank: 8, keys: 3, touch: initialTouchControls() }

export class MazeMenuScene extends GameScene3D {
  private ui?: CanvasUi
  private readonly buttons: UiButton[] = []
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
  private startButton = this.addButton('start', () => this.scene.start('maze'))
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
    const panelHeight = compact ? 520 : 560
    const top = Math.max(16, (height - panelHeight) / 2)
    const rowHeight = compact ? 38 : 44
    const firstRowY = top + 132
    drawPanel(
      ctx,
      { x: left, y: top, width: panelWidth, height: panelHeight },
      {
        fill: 'rgba(12,20,27,.94)',
        stroke: '#304452',
        radius: 18,
        lineWidth: 2,
      },
    )
    drawText(
      ctx,
      'CAVE RUNNER',
      { x: left + 24, y: top + 26, width: panelWidth - 48, height: 58 },
      {
        color: '#b9f2ce',
        font: `800 ${compact ? 31 : 42}px system-ui`,
        align: 'center',
      },
    )
    drawText(
      ctx,
      'Recursive-backtracker maze carved into bumpy cave rock',
      { x: left + 20, y: top + 72, width: panelWidth - 40, height: 26 },
      {
        color: '#a9bac1',
        font: '15px system-ui',
        align: 'center',
      },
    )
    drawText(
      ctx,
      'Rounded passages • solid floor • open sky',
      { x: left + 20, y: top + 98, width: panelWidth - 40, height: 22 },
      {
        color: '#91a1a8',
        font: '13px system-ui',
        align: 'center',
      },
    )
    this.controls.forEach((control, index) => {
      const y = firstRowY + index * rowHeight
      drawText(
        ctx,
        control.label,
        { x: left + 26, y, width: panelWidth * 0.42, height: 34 },
        {
          color: '#e0e9e4',
          font: '700 14px system-ui',
        },
      )
      drawText(
        ctx,
        `${options[control.key]}${control.key === 'blank' ? '%' : ''}`,
        {
          x: left + panelWidth * 0.38,
          y,
          width: 74,
          height: 34,
        },
        { color: '#b9f2ce', font: '700 17px system-ui', align: 'center' },
      )
      this.drawControl(ctx, control.minus, '−', { x: left + panelWidth - 118, y: y - 4, width: 42, height: 36 }, frame)
      this.drawControl(ctx, control.plus, '+', { x: left + panelWidth - 66, y: y - 4, width: 42, height: 36 }, frame)
    })
    const touchY = firstRowY + 4 * rowHeight
    drawText(
      ctx,
      `TOUCH CONTROLS  ${options.touch ? 'ON' : 'OFF'}`,
      { x: left + 26, y: touchY, width: panelWidth - 160, height: 36 },
      {
        color: options.touch ? '#9debd4' : '#aab3b9',
        font: '700 15px system-ui',
      },
    )
    this.drawControl(
      ctx,
      this.touchButton,
      'TOGGLE',
      { x: left + panelWidth - 118, y: touchY - 2, width: 94, height: 36 },
      frame,
    )
    this.drawControl(
      ctx,
      this.startButton,
      'CARVE A MAZE',
      { x: left + 26, y: touchY + rowHeight, width: panelWidth - 52, height: 48 },
      frame,
      true,
    )
    drawText(
      ctx,
      'WASD / arrows / left stick • Run by default • Shift to walk',
      { x: left + 20, y: touchY + rowHeight + 54, width: panelWidth - 40, height: 22 },
      {
        color: '#91a1a8',
        font: '12px system-ui',
        align: 'center',
      },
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

export class MazeRunScene extends GameScene3D {
  private maze!: Maze
  private caveFootprint!: CaveFootprint
  private caveBounds!: ReturnType<typeof getCavePrismBounds>
  private player?: PlayerBase
  private ui?: CanvasUi
  private caveMesh?: THREE.Mesh
  private readonly gateMeshes = new Map<number, THREE.Group>()
  private readonly keyMeshes = new Map<number, THREE.Group>()
  private readonly collectedKeys = new Set<number>()
  private readonly xrayTargets: XRayTarget[] = []
  private readonly caveNoise = createCaveNoise()
  private currentCell = 0
  private movementMode: 'idle' | 'walk' | 'run' = 'idle'
  // Keep the camera above every wall cap so it cannot cross rock or look up
  // through the character from underneath.
  private readonly cameraOffset = new THREE.Vector3(1.5, CAVE_WALL_TOP - CAVE_FLOOR_HEIGHT + CAMERA_WALL_CLEARANCE, 6.5)
  private touch?: MazeTouchControls
  private remainingKeys = 0
  private elapsedSeconds = 0
  private completed = false
  private gamepadInteractPressed = false
  private statusMessage = ''
  private statusTimer = 0
  private xrayRefreshElapsed = 0

  constructor() {
    super({ key: 'maze' })
  }

  async create() {
    showLoading('Carving the cave…')
    const [keyTemplate, doorTemplate, lockTemplate] = await Promise.all([
      ModelEntity.loadTemplate('./assets/maze/key.glb'),
      ModelEntity.loadTemplate('./assets/maze/door-round.glb'),
      ModelEntity.loadTemplate('./assets/maze/padlock.glb'),
    ])
    this.touch?.dispose()
    this.touch = undefined
    for (const target of this.xrayTargets) target.overlay.dispose()
    this.xrayTargets.length = 0
    this.gateMeshes.clear()
    this.keyMeshes.clear()
    this.collectedKeys.clear()
    this.elapsedSeconds = 0
    this.statusTimer = 0
    this.xrayRefreshElapsed = 0
    this.completed = false
    this.gamepadInteractPressed = false
    this.maze = generateMaze(options.rows, options.columns, options.blank, Math.random, options.keys)
    this.caveFootprint = createCaveFootprint(this.maze)
    this.caveBounds = getCavePrismBounds(this.maze)
    this.currentCell = this.maze.start
    this.remainingKeys = this.maze.keys.length
    this.third.scene.background = new THREE.Color(0x071017)
    this.third.scene.fog = null
    const camera = this.third.camera
    camera.position.copy(this.cameraOffset)
    camera.lookAt(0, 0.8, 0)
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      side: THREE.DoubleSide,
    })
    this.caveMesh = createCaveSurface(this.maze, wallMat)
    this.third.scene.add(this.caveMesh)
    await Promise.all([
      ...this.maze.gates.map((gate) => this.createGate(gate, doorTemplate.scene, lockTemplate.scene)),
      ...this.maze.keys.map((key) => this.createKey(key.id, key.cell, keyTemplate.scene)),
    ])
    this.createExitMarker()
    this.ui = new CanvasUi(this, (frame) => this.drawHud(frame), [], canvasUiOptions())
    const moveKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || (event.key === 'Enter' && this.completed)) this.scene.start('menu')
      else if (event.key.toLowerCase() === 'e') this.tryOpenNearbyGate()
    }
    window.addEventListener('keydown', moveKey)
    this.deconstructor.add(() => window.removeEventListener('keydown', moveKey))
    const player = await PlayerBase.loadCharacter(this, getPlayerCharacter('male'))
    player.groundOnOrigin(1.6)
    const startCell = this.maze.cells[this.maze.start]!
    player.position.set(startCell.column * CELL_SIZE, CAVE_FLOOR_HEIGHT, startCell.row * CELL_SIZE)
    const playerLight = new THREE.PointLight(0xffffff, 28, 24, 2)
    playerLight.position.set(0, 2.15, -0.9)
    playerLight.castShadow = false
    player.container.add(playerLight)
    player.addToScene()
    player.facePoint(player.position.x, player.position.z - 1)
    player.playIdle()
    this.player = player
    const playerXRay = this.addXRayTarget(player.container, PLAYER_XRAY_COLOR, 1.1)
    if (options.touch)
      this.touch = new MazeTouchControls(
        this,
        () => this.tryOpenNearbyGate(),
        () => this.scene.start('menu'),
      )
    this.deconstructor.add(() => {
      playerXRay.dispose()
      player.removeFromScene()
    })
    this.movementMode = 'idle'
    this.statusMessage = ''
    this.collectKeyAtCurrentCell()
    camera.position.copy(player.position).add(this.cameraOffset)
    camera.lookAt(player.position.x, player.position.y + 0.9, player.position.z)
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
    const elapsed = delta / 1000
    for (const [id, key] of this.keyMeshes) {
      key.rotation.y += elapsed * 1.7
      key.position.y = key.userData.baseY + Math.sin(this.elapsedSeconds * 2.4 + id) * 0.08
    }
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
    if (!this.completed && magnitude > 0.18) {
      const strength = keyboardActive ? 1 : Math.min(1, (magnitude - 0.18) / 0.82)
      const directionX = inputX / magnitude
      const directionZ = inputZ / magnitude
      const walk = Boolean(keys?.addKey('SHIFT')?.isDown)
      const speed = walk ? WALK_SPEED : RUN_SPEED
      const stepX = directionX * strength * speed * Math.min(delta / 1000, 0.05)
      const stepZ = directionZ * strength * speed * Math.min(delta / 1000, 0.05)
      const moved = moveCavePlayer(
        this.maze,
        this.caveFootprint,
        { x: player.position.x, z: player.position.z },
        { x: stepX, z: stepZ },
        PLAYER_RADIUS,
      )
      player.position.set(moved.position.x, player.position.y, moved.position.z)
      player.facePoint(moved.position.x + directionX, moved.position.z + directionZ)
      this.setMovementMode(walk ? 'walk' : 'run')
      if (moved.cell !== this.currentCell) {
        this.currentCell = moved.cell
        this.collectKeyAtCurrentCell()
        if (
          this.currentCell === this.maze.exit &&
          this.remainingKeys === 0 &&
          this.maze.gates.every((gate) => gate.opened)
        ) {
          this.completed = true
          this.setMovementMode('idle')
          this.statusMessage = `ESCAPED IN ${this.formatTime(this.elapsedSeconds)} · PRESS ENTER`
          this.ui?.invalidate()
        }
      }
    } else this.setMovementMode('idle')
    const targetCamera = player.position.clone().add(this.cameraOffset)
    const follow = 1 - Math.exp(-Math.min(delta, 100) / 140)
    this.third.camera.position.lerp(targetCamera, follow)
    this.third.camera.lookAt(player.position.x, player.position.y + 0.9, player.position.z)
    this.xrayRefreshElapsed += delta
    if (this.xrayRefreshElapsed >= XRAY_REFRESH_MS) {
      this.xrayRefreshElapsed = 0
      this.refreshXRayTargets()
    }
  }

  private setMovementMode(mode: 'idle' | 'walk' | 'run') {
    if (!this.player || this.movementMode === mode) return
    this.movementMode = mode
    if (mode === 'walk') this.player.playWalk()
    else if (mode === 'run') this.player.playRun()
    else this.player.playIdle()
  }

  private addXRayTarget(root: THREE.Object3D, color: number, height: number) {
    const overlay = new XRayOverlay(root, color)
    this.xrayTargets.push({ root, overlay, height })
    return overlay
  }

  private refreshXRayTargets() {
    const cameraPosition = this.third.camera.getWorldPosition(new THREE.Vector3())
    const targetPosition = new THREE.Vector3()
    for (const target of this.xrayTargets) {
      target.root.updateWorldMatrix(true, false)
      target.root.getWorldPosition(targetPosition)
      targetPosition.y += target.height
      const occluded = segmentIntersectsSolid(cameraPosition, targetPosition, (point) =>
        caveSolidDistance(point, this.caveFootprint, this.caveBounds, this.caveNoise(point)),
      )
      target.overlay.setVisible(occluded)
    }
  }

  private createKey(id: number, cellIndex: number, template: THREE.Object3D) {
    const cell = this.maze.cells[cellIndex]!
    const color = GATE_COLORS[id - 1] ?? 0xffffff
    const key = new THREE.Group()
    const model = template.clone(true)
    model.rotation.x = Math.PI / 2
    fitAndGround(model, 0.32, 0.8, 0.14)
    tintModel(model, color)
    key.add(model)
    key.position.set(cell.column * CELL_SIZE, CAVE_FLOOR_HEIGHT + 0.18, cell.row * CELL_SIZE)
    key.userData.baseY = key.position.y
    this.third.scene.add(key)
    this.keyMeshes.set(id, key)
    const xray = this.addXRayTarget(key, color, 0.4)
    this.deconstructor.add(() => {
      xray.dispose()
      this.third.scene.remove(key)
      disposeModelMaterials(key)
    })
  }

  private createGate(gate: Maze['gates'][number], doorTemplate: THREE.Object3D, lockTemplate: THREE.Object3D) {
    const cell = this.maze.cells[gate.from]!
    const offset = {
      north: { x: 0, z: -0.5 },
      east: { x: 0.5, z: 0 },
      south: { x: 0, z: 0.5 },
      west: { x: -0.5, z: 0 },
    }[gate.direction]
    const acrossX = gate.direction === 'north' || gate.direction === 'south'
    const color = GATE_COLORS[gate.keyId - 1] ?? 0xffffff
    const gateModel = new THREE.Group()
    const door = doorTemplate.clone(true)
    cloneModelMaterials(door)
    fitAndGround(door, Math.min(gate.openingWidth * 0.9, 2.9), 2.45, 0.55)
    gateModel.add(door)
    const lock = lockTemplate.clone(true)
    fitAndGround(lock, 0.62, 0.68, 0.2)
    tintModel(lock, color)
    const lockSide = gate.direction === 'north' || gate.direction === 'west' ? 1 : -1
    lock.position.set(0, 1.12, lockSide * 0.34)
    gateModel.add(lock)
    gateModel.rotation.y = acrossX ? Math.PI / 2 : 0
    gateModel.position.set((cell.column + offset.x) * CELL_SIZE, CAVE_FLOOR_HEIGHT, (cell.row + offset.z) * CELL_SIZE)
    this.third.scene.add(gateModel)
    this.gateMeshes.set(gate.id, gateModel)
    const xray = this.addXRayTarget(gateModel, color, 1.1)
    this.deconstructor.add(() => {
      xray.dispose()
      this.third.scene.remove(gateModel)
      disposeModelMaterials(gateModel)
    })
  }

  private createExitMarker() {
    const cell = this.maze.cells[this.maze.exit]!
    const marker = new THREE.Mesh(
      new THREE.TorusGeometry(0.8, 0.12, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0x5df0b5 }),
    )
    marker.rotation.x = -Math.PI / 2
    marker.position.set(cell.column * CELL_SIZE, CAVE_FLOOR_HEIGHT + 0.08, cell.row * CELL_SIZE)
    this.third.scene.add(marker)
  }

  private collectKeyAtCurrentCell() {
    const key = this.maze.keys.find((candidate) => candidate.cell === this.currentCell)
    if (!key || this.collectedKeys.has(key.id)) return
    this.collectedKeys.add(key.id)
    const mesh = this.keyMeshes.get(key.id)
    if (mesh) mesh.visible = false
    this.remainingKeys--
    this.setStatusMessage(`${this.keyColorName(key.id)} KEY FOUND`)
  }

  private keyColorName(keyId: number) {
    return ['RED', 'YELLOW', 'BLUE', 'GREEN', 'PURPLE'][keyId - 1] ?? 'UNKNOWN'
  }

  private gatePosition(gate: Maze['gates'][number]) {
    const cell = this.maze.cells[gate.from]!
    const offset = {
      north: { x: 0, z: -0.5 },
      east: { x: 0.5, z: 0 },
      south: { x: 0, z: 0.5 },
      west: { x: -0.5, z: 0 },
    }[gate.direction]
    return { x: (cell.column + offset.x) * CELL_SIZE, z: (cell.row + offset.z) * CELL_SIZE }
  }

  private nearbyGate() {
    const player = this.player
    if (!player) return undefined
    return this.maze.gates.find((gate) => {
      if (gate.opened || (this.currentCell !== gate.from && this.currentCell !== gate.to)) return false
      const position = this.gatePosition(gate)
      return Math.hypot(player.position.x - position.x, player.position.z - position.z) <= CELL_SIZE * 0.68
    })
  }

  private gatePrompt() {
    const gate = this.nearbyGate()
    if (!gate) return ''
    return this.collectedKeys.has(gate.keyId)
      ? `E / OPEN: UNLOCK ${this.keyColorName(gate.keyId)} GATE`
      : `${this.keyColorName(gate.keyId)} KEY REQUIRED`
  }

  private tryOpenNearbyGate() {
    const gate = this.nearbyGate()
    if (!gate || !this.collectedKeys.has(gate.keyId)) {
      this.setStatusMessage(this.gatePrompt() || 'NO LOCKED GATE NEARBY')
      return
    }
    if (!openMazeGate(this.maze, gate.id)) return
    const mesh = this.gateMeshes.get(gate.id)
    if (mesh) mesh.visible = false
    this.setStatusMessage(`${this.keyColorName(gate.keyId)} GATE OPEN`)
  }

  private setStatusMessage(message: string) {
    this.statusMessage = message
    this.statusTimer = 2.5
    this.ui?.invalidate()
  }

  private formatTime(seconds: number) {
    const minutes = Math.floor(seconds / 60)
    const remainder = seconds - minutes * 60
    return `${String(minutes).padStart(2, '0')}:${remainder.toFixed(1).padStart(4, '0')}`
  }

  private drawHud(frame: UiFrame) {
    const { ctx, width } = frame
    drawPanel(
      ctx,
      { x: 14, y: 14, width: Math.min(530, width - 28), height: 66 },
      { fill: 'rgba(7,16,23,.78)', stroke: '#426257', radius: 10 },
    )
    drawText(
      ctx,
      `TIME ${this.formatTime(this.elapsedSeconds)}  •  KEYS ${this.remainingKeys}/${this.maze.keys.length}  •  ${this.movementMode.toUpperCase()}`,
      { x: 28, y: 20, width: Math.min(500, width - 56), height: 25 },
      { color: '#ddf8e6', font: '700 13px system-ui' },
    )
    drawText(
      ctx,
      this.completed
        ? this.statusMessage
        : this.statusTimer > 0
          ? this.statusMessage
          : this.gatePrompt() || 'WASD / arrows / left stick • Shift to walk • E / OPEN gate • Esc menu',
      { x: 28, y: 43, width: Math.min(500, width - 56), height: 24 },
      { color: '#aab9bb', font: '12px system-ui' },
    )
  }
}
