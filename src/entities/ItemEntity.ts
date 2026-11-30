import type { GameScene3D } from '../scenes/GameScene3D'
import { ModelEntity } from './ModelEntity'

/** A static item/prop backed by a GLB. Used for held weapons. */
export class ItemEntity extends ModelEntity {
  static async loadItem(scene: GameScene3D, modelPath: string): Promise<ItemEntity> {
    const template = await ModelEntity.loadTemplate(modelPath)
    return new ItemEntity(scene, template.scene.clone(true), template.animations)
  }
}
