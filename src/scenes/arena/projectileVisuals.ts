import * as THREE from 'three'
import type { GameScene3D } from '../GameScene3D'
import { ItemEntity } from '../../entities/ItemEntity'
import { disposeObject3D } from './geometry'

/** Builds and disposes projectile meshes, reusing the shared arrow model. */
export class ProjectileVisuals {
  private readonly scene: GameScene3D
  private arrowTemplate: THREE.Object3D | undefined

  constructor(scene: GameScene3D) {
    this.scene = scene
  }

  async prepareArrow() {
    if (this.arrowTemplate) {
      return
    }

    const template = await ItemEntity.loadTemplate('./assets/items/Arrow.glb')
    this.arrowTemplate = template.scene
  }

  create(projectile: { color: string; modelPath?: string }, radius: number) {
    if (projectile.modelPath && this.arrowTemplate) {
      const arrow = this.arrowTemplate.clone(true)
      arrow.userData.sharedGeometry = true
      arrow.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) {
          return
        }

        const source = child.material
        child.material = Array.isArray(source) ? source.map((material) => material.clone()) : source.clone()
      })
      const size = new THREE.Box3().setFromObject(arrow).getSize(new THREE.Vector3())
      const largest = Math.max(size.x, size.y, size.z) || 1
      arrow.scale.multiplyScalar(0.8 / largest)
      return arrow
    }

    return new THREE.Mesh(
      new THREE.SphereGeometry(radius, 10, 10),
      new THREE.MeshBasicMaterial({ color: projectile.color, toneMapped: false }),
    )
  }

  dispose(object: THREE.Object3D) {
    this.scene.third.scene.remove(object)
    disposeObject3D(object, !object.userData.sharedGeometry)
  }
}
