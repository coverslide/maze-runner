import { drawPanel, drawText, inset } from '@coverslide/enable3d-canvasui'
import { THREE } from '@enable3d/phaser-extension'
import { CanvasUi, canvasUiOptions, type UiButton, type UiFrame } from '../ui/CanvasUi'
import { generateMaze, type Direction, type Maze } from '../maze/generator'
import { GameScene3D } from './GameScene3D'
import { hideLoading } from '../ui/loading'

type Options = { rows: number; columns: number; blank: number; keys: number; fog: boolean }
const PITCH = 2
const WALL_HEIGHT = 2.4
const START = 0
const EXIT_COLOR = 0x5df0b5
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

const options: Options = { rows: 12, columns: 12, blank: 8, keys: 3, fog: true }

export class MazeMenuScene extends GameScene3D {
  private ui?: CanvasUi
  private readonly buttons: UiButton[] = []
  private startButton: UiButton = { id: 'start', rect: { x: 0, y: 0, width: 0, height: 0 }, onClick: () => this.scene.start('maze') }
  private addButton(id: string, callback: () => void): UiButton {
    const button: UiButton = { id, rect: { x: 0, y: 0, width: 0, height: 0 }, onClick: () => { callback(); this.ui?.invalidate() } }
    this.buttons.push(button)
    return button
  }
  private controls = [
    { label: 'ROWS', key: 'rows' as const, min: 5, max: 20, step: 1 },
    { label: 'COLUMNS', key: 'columns' as const, min: 5, max: 20, step: 1 },
    { label: 'OPEN SPACE', key: 'blank' as const, min: 0, max: 30, step: 5 },
    { label: 'KEYS', key: 'keys' as const, min: 0, max: 5, step: 1 },
  ].map((control) => ({ ...control, minus: this.addButton(`${control.key}-`, () => { options[control.key] = clamp(options[control.key] - control.step, control.min, control.max) }), plus: this.addButton(`${control.key}+`, () => { options[control.key] = clamp(options[control.key] + control.step, control.min, control.max) }) }))
  private fogButton = this.addButton('fog', () => { options.fog = !options.fog })

  constructor() { super({ key: 'menu' }) }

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

  update() { this.ui?.update() }
  setSize(width: number, height: number) { super.setSize(width, height); this.ui?.resize() }

  private drawMenu(frame: UiFrame) {
    const { ctx, width, height } = frame
    const compact = width < 600
    const panelWidth = Math.min(520, width - 32)
    const left = (width - panelWidth) / 2
    const lineHeight = compact ? 48 : 58
    const top = Math.max(24, (height - (lineHeight * 7 + 150)) / 2)
    drawPanel(ctx, { x: left, y: top - 8, width: panelWidth, height: lineHeight * 7 + 144 }, { fill: 'rgba(12,20,27,.94)', stroke: '#304452', radius: 18, lineWidth: 2 })
    const title = inset({ x: left + 28, y: top + 8, width: panelWidth - 56, height: 58 }, { left: 0, right: 0 })
    drawText(ctx, 'MAZE RUNNER', title, { color: '#b9f2ce', font: `800 ${compact ? 31 : 42}px system-ui`, align: 'center' })
    drawText(ctx, 'Recursive backtracker • find the exit', { x: left + 24, y: top + 66, width: panelWidth - 48, height: 32 }, { color: '#a9bac1', font: '15px system-ui', align: 'center' })
    const rowY = top + 116
    const rowGap = lineHeight
    this.controls.forEach((control, index) => {
      const y = rowY + index * rowGap
      drawText(ctx, control.label, { x: left + 26, y, width: panelWidth * 0.42, height: 38 }, { color: '#e0e9e4', font: '700 15px system-ui' })
      drawText(ctx, `${options[control.key]}${control.key === 'blank' ? '%' : ''}`, { x: left + panelWidth * 0.38, y, width: 74, height: 38 }, { color: '#b9f2ce', font: '700 18px system-ui', align: 'center' })
      this.drawControl(ctx, control.minus, '−', { x: left + panelWidth - 118, y: y - 6, width: 42, height: 40 }, frame)
      this.drawControl(ctx, control.plus, '+', { x: left + panelWidth - 66, y: y - 6, width: 42, height: 40 }, frame)
    })
    const fy = rowY + 4 * rowGap
    drawText(ctx, `FOG OF WAR  ${options.fog ? 'ON' : 'OFF'}`, { x: left + 26, y: fy, width: panelWidth - 52, height: 38 }, { color: options.fog ? '#9debd4' : '#aab3b9', font: '700 15px system-ui' })
    this.drawControl(ctx, this.fogButton, 'TOGGLE', { x: left + panelWidth - 118, y: fy - 6, width: 94, height: 40 }, frame)
    this.drawControl(ctx, this.startButton, 'ENTER THE MAZE', { x: left + 26, y: fy + rowGap + 4, width: panelWidth - 52, height: 50 }, frame, true)
    drawText(ctx, 'Move: WASD / arrow keys    •    Escape: menu', { x: left + 20, y: fy + rowGap + 62, width: panelWidth - 40, height: 24 }, { color: '#91a1a8', font: '12px system-ui', align: 'center' })
  }

