import { drawPanel, drawText, inset } from '@coverslide/enable3d-canvasui'
import { drawQuitButton, QUIT_REDIRECT, quitButton } from '../quit'
import { THREE } from '@enable3d/phaser-extension'
import { GameScene3D } from './GameScene3D'
import { ItemEntity } from '../entities/ItemEntity'
import { PlayerBase } from '../entities/PlayerBase'
import { CanvasUi, canvasUiOptions, type UiButton, type UiFrame } from '../ui/CanvasUi'
import { MenuGamepad } from '../input/menu'
import { audio } from '../audio/AudioManager'
import { GAME_TITLE } from '../config'
import { getSelectedCharacter, getSelectedWeapon } from '../players/selection'
import { getPlayerCharacter } from '../players/characters'
import { hideLoading, setLoadingProgress, showLoading } from '../ui/loading'

const FONT = 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
const CAMERA_NEAR = 8
const CAMERA_FAR = 24

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

// Let the browser paint the DOM loading overlay before the battle scene starts doing
// synchronous setup work.
const nextPaint = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })

const setLetterSpacing = (ctx: CanvasRenderingContext2D, value: string) => {
  ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = value
}

const tintShirt = (actor: PlayerBase, color: number) => {
  actor.object.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    const originals = Array.isArray(node.material) ? node.material : [node.material]
    const recolored = originals.map((material) => {
      if (material.name !== 'Shirt') return material
      const clone = material.clone()
      if ('color' in clone && clone.color instanceof THREE.Color) clone.color.setHex(color)
      return clone
    })
    if (recolored.some((material, index) => material !== originals[index])) {
      node.material = Array.isArray(node.material) ? recolored : recolored[0]
    }
  })
}

/** The battle menu: a small 3D diorama with the title, start button and sound. */
export class MainMenuScene extends GameScene3D {
  private ui: CanvasUi | undefined
  private player: PlayerBase | undefined
  private playerRequest = 0
  private starting = false
  private elapsed = 0
  /** True once the initial menu models have loaded, so later swaps skip the bar. */
  private booted = false

  private readonly buttons: UiButton[] = []
  private readonly menuGamepad = new MenuGamepad()

  private readonly startButton: UiButton = {
    id: 'start',
    rect: { x: 0, y: 0, width: 0, height: 0 },
    onClick: () => void this.beginRun(),
  }

  private readonly audioButton: UiButton = {
    id: 'audio',
    rect: { x: 0, y: 0, width: 0, height: 0 },
    onClick: () => {
      audio.unlock()
      const muted = audio.toggleMuted()

      if (!muted) {
        audio.play('uiConfirm')
      }

      this.ui?.invalidate()
    },
  }

  constructor() {
    super({ key: 'main-menu' })
  }

  preload() {
    audio.preload(this.load, this.cache)
  }

