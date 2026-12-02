import { createPerlin3D } from './noise'

export interface CavePoint {
  x: number
  y: number
  z: number
}

export function createCaveNoise() {
  const noise = createPerlin3D(() => 0.371)
  return (point: CavePoint) =>
    noise(point.x * 0.62, point.y * 0.62, point.z * 0.62) * 0.2 +
    noise(point.x * 1.31 + 7.3, point.y * 1.31, point.z * 1.31 - 4.1) * 0.07
}
