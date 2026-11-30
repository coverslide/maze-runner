import * as THREE from 'three'
import { getParticleTexture } from './textures'

interface ParticleBurst {
  points: THREE.Points
  velocities: Float32Array
  age: number
  duration: number
  material: THREE.PointsMaterial
}

/** Short-lived additive particle bursts used for hits, fire, loot and impacts. */
export class ParticleSystem {
  private readonly scene: THREE.Scene
  private readonly bursts: ParticleBurst[] = []
  private scale = 1
  private maxBursts = 40
  private maxParticles = 1200
  private activeParticles = 0

  constructor(scene: THREE.Scene) {
    this.scene = scene
  }

  setQuality(scale: number, maxBursts: number, maxParticles: number) {
    this.scale = Math.min(Math.max(scale, 0.1), 1)
    this.maxBursts = Math.max(1, Math.floor(maxBursts))
    this.maxParticles = Math.max(1, Math.floor(maxParticles))
  }

  spawn(
    x: number,
    y: number,
    z: number,
    color: string,
    count: number,
    speed: number,
    duration: number,
    sizeMultiplier = 1,
  ) {
    if (this.bursts.length >= this.maxBursts || this.activeParticles >= this.maxParticles) {
      return
    }

    const particleCount = Math.max(
      1,
      Math.min(this.maxParticles - this.activeParticles, Math.round(count * this.scale)),
    )
    const positions = new Float32Array(particleCount * 3)
    const velocities = new Float32Array(particleCount * 3)

    for (let index = 0; index < particleCount; index += 1) {
      const angle = Math.random() * Math.PI * 2
      const outward = (0.4 + Math.random() * 0.9) * speed
      const upward = (0.3 + Math.random() * 0.9) * speed

      velocities[index * 3] = Math.cos(angle) * outward
      velocities[index * 3 + 1] = upward + 0.8
      velocities[index * 3 + 2] = Math.sin(angle) * outward
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const material = new THREE.PointsMaterial({
      color,
      map: getParticleTexture(),
      size: 0.26 * speed * sizeMultiplier,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      toneMapped: false,
    })
    const points = new THREE.Points(geometry, material)
    points.position.set(x, y, z)
    this.scene.add(points)
    this.activeParticles += particleCount
    this.bursts.push({ points, velocities, age: 0, duration, material })
  }

  update(dt: number) {
    for (let index = this.bursts.length - 1; index >= 0; index -= 1) {
      const burst = this.bursts[index]
      burst.age += dt
      const ratio = burst.age / burst.duration
      const positions = burst.points.geometry.getAttribute('position') as THREE.BufferAttribute

      for (let particle = 0; particle < positions.count; particle += 1) {
        const offset = particle * 3
        burst.velocities[offset + 1] -= 6 * dt
        positions.setXYZ(
          particle,
          positions.getX(particle) + burst.velocities[offset] * dt,
          positions.getY(particle) + burst.velocities[offset + 1] * dt,
          positions.getZ(particle) + burst.velocities[offset + 2] * dt,
        )
      }

      positions.needsUpdate = true
      burst.material.opacity = Math.max(0, 1 - ratio)

      if (ratio >= 1) {
        this.scene.remove(burst.points)
        burst.points.geometry.dispose()
        burst.material.dispose()
        this.activeParticles = Math.max(0, this.activeParticles - positions.count)
        this.bursts.splice(index, 1)
      }
    }
  }

  clear() {
    for (const burst of this.bursts) {
      this.scene.remove(burst.points)
      burst.points.geometry.dispose()
      burst.material.dispose()
    }

    this.bursts.length = 0
    this.activeParticles = 0
  }
}