  async create() {
    const initialLoad = !this.booted
    this.starting = false
    this.elapsed = 0

    if (initialLoad) {
      setLoadingProgress(0.4, 'Preparing the armies…')
    }

    this.third.scene.background = new THREE.Color(0x0d1118)
    this.third.scene.fog = new THREE.Fog(0x0d1118, CAMERA_NEAR, CAMERA_FAR)

    const hemisphereLight = this.third.lights.hemisphereLight({
      skyColor: 0x9fc4ff,
      groundColor: 0x111722,
      intensity: 1.8,
    })
    const keyLight = this.third.lights.directionalLight({ color: 0xffd4a3, intensity: 3 })
    keyLight.position.set(4, 7, 5)

    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(12, 0.2, 9),
      new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.85, metalness: 0.05 }),
    )
    ground.position.y = -0.08
    ground.receiveShadow = true
    this.third.scene.add(ground)

    const enemy = await PlayerBase.loadCharacter(this, getPlayerCharacter('male'))

    if (initialLoad) {
      setLoadingProgress(0.55, 'Preparing the armies…')
    }

    enemy.groundOnOrigin(1.7)
    tintShirt(enemy, 0xd84c4c)
    enemy.setPosition(1.7, 0, 0.02)
    enemy.facePoint(-0.6, 0)
    enemy.addToScene()
    enemy.playIdle()
    await this.refreshPlayer(initialLoad)

    if (initialLoad) {
      setLoadingProgress(0.9, 'Readying the battlefield…')
    }

    this.third.camera.position.set(0, 3.2, 8.2)
    this.third.camera.lookAt(0, 1.05, 0)

    this.ui = new CanvasUi(this, (frame) => this.drawMenu(frame), this.buttons, canvasUiOptions())
    this.buttons.push(this.startButton, this.audioButton)
    if (QUIT_REDIRECT) this.buttons.push(quitButton)
    this.ui.invalidate()
    this.ui.focusFirst()
    this.menuGamepad.reset()
    this.attachInput()

    void hemisphereLight

    if (initialLoad) {
      this.booted = true
      setLoadingProgress(1, 'Entering the battlefield…')
      // Let the completed bar paint before the overlay fades away.
      await nextPaint()
      hideLoading()
    }
  }

  private async refreshPlayer(initial = false) {
    // Rapid sex/class clicks can overlap model loads. Only the latest request
    // is allowed to add its model, otherwise old and new models can stack.
    const request = ++this.playerRequest
    const previous = this.player
    this.player = undefined
    previous?.removeFromScene()

    const player = await PlayerBase.loadCharacter(this, getSelectedCharacter())

    if (request !== this.playerRequest) {
      player.removeFromScene()
      return
    }

    if (initial) {
      setLoadingProgress(0.7, 'Raising the white army…')
    }

    player.groundOnOrigin(1.9)
    tintShirt(player, 0xf4f1e8)
    player.setPosition(-1.7, 0.2, 0.02)
    player.facePoint(0.6, 0)

    const weapon = getSelectedWeapon()

    if (weapon.id === 'unarmed') {
      player.playIdle()
    } else {
      const held = await ItemEntity.loadItem(this, weapon.modelPath)

      if (request !== this.playerRequest) {
        player.removeFromScene()
        held.removeFromScene()
        return
      }

      if (
        player.attachToHand(held.container, weapon.handLength, {
          rotation: weapon.rotation,
          offset: weapon.offset,
          holdAngle: weapon.holdAngle,
          holdRoll: weapon.holdRoll,
        })
      ) {
        if (weapon.animation === 'shoot') {
          player.playIdleGun()
        } else {
          player.playIdleHold()
        }
      } else {
        held.removeFromScene()
        player.playIdle()
      }
    }

    if (initial) setLoadingProgress(0.85, 'Readying the arena…')

    player.addToScene()
    this.player = player
  }

  setSize(width: number, height: number) {
    super.setSize(width, height)
    this.ui?.resize()
    if (this.third.camera instanceof THREE.PerspectiveCamera) {
      this.third.camera.aspect = width / Math.max(1, height)
      this.third.camera.updateProjectionMatrix()
    }
  }

  update(_time: number, delta: number) {
    this.elapsed += Math.min(delta / 1000, 0.05)
    this.pollMenuGamepad()
    this.ui?.update()
  }

  preRender() {
    this.player?.updateHeldItem()
  }

  private attachInput() {
    const onKeyDown = (event: KeyboardEvent) => {
      audio.unlock()
      const key = event.key.toLowerCase()

      if (key === 'arrowup' || key === 'w') {
        event.preventDefault()
        this.ui?.moveFocus(0, -1)
      } else if (key === 'arrowdown' || key === 's') {
        event.preventDefault()
        this.ui?.moveFocus(0, 1)
      } else if (key === 'arrowleft' || key === 'a') {
        event.preventDefault()
        this.ui?.moveFocus(-1, 0)
      } else if (key === 'arrowright' || key === 'd') {
        event.preventDefault()
        this.ui?.moveFocus(1, 0)
      } else if (key === 'enter' || key === ' ') {
        event.preventDefault()

        if (!event.repeat) {
          this.ui?.activateFocus()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    this.deconstructor.add(() => window.removeEventListener('keydown', onKeyDown))
  }

  private pollMenuGamepad() {
    if (this.starting) {
      return
    }

    const input = this.menuGamepad.poll()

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

  private async beginRun() {
    if (this.starting) {
      return
    }

    this.starting = true
    // Start inside the click task so mobile browsers treat it as user-activated.
    audio.prepareMusic()
    showLoading()
    await nextPaint()
    this.scene.start('battlefield')
  }

  private drawButton(
    ctx: CanvasRenderingContext2D,
    button: UiButton,
    label: string,
    rect: { x: number; y: number; width: number; height: number },
    hovered: boolean,
    pressed: boolean,
    focused: boolean,
    trailing = '',
  ) {
    button.rect = rect
    drawPanel(ctx, rect, {
      fill: pressed ? '#e39a4f' : hovered || focused ? '#ffd09c' : '#ffb86b',
      radius: 9,
      stroke: focused ? '#fff4e0' : undefined,
      lineWidth: 3,
    })
    const content = inset(rect, { left: 20, right: 20 })
    // Keep the existing one-unit optical offset for menu labels.
    content.y += 1
    drawText(ctx, label, content, { color: '#1c120b', font: `800 18px ${FONT}` })
    if (trailing) {
      drawText(ctx, trailing, content, {
        color: '#1c120b',
        font: `800 14px ${FONT}`,
        align: 'right',
      })
    }
  }

  private drawMenu(frame: UiFrame) {
    const { ctx, width, height, hoveredId, pressedId, focusedId } = frame
    const compact = width <= 640
    const left = compact ? 20 : clamp(width * 0.06, 24, 80)
    const top = compact ? 20 : clamp(height * 0.06, 26, 72)

    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 2

    let y = top

    const titleSize = clamp(width * 0.055, 42, 76)
    ctx.fillStyle = '#ffb86b'
    ctx.font = `800 ${titleSize}px ${FONT}`
    setLetterSpacing(ctx, '0.06em')
    ctx.fillText(GAME_TITLE.toUpperCase(), left, y)
    setLetterSpacing(ctx, '0em')
    y += titleSize * 1.02 + 32

    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0

    const buttonWidth = clamp(width * 0.42, 240, 360)
    const buttonHeight = clamp(height * 0.09, 48, 60)
    const toggleHeight = Math.round(buttonHeight * 0.8)

    this.drawButton(
      ctx,
      this.startButton,
      'START BATTLE',
      { x: left, y, width: buttonWidth, height: buttonHeight },
      hoveredId === this.startButton.id,
      pressedId === this.startButton.id,
      focusedId === this.startButton.id,
      'AUTO CLASH',
    )
    y += buttonHeight + 16

    this.drawButton(
      ctx,
      this.audioButton,
      `Sound: ${audio.isMuted ? 'OFF' : 'ON'}`,
      { x: left, y, width: buttonWidth, height: toggleHeight },
      hoveredId === this.audioButton.id,
      pressedId === this.audioButton.id,
      focusedId === this.audioButton.id,
    )
    drawQuitButton(frame)
  }
}
