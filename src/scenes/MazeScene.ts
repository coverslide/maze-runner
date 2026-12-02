import { drawPanel, drawText } from '@coverslide/enable3d-canvasui'
import { THREE } from '@enable3d/phaser-extension'
import { CanvasUi, canvasUiOptions, type UiButton, type UiFrame } from '../ui/CanvasUi'
import { createStarterCaveMap, isCavePositionWalkable } from '../maze/caveMap'
import type { Maze } from '../maze/generator'
import { CELL_SIZE, PLAYER_RADIUS, WALL_THICKNESS, movePlayer } from '../maze/movement'
import { PlayerBase } from '../entities/PlayerBase'
import { getPlayerCharacter } from '../players/characters'
import { GameScene3D } from './GameScene3D'
import { hideLoading, showLoading } from '../ui/loading'
import { calculateFogCells } from '../maze/visibility'
import { MazeTouchControls } from '../input/MazeTouchControls'
import { createCaveSurface } from '../maze/caveSurface'

type Options = { fog: boolean; touch: boolean }
const WALK_SPEED = 2.1
const RUN_SPEED = 4.2
const FOG_RADIUS = 7.5
const FOG_SOFTNESS = 2.5

function initialTouchControls() {
  try {
    const saved = localStorage.getItem('maze-runner:touch-controls')
    if (saved !== null) return saved === 'true'
  } catch {
    // Fall back to device detection when browser storage is unavailable.
  }
  return window.matchMedia?.('(pointer: coarse)').matches ?? false
}

