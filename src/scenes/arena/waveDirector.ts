import type { EnemySpawn } from '../../arenas/types'
import type { WavePlan } from './waves'

export type WaveAction = { type: 'spawn'; spawn: EnemySpawn; announce: boolean } | { type: 'clear' } | { type: 'none' }

/** Owns wave queues and pacing; the scene performs the actual enemy creation. */
export class WaveDirector {
  private active: EnemySpawn[] = []
  private later: EnemySpawn[][] = []
  private spawnDelay = 0
  private clearDelay = 0
  private waitingForClear = false
  private announceActive = false
  private readonly spawnInterval: number
  private readonly interWaveDelay: number

  constructor(spawnInterval = 1.2, interWaveDelay = 1.4) {
    this.spawnInterval = spawnInterval
    this.interWaveDelay = interWaveDelay
  }

  reset(plan: WavePlan) {
    this.active = [...plan.first]
    this.later = plan.remaining.map((wave) => [...wave])
    this.spawnDelay = 0
    this.clearDelay = 0
    this.waitingForClear = false
    this.announceActive = false
  }

  takeInitialWave() {
    const initial = this.active
    this.active = []
    return initial
  }

  get hasPendingWaves() {
    return this.active.length > 0 || this.later.length > 0 || this.waitingForClear
  }

  tick(dt: number, livingEnemies: boolean): WaveAction {
    if (this.active.length) {
      this.spawnDelay -= dt
      if (this.spawnDelay > 0) return { type: 'none' }

      const spawn = this.active.shift()
      if (!spawn) return { type: 'none' }
      this.spawnDelay = this.active.length ? this.spawnInterval : 0
      return { type: 'spawn', spawn, announce: this.announceActive }
    }

    if (livingEnemies) {
      this.waitingForClear = false
      return { type: 'none' }
    }

    if (this.later.length) {
      if (!this.waitingForClear) {
        this.waitingForClear = true
        this.clearDelay = this.interWaveDelay
      } else {
        this.clearDelay -= dt
      }

      if (this.clearDelay <= 0) {
        this.active = this.later.shift() ?? []
        this.announceActive = true
        this.spawnDelay = 0
        this.waitingForClear = false
      }
      return { type: 'none' }
    }

    return { type: 'clear' }
  }
}
