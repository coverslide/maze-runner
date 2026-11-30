/** Return the closest eligible target strictly inside the interaction range. */
export const nearestTarget = <T>(
  targets: Iterable<T>,
  origin: { x: number; z: number },
  range: number,
  position: (target: T) => { x: number; z: number } | undefined,
): T | undefined => {
  let nearest: T | undefined
  let nearestDistance = range

  for (const target of targets) {
    const point = position(target)
    if (!point) continue
    const distance = Math.hypot(origin.x - point.x, origin.z - point.z)
    if (distance < nearestDistance) {
      nearest = target
      nearestDistance = distance
    }
  }

  return nearest
}
