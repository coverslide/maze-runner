import type { GameScene3D } from '../scenes/GameScene3D'
import { audio } from '../audio/AudioManager'

const STORAGE_KEY = 'mcguffins-quest:touch-controls'

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

let cached: boolean | null = null

/** True on devices that primarily use touch (phones, tablets). */
export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined' || (navigator.maxTouchPoints ?? 0) === 0) {
    return false
  }

  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const hasFinePointer = window.matchMedia?.('(any-pointer: fine)').matches ?? false

  // Touchscreen laptops report maxTouchPoints but also have a mouse/trackpad.
  // Do not turn the on-screen controls on for those unless the user opts in.
  return coarse && !hasFinePointer
}

/** Whether the on-screen touch controls are shown. Defaults to on for touch devices. */
export function isTouchControlsEnabled(): boolean {
  if (cached === null) {
    let stored: string | null

    try {
      stored = window.localStorage.getItem(STORAGE_KEY)
    } catch {
      stored = null
    }

    cached = stored === null ? detectTouchDevice() : stored === 'true'
  }

  return cached
}

export function setTouchControlsEnabled(value: boolean) {
  cached = value

  try {
    window.localStorage.setItem(STORAGE_KEY, String(value))
  } catch {
    // Storage may be unavailable (private mode); the in-memory value still works.
  }
}

export function toggleTouchControls(): boolean {
  setTouchControlsEnabled(!isTouchControlsEnabled())
  return isTouchControlsEnabled()
}

interface TouchCallbacks {
  onJump: () => void
  onAction: () => void
  onDash: () => void
  onInteract: () => void
  onFocus: () => void
  onStrongAttack: () => void
  onGrappleStart: () => void
  onGrappleEnd: () => void
  onPause: () => void
  /** Camera-look drag on the right half: screen-space delta. */
  onLook: (dx: number, dy: number) => void
}

interface TouchButton {
  element: HTMLButtonElement
  held: boolean
}

/**
 * DOM-based touch controls. Keeping these in HTML avoids canvas coordinate and
 * device-pixel-ratio drift, and lets the browser handle safe-area insets.
 */
export class TouchControls {
  private readonly root: HTMLDivElement
  private readonly moveZone: HTMLDivElement
  private readonly lookZone: HTMLDivElement
  private readonly joystick: HTMLDivElement
  private readonly joystickKnob: HTMLDivElement
  private readonly callbacks: TouchCallbacks
  private readonly deconstructor: GameScene3D['deconstructor']
  private readonly releaseHeldButtons = new Set<() => void>()

  private movePointer: number | null = null
  private readonly moveOrigin = { x: 0, y: 0 }
  private move = 0
  private forward = 0

  private lookPointer: number | null = null
  private lookX = 0
  private lookY = 0
  private enabled = true

  constructor(scene: GameScene3D, callbacks: TouchCallbacks) {
    this.callbacks = callbacks
    this.deconstructor = scene.deconstructor
    this.root = document.createElement('div')
    this.root.className = 'touch-controls'

    this.moveZone = document.createElement('div')
    this.moveZone.className = 'touch-zone touch-zone--move'
    this.lookZone = document.createElement('div')
    this.lookZone.className = 'touch-zone touch-zone--look'

    this.joystick = document.createElement('div')
    this.joystick.className = 'touch-joystick'
    this.joystickKnob = document.createElement('div')
    this.joystickKnob.className = 'touch-joystick__knob'
    this.joystick.append(this.joystickKnob)

    const buttons = document.createElement('div')
    buttons.className = 'touch-buttons'
    buttons.append(
      this.createButton('ROLL', callbacks.onDash),
      this.createButton('STRONG', callbacks.onStrongAttack),
      this.createButton('FOCUS', callbacks.onFocus),
      this.createButton('USE', callbacks.onInteract),
      this.createButton('ATK', callbacks.onAction),
      this.createButton('JUMP', callbacks.onJump),
    )
    const grappleButton = this.createButton('GRAPPLE', callbacks.onGrappleStart, callbacks.onGrappleEnd)
    grappleButton.classList.add('touch-button--grapple')

    // Sits above both touch zones so it stays tappable even though they cover
    // the whole screen.
    const pauseButton = document.createElement('button')
    pauseButton.type = 'button'
    pauseButton.className = 'touch-pause'
    pauseButton.textContent = 'PAUSE'
    pauseButton.setAttribute('aria-label', 'Pause')
    pauseButton.addEventListener('pointerdown', (event) => {
      event.preventDefault()
      event.stopPropagation()

      if (!this.enabled) {
        return
      }

      audio.unlock()
      callbacks.onPause()
    })

    this.root.append(this.moveZone, this.lookZone, this.joystick, buttons, grappleButton, pauseButton)

    const parent = document.querySelector('.scene-shell') ?? document.body
    parent.append(this.root)

    this.moveZone.addEventListener('pointerdown', this.onMoveDown)
    this.moveZone.addEventListener('pointermove', this.onMoveMove)
    this.moveZone.addEventListener('pointerup', this.onMoveUp)
    this.moveZone.addEventListener('pointercancel', this.onMoveUp)
    this.lookZone.addEventListener('pointerdown', this.onLookDown)
    this.lookZone.addEventListener('pointermove', this.onLookMove)
    this.lookZone.addEventListener('pointerup', this.onLookUp)
    this.lookZone.addEventListener('pointercancel', this.onLookUp)

    this.deconstructor.add(() => this.dispose())
  }

