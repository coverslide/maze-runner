export interface Vec3Like {
  x: number
  y: number
  z: number
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/**
 * Flight time used by enemy projectile aiming. Arcing shots clamp the time so
 * long lobs still get enough horizontal speed; straight shots use the exact
 * horizontal/speed time.
 */
export function ballisticFlightTime(horizontalDistance: number, speed: number, gravity: number) {
  const pace = Math.max(1, speed)

  return gravity > 0 ? clamp(horizontalDistance / pace, 0.32, 1.5) : horizontalDistance / pace
}

/**
 * Solves the velocity needed to pass through `target` from `origin`.
 * `gravity` is positive downward. With gravity this produces an arc; with
 * gravity = 0 it is a direct shot.
 */
export function solveBallisticVelocity(origin: Vec3Like, target: Vec3Like, speed: number, gravity: number): Vec3Like {
  const dx = target.x - origin.x
  const dz = target.z - origin.z
  const horizontal = Math.hypot(dx, dz)
  const dy = target.y - origin.y

  if (horizontal < 0.001) {
    return { x: 0, y: Math.sign(dy || 1) * speed, z: 0 }
  }

  const flight = ballisticFlightTime(horizontal, speed, gravity)

  return {
    x: dx / flight,
    y: (dy + 0.5 * gravity * flight * flight) / flight,
    z: dz / flight,
  }
}
