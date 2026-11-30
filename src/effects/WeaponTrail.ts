import { THREE } from '@enable3d/phaser-extension'

const MAX_SAMPLES = 32
const SAMPLE_LIFETIME = 0.22
const MIN_SAMPLE_DISTANCE = 0.025

interface TrailSample {
  tip: THREE.Vector3
  inner: THREE.Vector3
  age: number
}

/**
 * Ribbon of translucent quads that follows a weapon's tip through a swing.
 * Samples are kept for a fraction of a second and fade toward the back of the
 * trail, so the mesh traces the actual path of the held model rather than a
 * fixed attack arc.
 */
export class WeaponTrail {
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private readonly positions = new Float32Array(MAX_SAMPLES * 2 * 3)
  private readonly colors = new Float32Array(MAX_SAMPLES * 2 * 3)
  private readonly color = new THREE.Color('#ffd166')
  private readonly samples: TrailSample[] = []
  private disposed = false
  private enabled = true

  constructor(scene: THREE.Scene, color: string) {
    const geometry = new THREE.BufferGeometry()
    const positionAttribute = new THREE.BufferAttribute(this.positions, 3)
    const colorAttribute = new THREE.BufferAttribute(this.colors, 3)
    positionAttribute.setUsage(THREE.DynamicDrawUsage)
    colorAttribute.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', positionAttribute)
    geometry.setAttribute('color', colorAttribute)

    const indices = new Uint16Array((MAX_SAMPLES - 1) * 6)

    for (let index = 0; index < MAX_SAMPLES - 1; index += 1) {
      const inner = index * 2
      const tip = inner + 1
      const nextInner = inner + 2
      const nextTip = inner + 3
      const offset = index * 6
      indices[offset] = inner
      indices[offset + 1] = tip
      indices[offset + 2] = nextInner
      indices[offset + 3] = tip
      indices[offset + 4] = nextTip
      indices[offset + 5] = nextInner
    }

    geometry.setIndex(new THREE.BufferAttribute(indices, 1))
    geometry.setDrawRange(0, 0)

    this.color.set(color)
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 10
    this.mesh.visible = false
    scene.add(this.mesh)
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled

    if (!enabled) {
      this.reset()
    }
  }

  /** Drops every sample, e.g. when a new swing begins or the player dies. */
  reset() {
    this.samples.length = 0
    this.mesh.visible = false
    this.mesh.geometry.setDrawRange(0, 0)
  }

  /**
   * Ages existing samples and optionally appends the weapon's current tip and
   * inner edge. Passing no points lets the trail fade out after a swing.
   */
  update(dt: number, tip?: THREE.Vector3, inner?: THREE.Vector3) {
    if (this.disposed || !this.enabled) {
      return
    }

    for (const sample of this.samples) {
      sample.age += dt
    }

    while (this.samples.length && (this.samples[0]?.age ?? 0) > SAMPLE_LIFETIME) {
      this.samples.shift()
    }

    if (tip && inner) {
      const last = this.samples[this.samples.length - 1]

      if (!last) {
        this.samples.push({ tip: tip.clone(), inner: inner.clone(), age: 0 })
      } else if (last.tip.distanceToSquared(tip) >= MIN_SAMPLE_DISTANCE * MIN_SAMPLE_DISTANCE) {
        this.samples.push({ tip: tip.clone(), inner: inner.clone(), age: 0 })

        if (this.samples.length > MAX_SAMPLES) {
          this.samples.shift()
        }
      } else {
        // Keep the newest endpoint on the weapon when it is moving slowly.
        last.tip.copy(tip)
        last.inner.copy(inner)
      }
    }

    this.rebuild()
  }

  dispose() {
    if (this.disposed) {
      return
    }

    this.disposed = true
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }

  private rebuild() {
    const count = this.samples.length

    if (count < 2) {
      this.mesh.visible = false
      this.mesh.geometry.setDrawRange(0, 0)
      return
    }

    let offset = 0

    for (const sample of this.samples) {
      const fade = Math.max(0, 1 - sample.age / SAMPLE_LIFETIME)
      const intensity = fade * fade

      this.positions[offset] = sample.inner.x
      this.positions[offset + 1] = sample.inner.y
      this.positions[offset + 2] = sample.inner.z
      this.colors[offset] = this.color.r * intensity
      this.colors[offset + 1] = this.color.g * intensity
      this.colors[offset + 2] = this.color.b * intensity
      offset += 3

      this.positions[offset] = sample.tip.x
      this.positions[offset + 1] = sample.tip.y
      this.positions[offset + 2] = sample.tip.z
      this.colors[offset] = this.color.r * intensity
      this.colors[offset + 1] = this.color.g * intensity
      this.colors[offset + 2] = this.color.b * intensity
      offset += 3
    }

    this.mesh.geometry.setDrawRange(0, (count - 1) * 6)
    this.mesh.geometry.getAttribute('position').needsUpdate = true
    this.mesh.geometry.getAttribute('color').needsUpdate = true
    this.mesh.visible = true
  }
}
