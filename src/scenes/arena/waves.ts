import { createRng, hashString } from '../../arenas/random'
import type { EnemySpawn } from '../../arenas/types'

export interface WavePlan {
  first: EnemySpawn[]
  remaining: EnemySpawn[][]
}

/** Deterministically split an arena roster into an initial wave and later waves. */
export const createWavePlan = (
  enemies: EnemySpawn[],
  seed: string | number,
  arenaIndex: number,
  cylinder?: { x: number; z: number; radius: number },
): WavePlan => {
  const available = cylinder
    ? enemies.filter(
        (enemy) => Math.hypot(enemy.x + 0.5 - cylinder.x, enemy.z + 0.5 - cylinder.z) <= cylinder.radius - 1.5,
      )
    : enemies

  if (!available.length) return { first: [], remaining: [] }

  const rng = createRng(hashString(`${seed}:${arenaIndex}:waves`))
  const maxWaves = arenaIndex === 0 ? 1 : Math.min(3, 1 + Math.ceil(arenaIndex / 3))
  const waveCount = Math.min(available.length, 1 + Math.floor(rng() * maxWaves))
  const baseSize = Math.floor(available.length / waveCount)
  const extra = available.length % waveCount
  const waves: EnemySpawn[][] = []
  let cursor = 0

  for (let wave = 0; wave < waveCount; wave += 1) {
    const size = baseSize + (wave < extra ? 1 : 0)
    waves.push(available.slice(cursor, cursor + size))
    cursor += size
  }

  return { first: waves.shift() ?? [], remaining: waves }
}

export const arrivalDistanceForArena = (width: number, depth: number, minimum = 6, maximum = 16, ratio = 0.4) =>
  Math.min(Math.max(Math.min(width, depth) * ratio, minimum), maximum)
