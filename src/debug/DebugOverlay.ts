import * as THREE from 'three'

interface DebugLineSet {
  lines: THREE.LineSegments
  geometry: THREE.BufferGeometry
}

/**
 * Immediate-mode wireframe overlay for collision, hitboxes and interaction
 * ranges. It is only built while debug mode is enabled.
 */
export class DebugOverlay {
  private readonly scene: THREE.Scene
  private readonly sets = new Map<string, DebugLineSet>()
  private readonly points = new Map<string, number[]>()
  private enabled = false

  constructor(scene: THREE.Scene) {
    this.scene = scene
  }

  get isEnabled() {
    return this.enabled
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled

    for (const set of this.sets.values()) {
      set.lines.visible = enabled
    }

    if (!enabled) {
      this.points.clear()
    }
  }

  begin() {
    if (!this.enabled) {
      return
    }

    this.points.clear()
  }

  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, color = '#ffffff') {
    const x0 = cx - sx * 0.5
    const x1 = cx + sx * 0.5
    const y0 = cy - sy * 0.5
    const y1 = cy + sy * 0.5
    const z0 = cz - sz * 0.5
    const z1 = cz + sz * 0.5
    const points = this.pointsFor(color)
    const push = (x: number, y: number, z: number) => points.push(x, y, z)

    push(x0, y0, z0)
    push(x1, y0, z0)
    push(x1, y0, z0)
    push(x1, y0, z1)
    push(x1, y0, z1)
    push(x0, y0, z1)
    push(x0, y0, z1)
    push(x0, y0, z0)

    push(x0, y1, z0)
    push(x1, y1, z0)
    push(x1, y1, z0)
    push(x1, y1, z1)
    push(x1, y1, z1)
    push(x0, y1, z1)
    push(x0, y1, z1)
    push(x0, y1, z0)

    for (const [x, z] of [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ]) {
      push(x, y0, z)
      push(x, y1, z)
    }
  }

  cylinder(cx: number, cz: number, radius: number, height: number, baseY: number, color = '#ffffff', segments = 12) {
    const points = this.pointsFor(color)
    const top = baseY + height

    for (let index = 0; index < segments; index += 1) {
      const a0 = (index / segments) * Math.PI * 2
      const a1 = ((index + 1) / segments) * Math.PI * 2
      const x0 = cx + Math.cos(a0) * radius
      const z0 = cz + Math.sin(a0) * radius
      const x1 = cx + Math.cos(a1) * radius
      const z1 = cz + Math.sin(a1) * radius

      points.push(x0, baseY, z0, x1, baseY, z1)
      points.push(x0, top, z0, x1, top, z1)
      points.push(x0, baseY, z0, x0, top, z0)
    }
  }

  sphere(cx: number, cy: number, cz: number, radius: number, color = '#ffffff', segments = 8) {
    const points = this.pointsFor(color)

    for (let index = 0; index < segments; index += 1) {
      const a0 = (index / segments) * Math.PI * 2
      const a1 = ((index + 1) / segments) * Math.PI * 2
      const c0 = Math.cos(a0)
      const s0 = Math.sin(a0)
      const c1 = Math.cos(a1)
      const s1 = Math.sin(a1)

      points.push(cx + c0 * radius, cy + s0 * radius, cz, cx + c1 * radius, cy + s1 * radius, cz)
      points.push(cx, cy + s0 * radius, cz + c0 * radius, cx, cy + s1 * radius, cz + c1 * radius)
      points.push(cx + c0 * radius, cy, cz + s0 * radius, cx + c1 * radius, cy, cz + s1 * radius)
    }
  }

  line(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color = '#ffffff') {
    this.pointsFor(color).push(x0, y0, z0, x1, y1, z1)
  }

  commit() {
    if (!this.enabled) {
      return
    }

    for (const [color, values] of this.points) {
      let set = this.sets.get(color)

      if (!set) {
        const material = new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: 0.92,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        })
        const geometry = new THREE.BufferGeometry()
        const lines = new THREE.LineSegments(geometry, material)
        lines.frustumCulled = false
        lines.renderOrder = 1000
        this.scene.add(lines)
        set = { lines, geometry }
        this.sets.set(color, set)
      }

      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(values, 3))
      set.lines.geometry = geometry
      set.geometry.dispose()
      set.geometry = geometry
      set.lines.visible = true
    }

    for (const [color, set] of this.sets) {
      if (!this.points.has(color)) {
        set.lines.visible = false
      }
    }
  }

  dispose() {
    for (const set of this.sets.values()) {
      set.lines.removeFromParent()
      set.geometry.dispose()
      ;(set.lines.material as THREE.Material).dispose()
    }

    this.sets.clear()
    this.points.clear()
  }

  private pointsFor(color: string) {
    let points = this.points.get(color)

    if (!points) {
      points = []
      this.points.set(color, points)
    }

    return points
  }
}
