import { describe, expect, it } from 'vitest'
import { PerformanceQuality } from './quality'

describe('PerformanceQuality', () => {
  it('keeps high quality at a stable frame rate', () => {
    const quality = new PerformanceQuality('high')

    for (let index = 0; index < 300; index += 1) {
      quality.update(1 / 60)
    }

    expect(quality.currentLevel).toBe('high')
  })

  it('steps down when the game stays slow', () => {
    const quality = new PerformanceQuality('high')

    let steps = 0

    while (quality.currentLevel === 'high' && steps < 300) {
      quality.update(1 / 30)
      steps += 1
    }

    expect(quality.currentLevel).toBe('balanced')

    while (quality.currentLevel === 'balanced' && steps < 600) {
      quality.update(1 / 30)
      steps += 1
    }

    expect(quality.currentLevel).toBe('low')
  })

  it('steps back up after a sustained recovery', () => {
    const quality = new PerformanceQuality('low')

    for (let index = 0; index < 600; index += 1) {
      quality.update(1 / 60)
    }

    expect(quality.currentLevel).toBe('balanced')

    for (let index = 0; index < 600; index += 1) {
      quality.update(1 / 60)
    }

    expect(quality.currentLevel).toBe('high')
  })

  it('disables the expensive effects at low quality', () => {
    const quality = new PerformanceQuality('low')
    expect(quality.settings.particleScale).toBeLessThan(0.5)
    expect(quality.settings.glows).toBe(false)
    expect(quality.settings.shadows).toBe(false)
    expect(quality.settings.weaponTrail).toBe(false)
  })
})
