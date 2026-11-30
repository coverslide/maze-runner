const smoothstep = (value: number) => value * value * (3 - 2 * value)

export function outdoorTunnelBlend(
  along: number,
  across: number,
  radius: number,
  width: number,
  flatWidth: number,
): number {
  if (along < 0 || along > radius + 12 || width <= 0) {
    return 0
  }

  const lateral = Math.abs(across)
  const flatHalfWidth = flatWidth / 2
  const outerHalfWidth = width / 2

  const lateralBlend =
    lateral <= flatHalfWidth
      ? 1
      : lateral >= outerHalfWidth
        ? 0
        : 1 - smoothstep((lateral - flatHalfWidth) / Math.max(0.001, outerHalfWidth - flatHalfWidth))
  const endBlend = along <= radius + 4 ? 1 : 1 - smoothstep((along - radius - 4) / 8)
  return lateralBlend * endBlend
}

/** Steep exterior wall that begins beyond the flat, playable boundary. */
export function outdoorBowlHeight(
  distance: number,
  radius: number,
  tunnelAlong: number,
  tunnelAcross: number,
  tunnelWidth: number,
  tunnelFlatWidth: number,
): number {
  const rimHeight = 9
  const rimWidth = 8
  const beyondBoundary = Math.max(0, distance - radius)
  const height =
    rimHeight * smoothstep(Math.min(1, beyondBoundary / rimWidth)) +
    4 * smoothstep(Math.min(1, Math.max(0, beyondBoundary - rimWidth) / 26))

  const tunnelBlend = outdoorTunnelBlend(tunnelAlong, tunnelAcross, radius, tunnelWidth, tunnelFlatWidth)
  return height * (1 - tunnelBlend)
}
