/** Returns the first connected gamepad, if any. */
export function firstGamepad(): Gamepad | undefined {
  const pads = navigator.getGamepads?.()

  if (!pads) {
    return undefined
  }

  for (const pad of pads) {
    if (pad) {
      return pad
    }
  }

  return undefined
}

/** True when any gamepad button is currently held (or an analog button is pressed in). */
export function anyButtonPressed(pad: Gamepad | undefined): boolean {
  return Boolean(pad && pad.buttons.some((button) => button.pressed || button.value > 0.5))
}