  /** Horizontal input, -1 (left) to 1 (right). */
  get moveX() {
    return this.move
  }

  /** Forward input, -1 (back) to 1 (forward). */
  get moveY() {
    return this.forward
  }

  /**
   * Hides the controls while a pause/death/interstitial overlay is up so the
   * canvas UI receives pointer events, and clears any held input.
   */
  setEnabled(enabled: boolean) {
    if (this.enabled === enabled) {
      return
    }

    this.enabled = enabled
    this.root.classList.toggle('is-disabled', !enabled)

    if (!enabled) {
      for (const release of this.releaseHeldButtons) release()
      this.resetMove()
      this.lookPointer = null
    }
  }

  dispose() {
    for (const release of this.releaseHeldButtons) release()
    this.root.remove()
    this.resetMove()
    this.lookPointer = null
  }

  private createButton(label: string, callback: () => void, onRelease?: () => void) {
    const button = document.createElement('button')
    const entry: TouchButton = { element: button, held: false }

    button.type = 'button'
    button.className = 'touch-button'
    button.textContent = label
    button.setAttribute('aria-label', label)

    const release = () => {
      if (!entry.held) {
        return
      }

      entry.held = false
      button.classList.remove('is-held')
      this.releaseHeldButtons.delete(release)
      onRelease?.()
    }

    button.addEventListener('pointerdown', (event) => {
      event.preventDefault()

      if (!this.enabled) {
        return
      }

      audio.unlock()
      entry.held = true
      button.classList.add('is-held')
      this.releaseHeldButtons.add(release)
      callback()

      try {
        button.setPointerCapture(event.pointerId)
      } catch {
        // Synthetic pointers have nothing to capture.
      }
    })
    button.addEventListener('pointerup', release)
    button.addEventListener('pointercancel', release)
    button.addEventListener('lostpointercapture', release)

    return button
  }

  private setKnob(dx: number, dy: number) {
    const radius = this.joystick.clientWidth / 2 || 1
    const distance = Math.hypot(dx, dy)

    if (distance > radius) {
      dx = (dx / distance) * radius
      dy = (dy / distance) * radius
    }

    this.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`
    this.move = clamp(dx / radius, -1, 1)
    this.forward = clamp(-dy / radius, -1, 1)
  }

  private resetMove() {
    this.movePointer = null
    this.move = 0
    this.forward = 0
    this.joystick.classList.remove('is-active', 'is-floating')
    this.joystick.style.left = ''
    this.joystick.style.top = ''
    this.joystickKnob.style.transform = ''
  }

  private readonly onMoveDown = (event: PointerEvent) => {
    if (!this.enabled || this.movePointer !== null) {
      return
    }

    event.preventDefault()
    audio.unlock()
    this.movePointer = event.pointerId
    this.moveOrigin.x = event.clientX
    this.moveOrigin.y = event.clientY
    this.joystick.classList.add('is-active', 'is-floating')
    this.joystick.style.left = `${event.clientX}px`
    this.joystick.style.top = `${event.clientY}px`
    this.setKnob(0, 0)

    try {
      this.moveZone.setPointerCapture(event.pointerId)
    } catch {
      // Synthetic pointers have nothing to capture.
    }
  }

  private readonly onMoveMove = (event: PointerEvent) => {
    if (event.pointerId !== this.movePointer) {
      return
    }

    this.setKnob(event.clientX - this.moveOrigin.x, event.clientY - this.moveOrigin.y)
  }

  private readonly onMoveUp = (event: PointerEvent) => {
    if (event.pointerId !== this.movePointer) {
      return
    }

    this.resetMove()
  }

  private readonly onLookDown = (event: PointerEvent) => {
    if (!this.enabled || this.lookPointer !== null) {
      return
    }

    event.preventDefault()
    audio.unlock()
    this.lookPointer = event.pointerId
    this.lookX = event.clientX
    this.lookY = event.clientY

    try {
      this.lookZone.setPointerCapture(event.pointerId)
    } catch {
      // Synthetic pointers have nothing to capture.
    }
  }

  private readonly onLookMove = (event: PointerEvent) => {
    if (event.pointerId !== this.lookPointer) {
      return
    }

    this.callbacks.onLook(event.clientX - this.lookX, event.clientY - this.lookY)
    this.lookX = event.clientX
    this.lookY = event.clientY
  }

  private readonly onLookUp = (event: PointerEvent) => {
    if (event.pointerId === this.lookPointer) {
      this.lookPointer = null
    }
  }
}