  private drawControl(ctx: CanvasRenderingContext2D, button: UiButton, label: string, rect: UiButton['rect'], frame: UiFrame, primary = false) {
    button.rect = rect
    const active = frame.hoveredId === button.id || frame.focusedId === button.id
    drawPanel(ctx, rect, { fill: frame.pressedId === button.id ? '#32795f' : active ? '#3d8568' : primary ? '#286b55' : '#25343d', stroke: active ? '#d5ffe5' : '#48616c', radius: 9, lineWidth: 2 })
    drawText(ctx, label, rect, { color: '#f2fff6', font: '700 15px system-ui', align: 'center' })
  }
}

type WallEntry = { cell: number; object: THREE.Mesh }
type Treasure = { cell: number; object: THREE.Mesh }

export class MazeRunScene extends GameScene3D {
  private maze!: Maze
  private player!: THREE.Mesh
  private ui?: CanvasUi
  private readonly walls: WallEntry[] = []
  private readonly floors: WallEntry[] = []
  private readonly treasures: Treasure[] = []
  private remaining = 0
  private currentCell = START
  private moveDelay = 0
  private moveKey?: (event: KeyboardEvent) => void

  constructor() { super({ key: 'maze' }) }

  create() {
    this.maze = generateMaze(options.rows, options.columns, options.blank)
    this.remaining = options.keys
    this.currentCell = START
    this.third.scene.background = new THREE.Color(0x071017)
    this.third.scene.fog = null
    this.third.lights.hemisphereLight({ skyColor: 0xa5d5e8, groundColor: 0x10221a, intensity: 1.6 })
    const lamp = this.third.lights.directionalLight({ color: 0xffe0ae, intensity: 2.4 })
    lamp.position.set(-4, 12, 6)
    const { rows, columns } = this.maze
    const centerX = (columns - 1) * PITCH / 2
    const centerZ = (rows - 1) * PITCH / 2
    const camera = this.third.camera
    camera.position.set(centerX, Math.max(rows, columns) * 1.18, centerZ + 0.01)
    camera.lookAt(centerX, 0, centerZ)

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x263840, roughness: 0.92 })
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x748078, roughness: 0.82 })
    const floorGeometry = new THREE.BoxGeometry(PITCH, 0.12, PITCH)
    const wallGeometry = new THREE.BoxGeometry(PITCH + 0.04, WALL_HEIGHT, 0.16)
    const verticalGeometry = new THREE.BoxGeometry(0.16, WALL_HEIGHT, PITCH + 0.04)
    const dirs: Array<{ d: Direction; dx: number; dz: number }> = [
      { d: 'north', dx: 0, dz: -1 }, { d: 'east', dx: 1, dz: 0 },
      { d: 'south', dx: 0, dz: 1 }, { d: 'west', dx: -1, dz: 0 },
    ]
    this.maze.cells.forEach((cell, index) => {
      const x = cell.column * PITCH
      const z = cell.row * PITCH
      const floor = new THREE.Mesh(floorGeometry, floorMat)
      floor.position.set(x, -0.08, z)
      floor.receiveShadow = true
      this.third.scene.add(floor)
      this.floors.push({ cell: index, object: floor })
      for (const { d, dx, dz } of dirs) {
        if (!cell.walls[d]) continue
        const mesh = new THREE.Mesh(dx === 0 ? wallGeometry : verticalGeometry, wallMat)
        mesh.position.set(x + dx * PITCH / 2, WALL_HEIGHT / 2 - 0.08, z + dz * PITCH / 2)
        mesh.castShadow = true
        this.third.scene.add(mesh)
        this.walls.push({ cell: index, object: mesh })
      }
    })
    const exit = this.maze.cells[this.maze.cells.length - 1]!
    const exitMesh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.95), new THREE.MeshStandardMaterial({ color: EXIT_COLOR, emissive: 0x126342 }))
    exitMesh.position.set(exit.column * PITCH, 0.12, exit.row * PITCH)
    this.third.scene.add(exitMesh)
    const candidates = this.maze.cells.map((_, index) => index).filter((index) => index !== START && index !== this.maze.cells.length - 1)
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1)); [candidates[i], candidates[j]] = [candidates[j]!, candidates[i]!]
    }
    for (const index of candidates.slice(0, this.remaining)) {
      const cell = this.maze.cells[index]!
      const object = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshStandardMaterial({ color: 0xffcf5d, emissive: 0x503500, metalness: 0.48, roughness: 0.35 }))
      object.position.set(cell.column * PITCH, 0.55, cell.row * PITCH)
      this.third.scene.add(object)
      this.treasures.push({ cell: index, object })
    }
    this.player = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), new THREE.MeshStandardMaterial({ color: 0x73e6b0, emissive: 0x123d2c }))
    this.player.position.set(0, 0.42, 0)
    this.third.scene.add(this.player)
    this.ui = new CanvasUi(this, (frame) => this.drawHud(frame), [], canvasUiOptions())
    this.moveKey = (event) => { if (event.key === 'Escape') this.scene.start('menu') }
    window.addEventListener('keydown', this.moveKey)
    this.deconstructor.add(() => this.moveKey && window.removeEventListener('keydown', this.moveKey))
    this.refreshVisibility()
  }

  setSize(width: number, height: number) { super.setSize(width, height); this.ui?.resize() }
  update(_time: number, delta: number) {
    this.ui?.update()
    this.moveDelay = Math.max(0, this.moveDelay - delta)
    if (this.moveDelay > 0) return
    const keys = this.input.keyboard
    const dir = keys?.addKey('LEFT')?.isDown || keys?.addKey('A')?.isDown ? 'west'
      : keys?.addKey('RIGHT')?.isDown || keys?.addKey('D')?.isDown ? 'east'
        : keys?.addKey('UP')?.isDown || keys?.addKey('W')?.isDown ? 'north'
          : keys?.addKey('DOWN')?.isDown || keys?.addKey('S')?.isDown ? 'south' : undefined
    if (!dir) return
    this.moveDelay = 130
    const cell = this.maze.cells[this.currentCell]!
    if (cell.walls[dir]) return
    const deltaCell: Record<Direction, number> = { north: -this.maze.columns, east: 1, south: this.maze.columns, west: -1 }
    this.currentCell += deltaCell[dir]
    const next = this.maze.cells[this.currentCell]!
    this.player.position.set(next.column * PITCH, 0.42, next.row * PITCH)
    const key = this.treasures.findIndex((item) => item.cell === this.currentCell)
    if (key >= 0) { this.treasures[key]!.object.visible = false; this.treasures.splice(key, 1); this.remaining-- }
    this.refreshVisibility()
    if (this.currentCell === this.maze.cells.length - 1 && this.remaining === 0) this.scene.start('menu')
  }

  private refreshVisibility() {
    if (!options.fog) {
      for (const entry of [...this.walls, ...this.floors]) entry.object.visible = true
      this.treasures.forEach((item) => { item.object.visible = true })
      return
    }
    const visible = new Set([this.currentCell])
    const queue = [{ index: this.currentCell, distance: 0 }]
    while (queue.length) {
      const { index, distance } = queue.shift()!
      if (distance >= 3) continue
      const cell = this.maze.cells[index]!
      const edges: Array<[Direction, number]> = [['north', index - this.maze.columns], ['east', index + 1], ['south', index + this.maze.columns], ['west', index - 1]]
      for (const [direction, next] of edges) {
        if (cell.walls[direction] || next < 0 || next >= this.maze.cells.length || visible.has(next)) continue
        if (direction === 'east' && cell.column === this.maze.columns - 1 || direction === 'west' && cell.column === 0) continue
        visible.add(next); queue.push({ index: next, distance: distance + 1 })
      }
    }
    for (const entry of [...this.walls, ...this.floors]) entry.object.visible = visible.has(entry.cell)
    this.treasures.forEach((item) => { item.object.visible = visible.has(item.cell) })
  }

  private drawHud(frame: UiFrame) {
    const { ctx, width } = frame
    drawPanel(ctx, { x: 14, y: 14, width: Math.min(420, width - 28), height: 44 }, { fill: 'rgba(7,16,23,.78)', stroke: '#426257', radius: 10 })
    drawText(ctx, `KEYS ${this.remaining}   •   ${this.maze.rows} × ${this.maze.columns}   •   ESC MENU`, { x: 28, y: 21, width: Math.min(390, width - 56), height: 30 }, { color: '#ddf8e6', font: '700 13px system-ui' })
  }
}
