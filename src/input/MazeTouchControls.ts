import type { GameScene3D } from '../scenes/GameScene3D'

/** Compact virtual stick and action buttons for Maze Runner's mobile layout. */
export class MazeTouchControls {
  readonly element: HTMLDivElement
  moveX = 0
  moveY = 0
  private pointerId: number | null = null
  private origin = { x: 0, y: 0 }
  private readonly stick: HTMLDivElement
  private readonly knob: HTMLDivElement

  constructor(scene: GameScene3D, onInteract: (() => void) | undefined, onMenu: () => void) {
    this.element = document.createElement('div')
    this.element.className = 'maze-touch-controls'
    this.stick = document.createElement('div')
    this.stick.className = 'maze-touch-stick'
    this.knob = document.createElement('div')
    this.knob.className = 'maze-touch-stick__knob'
    this.stick.append(this.knob)
    this.element.append(this.stick)
    if (onInteract) this.addButton('OPEN', onInteract)
    this.addButton('MENU', onMenu)
    document.body.append(this.element)

    this.stick.addEventListener('pointerdown', this.onDown)
    this.stick.addEventListener('pointermove', this.onMove)
    this.stick.addEventListener('pointerup', this.onUp)
    this.stick.addEventListener('pointercancel', this.onUp)
    scene.deconstructor.add(() => this.dispose())
  }

  dispose() {
    this.stick.removeEventListener('pointerdown', this.onDown)
    this.stick.removeEventListener('pointermove', this.onMove)
    this.stick.removeEventListener('pointerup', this.onUp)
    this.stick.removeEventListener('pointercancel', this.onUp)
    this.element.remove()
    this.reset()
  }

  private addButton(label: string, action: () => void) {
    const button = document.createElement('button')
    button.className = 'maze-touch-button'
    button.type = 'button'
    button.textContent = label
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault()
      event.stopPropagation()
      action()
    })
    this.element.append(button)
  }

  private readonly onDown = (event: PointerEvent) => {
    event.preventDefault()
    this.pointerId = event.pointerId
    this.origin = { x: event.clientX, y: event.clientY }
    try {
      this.stick.setPointerCapture(event.pointerId)
    } catch {
      // Synthetic pointer events have no capturable pointer.
    }
    this.stick.classList.add('is-active')
    this.updateStick(event)
  }

  private readonly onMove = (event: PointerEvent) => {
    if (event.pointerId === this.pointerId) this.updateStick(event)
  }

  private readonly onUp = (event: PointerEvent) => {
    if (event.pointerId === this.pointerId) this.reset()
  }

  private updateStick(event: PointerEvent) {
    const dx = event.clientX - this.origin.x
    const dy = event.clientY - this.origin.y
    const radius = 48
    const length = Math.hypot(dx, dy)
    const scale = length > radius ? radius / length : 1
    this.moveX = (dx * scale) / radius
    this.moveY = (dy * scale) / radius
    this.knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`
  }

  private reset() {
    this.pointerId = null
    this.moveX = 0
    this.moveY = 0
    this.knob.style.transform = ''
    this.stick.classList.remove('is-active')
  }
}
