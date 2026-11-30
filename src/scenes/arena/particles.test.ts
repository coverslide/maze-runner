import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { ParticleSystem } from './particles'

vi.mock('./textures', () => ({
  getParticleTexture: () => ({ isTexture: true }),
}))

describe('ParticleSystem', () => {
  it('adds a burst and removes it after its duration', () => {
    const scene = new THREE.Scene()
    const particles = new ParticleSystem(scene)

    particles.spawn(0, 1, 0, '#ffd166', 4, 1, 0.5)
    expect(scene.children).toHaveLength(1)

    particles.update(0.6)
    expect(scene.children).toHaveLength(0)
  })

  it('scales particle count and caps active bursts at low quality', () => {
    const scene = new THREE.Scene()
    const particles = new ParticleSystem(scene)
    particles.setQuality(0.5, 2, 6)

    particles.spawn(0, 0, 0, '#ffffff', 10, 1, 10)
    const points = scene.children[0] as THREE.Points
    expect(points.geometry.getAttribute('position').count).toBe(5)

    particles.spawn(0, 0, 0, '#ffffff', 10, 1, 10)
    expect(scene.children.length).toBe(2)

    particles.spawn(0, 0, 0, '#ffffff', 10, 1, 10)
    expect(scene.children.length).toBe(2)
  })

  it('clears all active bursts', () => {
    const scene = new THREE.Scene()
    const particles = new ParticleSystem(scene)

    particles.spawn(0, 0, 0, '#ffffff', 2, 1, 10)
    particles.spawn(1, 0, 1, '#ffffff', 2, 1, 10)
    expect(scene.children).toHaveLength(2)

    particles.clear()
    expect(scene.children).toHaveLength(0)
  })
})
