/** Small seeded 2D Perlin field for deterministic, coherent cave variation. */
export function createPerlin2D(random: () => number) {
  const permutation = Array.from({ length: 256 }, (_, index) => index)
  for (let index = permutation.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    ;[permutation[index], permutation[other]] = [permutation[other]!, permutation[index]!]
  }
  const hash = (x: number, y: number) => permutation[(permutation[x & 255]! + y) & 255]!
  const fade = (value: number) => value * value * value * (value * (value * 6 - 15) + 10)
  const lerp = (a: number, b: number, amount: number) => a + (b - a) * amount
  const gradients = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [Math.SQRT1_2, Math.SQRT1_2],
    [-Math.SQRT1_2, Math.SQRT1_2],
    [Math.SQRT1_2, -Math.SQRT1_2],
    [-Math.SQRT1_2, -Math.SQRT1_2],
  ]
  return (x: number, y: number) => {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const dx = x - x0
    const dy = y - y0
    const dot = (ix: number, iy: number, ox: number, oy: number) => {
      const gradient = gradients[hash(ix, iy) & 7]!
      return gradient[0]! * ox + gradient[1]! * oy
    }
    const u = fade(dx)
    const v = fade(dy)
    return (
      lerp(
        lerp(dot(x0, y0, dx, dy), dot(x0 + 1, y0, dx - 1, dy), u),
        lerp(dot(x0, y0 + 1, dx, dy - 1), dot(x0 + 1, y0 + 1, dx - 1, dy - 1), u),
        v,
      ) * 1.6
    )
  }
}

/** Smooth 3D Perlin field used to roughen spherical cave-carving volumes. */
export function createPerlin3D(random: () => number) {
  const permutation = Array.from({ length: 256 }, (_, index) => index)
  for (let index = permutation.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    ;[permutation[index], permutation[other]] = [permutation[other]!, permutation[index]!]
  }
  const hash = (x: number, y: number, z: number) =>
    permutation[(permutation[(permutation[x & 255]! + y) & 255]! + z) & 255]!
  const fade = (value: number) => value * value * value * (value * (value * 6 - 15) + 10)
  const lerp = (a: number, b: number, amount: number) => a + (b - a) * amount
  const gradients = [
    [1, 1, 0],
    [-1, 1, 0],
    [1, -1, 0],
    [-1, -1, 0],
    [1, 0, 1],
    [-1, 0, 1],
    [1, 0, -1],
    [-1, 0, -1],
    [0, 1, 1],
    [0, -1, 1],
    [0, 1, -1],
    [0, -1, -1],
  ]
  return (x: number, y: number, z: number) => {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const z0 = Math.floor(z)
    const dx = x - x0
    const dy = y - y0
    const dz = z - z0
    const dot = (ix: number, iy: number, iz: number, ox: number, oy: number, oz: number) => {
      const gradient = gradients[hash(ix, iy, iz) % gradients.length]!
      return gradient[0]! * ox + gradient[1]! * oy + gradient[2]! * oz
    }
    const u = fade(dx)
    const v = fade(dy)
    const w = fade(dz)
    const lower = lerp(
      lerp(dot(x0, y0, z0, dx, dy, dz), dot(x0 + 1, y0, z0, dx - 1, dy, dz), u),
      lerp(dot(x0, y0 + 1, z0, dx, dy - 1, dz), dot(x0 + 1, y0 + 1, z0, dx - 1, dy - 1, dz), u),
      v,
    )
    const upper = lerp(
      lerp(dot(x0, y0, z0 + 1, dx, dy, dz - 1), dot(x0 + 1, y0, z0 + 1, dx - 1, dy, dz - 1), u),
      lerp(dot(x0, y0 + 1, z0 + 1, dx, dy - 1, dz - 1), dot(x0 + 1, y0 + 1, z0 + 1, dx - 1, dy - 1, dz - 1), u),
      v,
    )
    return lerp(lower, upper, w) * 0.62
  }
}
