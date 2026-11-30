/** Small seeded Perlin-style value noise (no external runtime dependency). */
export function createNoise(seed: number) {
  const permutation = new Uint8Array(512)
  let state = seed >>> 0

  const next = () => {
    state = Math.imul(state ^ (state >>> 15), 2246822519)
    state = Math.imul(state ^ (state >>> 13), 3266489917)
    return ((state ^= state >>> 16) >>> 0) / 4294967296
  }

  for (let index = 0; index < 256; index += 1) {
    permutation[index] = index
  }

  for (let index = 255; index > 0; index -= 1) {
    const swap = Math.floor(next() * (index + 1))
    ;[permutation[index], permutation[swap]] = [permutation[swap], permutation[index]]
  }

  for (let index = 0; index < 256; index += 1) {
    permutation[256 + index] = permutation[index]
  }

  const fade = (value: number) => value * value * value * (value * (value * 6 - 15) + 10)
  const lerp = (value: number, a: number, b: number) => a + value * (b - a)
  const hash = (x: number, y: number) => permutation[(permutation[x & 255] + y) & 255] / 255
  const valueNoise = (x: number, y: number) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = x - xi
    const yf = y - yi
    const u = fade(xf)
    const v = fade(yf)
    return lerp(v, lerp(u, hash(xi, yi), hash(xi + 1, yi)), lerp(u, hash(xi, yi + 1), hash(xi + 1, yi + 1)))
  }

  return (x: number, z: number) => valueNoise(x, z) * 2 - 1
}