const options: Options = { fog: true, touch: initialTouchControls() }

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
    const panelHeight = compact ? 390 : 430
    const top = Math.max(16, (height - panelHeight) / 2)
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
      'A fixed 3×3 cave carved from solid rock',
      { x: left + 24, y: top + 82, width: panelWidth - 48, height: 28 },
      {
        color: '#a9bac1',
        font: '15px system-ui',
        align: 'center',
      },
    )
    drawText(
      ctx,
      'Four solid divider columns and four cross-bands',
      { x: left + 24, y: top + 112, width: panelWidth - 48, height: 28 },
      {
        color: '#91a1a8',
        font: '13px system-ui',
        align: 'center',
      },
    )
    const fogY = top + 166
    drawText(
      ctx,
      `FOG OF WAR  ${options.fog ? 'ON' : 'OFF'}`,
      { x: left + 26, y: fogY, width: panelWidth - 160, height: 40 },
      {
        color: options.fog ? '#9debd4' : '#aab3b9',
        font: '700 15px system-ui',
      },
    )
    this.drawControl(
      ctx,
      this.fogButton,
      'TOGGLE',
      { x: left + panelWidth - 118, y: fogY - 4, width: 94, height: 40 },
      frame,
    )
    const touchY = fogY + 54
    drawText(
      ctx,
      `TOUCH CONTROLS  ${options.touch ? 'ON' : 'OFF'}`,
      { x: left + 26, y: touchY, width: panelWidth - 160, height: 40 },
      {
        color: options.touch ? '#9debd4' : '#aab3b9',
        font: '700 15px system-ui',
      },
    )
    this.drawControl(
      ctx,
      this.touchButton,
      'TOGGLE',
      { x: left + panelWidth - 118, y: touchY - 4, width: 94, height: 40 },
      frame,
    )
    this.drawControl(
      ctx,
      this.startButton,
      'ENTER THE CAVE',
      { x: left + 26, y: top + 290, width: panelWidth - 52, height: 50 },
      frame,
      true,
    )
    drawText(
      ctx,
      'WASD / arrows / left stick • Run by default • Shift to walk',
      { x: left + 20, y: top + 348, width: panelWidth - 40, height: 24 },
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
  vec2 caveCell = floor((vMazeWorldPosition.xz + ${CELL_SIZE.toFixed(1)} * 0.5) / ${CELL_SIZE.toFixed(1)});
  vec2 caveUv = (clamp(caveCell, vec2(0.0), uMazeGridSize - 1.0) + 0.5) / uMazeGridSize;
  vec2 caveState = texture2D(uMazeVisibilityMap, caveUv).rg;
  float caveDistance = distance(vMazeWorldPosition.xz, uMazeFogCenter.xz);
  float caveRadial = 1.0 - smoothstep(uMazeFogRadius - uMazeFogSoftness, uMazeFogRadius + uMazeFogSoftness, caveDistance);
  vec3 memoryColor = mix(uMazeFogColor, uMazeExploredColor, caveState.g);
  diffuseColor.rgb = mix(memoryColor, diffuseColor.rgb, caveState.r * caveRadial);
}`,
      )
  }
  material.customProgramCacheKey = () => 'cave-runner-visibility-v1'
  return { enabled }
}

export class MazeRunScene extends GameScene3D {
  private maze!: Maze
  private player?: PlayerBase
  private ui?: CanvasUi
  private caveMesh?: THREE.Mesh
  private caveVisibility?: THREE.DataTexture
  private caveVisibilityData?: Uint8Array
  private caveFogState?: { enabled: { value: number } }
  private readonly exploredCells = new Set<number>()
  private readonly fogCenter = new THREE.Vector3()
  private currentCell = 4
  private movementMode: 'idle' | 'walk' | 'run' = 'idle'
  private readonly cameraOffset = new THREE.Vector3(0, 2.5, 4)
  private fogRefreshElapsed = 0
  private touch?: MazeTouchControls

  constructor() {
    super({ key: 'maze' })
  }

  async create() {
    showLoading('Carving the cave…')
    this.touch?.dispose()
    this.touch = undefined
    this.exploredCells.clear()
    this.fogRefreshElapsed = 0
    this.maze = createStarterCaveMap()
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
    this.caveMesh = createCaveSurface(wallMat)
    this.third.scene.add(this.caveMesh)
    this.ui = new CanvasUi(this, (frame) => this.drawHud(frame), [], canvasUiOptions())
    const moveKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') this.scene.start('menu')
    }
    window.addEventListener('keydown', moveKey)
    this.deconstructor.add(() => window.removeEventListener('keydown', moveKey))
    const player = await PlayerBase.loadCharacter(this, getPlayerCharacter('male'))
    player.groundOnOrigin(1.6)
    const startCell = this.maze.cells[this.maze.start]!
    player.position.set(startCell.column * CELL_SIZE, 0, startCell.row * CELL_SIZE)
    player.addToScene()
    player.facePoint(player.position.x, player.position.z - 1)
    player.playIdle()
    this.player = player
    if (options.touch) this.touch = new MazeTouchControls(this, undefined, () => this.scene.start('menu'))
    this.deconstructor.add(() => player.removeFromScene())
    this.movementMode = 'idle'
    this.fogCenter.copy(player.position)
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
    const keys = this.input.keyboard
    const pad = navigator.getGamepads?.().find((gamepad) => gamepad?.connected)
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
    if (magnitude > 0.18) {
      const strength = keyboardActive ? 1 : Math.min(1, (magnitude - 0.18) / 0.82)
      const directionX = inputX / magnitude
      const directionZ = inputZ / magnitude
      const walk = Boolean(keys?.addKey('SHIFT')?.isDown)
      const speed = walk ? WALK_SPEED : RUN_SPEED
      const position = { x: player.position.x, z: player.position.z }
      const stepX = directionX * strength * speed * Math.min(delta / 1000, 0.05)
      const stepZ = directionZ * strength * speed * Math.min(delta / 1000, 0.05)
      const moved = movePlayer(this.maze, position, { x: stepX, z: stepZ }, PLAYER_RADIUS, WALL_THICKNESS)
      if (!isCavePositionWalkable(moved.position.x, moved.position.z, PLAYER_RADIUS)) {
        const slideX = movePlayer(this.maze, position, { x: stepX, z: 0 }, PLAYER_RADIUS, WALL_THICKNESS)
        const slideZ = movePlayer(this.maze, position, { x: 0, z: stepZ }, PLAYER_RADIUS, WALL_THICKNESS)
        if (isCavePositionWalkable(slideX.position.x, slideX.position.z, PLAYER_RADIUS)) {
          moved.position.x = slideX.position.x
          moved.cell = slideX.cell
        }
        if (isCavePositionWalkable(moved.position.x, slideZ.position.z, PLAYER_RADIUS)) {
          moved.position.z = slideZ.position.z
          moved.cell = slideZ.cell
        }
      }
      player.position.set(moved.position.x, player.position.y, moved.position.z)
      this.fogCenter.copy(player.position)
      player.facePoint(moved.position.x + directionX, moved.position.z + directionZ)
      this.setMovementMode(walk ? 'walk' : 'run')
      if (moved.cell !== this.currentCell) {
        this.currentCell = moved.cell
        this.refreshVisibility()
      }
    } else this.setMovementMode('idle')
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

  private refreshVisibility() {
    if (!options.fog) {
      if (this.caveFogState) this.caveFogState.enabled.value = 0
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
      this.maze.cells.forEach((_, index) => {
        const visible = fog.visible.has(index)
        const pixel = index * 4
        this.caveVisibilityData![pixel] = visible ? 255 : 0
        this.caveVisibilityData![pixel + 1] = visible || this.exploredCells.has(index) ? 255 : 0
        this.caveVisibilityData![pixel + 2] = 0
        this.caveVisibilityData![pixel + 3] = 255
      })
      this.caveVisibility.needsUpdate = true
    }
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
      `FIXED 3×3 CAVE  •  ${this.movementMode.toUpperCase()}`,
      { x: 28, y: 20, width: Math.min(500, width - 56), height: 25 },
      { color: '#ddf8e6', font: '700 13px system-ui' },
    )
    drawText(
      ctx,
      'WASD / arrows / left stick • Shift to walk • Esc menu',
      { x: 28, y: 43, width: Math.min(500, width - 56), height: 24 },
      { color: '#aab9bb', font: '12px system-ui' },
    )
  }
}
