import { describe, expect, it } from 'vitest'
import type { EnemySpawn } from '../../arenas/types'
import { WaveDirector } from './waveDirector'

const spawn = (x: number): EnemySpawn => ({ monster: 'draugr', x, z: 0 })

describe('WaveDirector', () => {
  it('returns the arrival wave without inter-spawn delays', () => {
    const director = new WaveDirector()
    director.reset({ first: [spawn(1), spawn(2)], remaining: [] })
    expect(director.takeInitialWave()).toEqual([spawn(1), spawn(2)])
    expect(director.hasPendingWaves).toBe(false)
  })

  it('paces later spawns and announces every spawn in the arriving wave', () => {
    const director = new WaveDirector(1, 1)
    director.reset({ first: [], remaining: [[spawn(3), spawn(4)]] })

    expect(director.tick(0, false)).toEqual({ type: 'none' })
    expect(director.tick(1, false)).toEqual({ type: 'none' })
    expect(director.tick(0, false)).toEqual({ type: 'spawn', spawn: spawn(3), announce: true })
    expect(director.tick(0.5, false)).toEqual({ type: 'none' })
    expect(director.tick(0.5, false)).toEqual({ type: 'spawn', spawn: spawn(4), announce: true })
  })

  it('waits for active enemies before beginning the inter-wave timer', () => {
    const director = new WaveDirector(1, 1)
    director.reset({ first: [], remaining: [[spawn(2)]] })
    director.tick(0, false)
    expect(director.tick(5, true)).toEqual({ type: 'none' })
    expect(director.tick(0.5, false)).toEqual({ type: 'none' })
    expect(director.tick(0.5, false)).toEqual({ type: 'none' })
    expect(director.tick(0.5, false)).toEqual({ type: 'none' })
    expect(director.tick(0, false)).toEqual({ type: 'spawn', spawn: spawn(2), announce: true })
  })

  it('reports clear only after all waves have spawned and enemies are gone', () => {
    const director = new WaveDirector()
    director.reset({ first: [spawn(1)], remaining: [] })
    director.takeInitialWave()
    expect(director.tick(0, true)).toEqual({ type: 'none' })
    expect(director.tick(0, false)).toEqual({ type: 'clear' })
  })
})
