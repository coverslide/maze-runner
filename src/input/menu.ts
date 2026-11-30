import { firstGamepad } from './gamepad'

const DPAD_UP = 12
const DPAD_DOWN = 13
const DPAD_LEFT = 14
const DPAD_RIGHT = 15
const CONFIRM_BUTTON = 0
const START_BUTTON = 9
const STICK_THRESHOLD = 0.6

export interface MenuInputFrame {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
  confirm: boolean
  start: boolean
}

/**
 * Edge-triggered gamepad input for canvas menus. Poll once per frame.
 *
 * The first poll after `reset()` only records what is already held, so entering
 * a menu with a button down does not instantly activate it.
 */
export class MenuGamepad {
  private initialized = false
  private up = false
  private down = false
  private left = false
  private right = false
  private confirm = false
  private start = false

  reset() {
    this.initialized = false
  }

  poll(): MenuInputFrame {
    const pad = firstGamepad()
    const pressed = (index: number) => pad?.buttons[index]?.pressed ?? false
    const stickX = pad?.axes[0] ?? 0
    const stickY = pad?.axes[1] ?? 0
    const up = pressed(DPAD_UP) || stickY < -STICK_THRESHOLD
    const down = pressed(DPAD_DOWN) || stickY > STICK_THRESHOLD
    const left = pressed(DPAD_LEFT) || stickX < -STICK_THRESHOLD
    const right = pressed(DPAD_RIGHT) || stickX > STICK_THRESHOLD
    const confirm = pressed(CONFIRM_BUTTON)
    const start = pressed(START_BUTTON)

    if (!this.initialized) {
      this.initialized = true
      this.up = up
      this.down = down
      this.left = left
      this.right = right
      this.confirm = confirm
      this.start = start
      return { up: false, down: false, left: false, right: false, confirm: false, start: false }
    }

    const frame = {
      up: up && !this.up,
      down: down && !this.down,
      left: left && !this.left,
      right: right && !this.right,
      confirm: confirm && !this.confirm,
      start: start && !this.start,
    }

    this.up = up
    this.down = down
    this.left = left
    this.right = right
    this.confirm = confirm
    this.start = start

    return frame
  }
}
