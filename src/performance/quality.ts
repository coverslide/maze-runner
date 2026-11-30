export type QualityLevel = 'high' | 'balanced' | 'low'

export interface QualitySettings {
  particleScale: number
  maxBursts: number
  maxParticles: number
  glows: boolean
  shadows: boolean
  weaponTrail: boolean
}

const SETTINGS: Record<QualityLevel, QualitySettings> = {
  high: {
    particleScale: 1,
    maxBursts: 40,
    maxParticles: 1200,
    glows: true,
    shadows: true,
    weaponTrail: true,
  },
  balanced: {
    particleScale: 0.7,
    maxBursts: 28,
    maxParticles: 700,
    glows: true,
    shadows: true,
    weaponTrail: true,
  },
  low: {
    particleScale: 0.4,
    maxBursts: 16,
    maxParticles: 350,
    glows: false,
    shadows: false,
    weaponTrail: false,
  },
}

const LOW_WINDOW = 2
const HIGH_WINDOW = 8

/**
 * Lightweight adaptive quality controller. It watches the real frame rate and
 * drops effects in stages when the game is consistently slow.
 */
export class PerformanceQuality {
  private level: QualityLevel = 'high'
  private averageFps = 60
  private lowTime = 0
  private highTime = 0

  constructor(level?: QualityLevel) {
    if (level) {
      this.level = level
      return
    }

    if (typeof navigator === 'undefined') {
      return
    }

    const cores = navigator.hardwareConcurrency ?? 8
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8

    if (cores <= 2 || memory <= 2) {
      this.level = 'low'
    } else if (cores <= 4 || memory <= 4) {
      this.level = 'balanced'
    }
  }

  get currentLevel() {
    return this.level
  }

  get settings() {
    return SETTINGS[this.level]
  }

  /** Returns true when the quality level changed. */
  update(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return false
    }

    const fps = 1 / dt
    this.averageFps = this.averageFps * 0.9 + fps * 0.1

    if (this.averageFps < 42) {
      this.lowTime += dt
      this.highTime = 0
    } else if (this.averageFps > 55) {
      this.highTime += dt
      this.lowTime = 0
    } else {
      this.lowTime = 0
      this.highTime = 0
    }

    const before = this.level

    if (this.lowTime > LOW_WINDOW) {
      if (this.level === 'high') {
        this.level = 'balanced'
        this.lowTime = 0
      } else if (this.level === 'balanced' && this.averageFps < 32) {
        this.level = 'low'
        this.lowTime = 0
      }
    } else if (this.highTime > HIGH_WINDOW) {
      if (this.level === 'low') {
        this.level = 'balanced'
        this.highTime = 0
      } else if (this.level === 'balanced') {
        this.level = 'high'
        this.highTime = 0
      }
    }

    return before !== this.level
  }
}
