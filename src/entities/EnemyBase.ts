import { THREE } from '@enable3d/phaser-extension'
import type { GameScene3D } from '../scenes/GameScene3D'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { ModelEntity } from './ModelEntity'
import type { MonsterAction, MonsterDefinition } from '../enemies/monsters'

/**
 * Common enemy actor. Game code calls semantic actions and the monster
 * definition resolves them against that model's animation clips. Individual
 * monsters can still extend this class or branch on `definition.id` in the
 * arena when they need bespoke behaviour.
 */
export class EnemyBase extends ModelEntity {
  private readonly definition: MonsterDefinition

  protected constructor(
    scene: GameScene3D,
    object: THREE.Object3D,
    animations: THREE.AnimationClip[],
    definition: MonsterDefinition,
  ) {
    super(scene, object, animations)
    this.definition = definition
  }

  /** Loads the monster's model (cached across spawns) and clones it. */
  static async loadEnemy(scene: GameScene3D, definition: MonsterDefinition): Promise<EnemyBase> {
    const template = await ModelEntity.loadTemplate(definition.modelPath)
    const object = cloneSkeleton(template.scene)
    return new EnemyBase(scene, object, template.animations, definition)
  }

  get monsterId() {
    return this.definition.id
  }

  get monster() {
    return this.definition
  }

  playIdle() {
    return this.playAction('idle')
  }

  playWalk() {
    return this.playAction('walk')
  }

  playJump() {
    return this.playAction('jump')
  }

  playDuck() {
    return this.playAction('duck')
  }

  playRun() {
    return this.playAction('run')
  }

  playAttack() {
    return this.playAction('attack')
  }

  playDeath() {
    const binding = this.definition.animations.death
    const clips = binding.clips
      .map((name) => this.getAnimationClip(name))
      .filter((clip): clip is THREE.AnimationClip => clip !== undefined)
    const clip = clips[Math.floor(Math.random() * clips.length)]
    return clip ? this.playAnimation(clip, binding) : this.playAction('death')
  }

  playHit() {
    return this.playAction('hit')
  }

  playDance() {
    return this.playAction('dance')
  }

  playAction(action: MonsterAction) {
    const binding = this.definition.animations[action]

    for (const clip of binding.clips) {
      if (this.playAnimation(clip, binding)) {
        return true
      }
    }

    return this.playAnimationMatching(action, binding)
  }
}
