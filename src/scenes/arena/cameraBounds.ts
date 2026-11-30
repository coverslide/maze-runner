export interface CameraRectangleBounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export interface CameraCylinderBounds {
  x: number
  z: number
  radius: number
}

/** Keep a camera inside the rectangular or circular playable boundary. */
export const clampCameraToBounds = (
  x: number,
  z: number,
  bounds: CameraRectangleBounds | CameraCylinderBounds,
  margin: number,
) => {
  if ('radius' in bounds) {
    const radius = Math.max(0, bounds.radius - margin)
    const dx = x - bounds.x
    const dz = z - bounds.z
    const distance = Math.hypot(dx, dz)

    if (distance <= radius || distance === 0) return { x, z }
    const scale = radius / distance
    return { x: bounds.x + dx * scale, z: bounds.z + dz * scale }
  }

  const clampAxis = (value: number, min: number, max: number) => {
    const lower = min + margin
    const upper = max - margin
    if (lower > upper) return (min + max) / 2
    return Math.min(upper, Math.max(lower, value))
  }

  return {
    x: clampAxis(x, bounds.minX, bounds.maxX),
    z: clampAxis(z, bounds.minZ, bounds.maxZ),
  }
}
