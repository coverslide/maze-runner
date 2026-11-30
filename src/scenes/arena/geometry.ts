import * as THREE from 'three'
import type { TestTerrain } from '../../arenas/terrain'

/** Height lookup used for props, pickups, enemies and effects. */
export function groundHeightAt(terrain: TestTerrain | undefined, x: number, z: number, fallback = 1) {
  return terrain?.heightAt(x, z) ?? fallback
}

/**
 * Dispose the geometries/materials under a generated object. Shared GLB
 * geometries must be left alone because other clones still reference them.
 */
export function disposeObject3D(object: THREE.Object3D, disposeGeometry = true) {
  const materials = new Set<THREE.Material>()

  object.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      if (disposeGeometry) {
        child.geometry.dispose()
      }

      const entries = Array.isArray(child.material) ? child.material : [child.material]

      for (const material of entries) {
        materials.add(material)
      }
    } else if (child instanceof THREE.Sprite) {
      materials.add(child.material)
    }
  })

  for (const material of materials) {
    material.dispose()
  }
}
