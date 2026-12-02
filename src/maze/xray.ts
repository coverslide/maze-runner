import * as THREE from 'three'

export interface Point3 {
  x: number
  y: number
  z: number
}

export function segmentIntersectsSolid(
  start: Point3,
  end: Point3,
  signedDistance: (point: Point3) => number,
  maxStep = 0.18,
) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const dz = end.z - start.z
  const distance = Math.hypot(dx, dy, dz)
  const steps = Math.max(2, Math.ceil(distance / maxStep))
  const sample = { x: 0, y: 0, z: 0 }

  for (let step = 1; step < steps; step++) {
    const amount = step / steps
    sample.x = start.x + dx * amount
    sample.y = start.y + dy * amount
    sample.z = start.z + dz * amount
    if (signedDistance(sample) < 0) return true
  }

  return false
}

type MaterialState = {
  mesh: THREE.Mesh
  original: THREE.Material | THREE.Material[]
  renderOrder: number
}

/** Swaps the source materials for a depth-independent colored ghost when occluded. */
export class XRayOverlay {
  private readonly materials: MaterialState[] = []
  private readonly overlayMaterial: THREE.MeshBasicMaterial
  private visible = false

  constructor(root: THREE.Object3D, color: number) {
    this.overlayMaterial = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.76,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
    root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        this.materials.push({ mesh: object, original: object.material, renderOrder: object.renderOrder })
      }
    })
  }

  setVisible(visible: boolean) {
    if (visible === this.visible) return
    this.visible = visible
    for (const state of this.materials) {
      state.mesh.material = visible ? this.overlayMaterial : state.original
      state.mesh.renderOrder = visible ? 1000 : state.renderOrder
    }
  }

  dispose() {
    this.setVisible(false)
    this.overlayMaterial.dispose()
  }
}
