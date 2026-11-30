import { THREE } from '@enable3d/phaser-extension'
import type { GameScene3D } from '../scenes/GameScene3D'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { AnimationOptions } from './AnimatedEntity'
import { ModelEntity } from './ModelEntity'
import type { PlayerAction, PlayerCharacter } from '../players/characters'

/**
 * Shared player behaviour. Game code asks for semantic actions (idle, walk,
 * jump, attack, death); the character definition maps those to whatever clips
 * its model uses. This lets the model vary by sex without changing
 * the arena or animation call sites.
 */
export class PlayerBase extends ModelEntity {
  private readonly character: PlayerCharacter
  private interactLoopClip: THREE.AnimationClip | undefined

  protected constructor(
    scene: GameScene3D,
    object: THREE.Object3D,
    animations: THREE.AnimationClip[],
    character: PlayerCharacter,
  ) {
    super(scene, object, animations)
    this.character = character
  }

  /** Loads the character's model (cached across players) and clones it. */
  static async loadCharacter(scene: GameScene3D, character: PlayerCharacter): Promise<PlayerBase> {
    const [template, animationTemplate] = await Promise.all([
      ModelEntity.loadTemplate(character.modelPath),
      character.animationPath ? ModelEntity.loadTemplate(character.animationPath) : Promise.resolve(undefined),
    ])
    const object = cloneSkeleton(template.scene)
    return new PlayerBase(scene, object, animationTemplate?.animations ?? template.animations, character)
  }

  get characterId() {
    return this.character.id
  }

  playIdle() {
    return this.playAction('idle')
  }

  playIdleGun() {
    return this.playAction('idleGun')
  }

  playWalk() {
    return this.playAction('walk')
  }

  playRun() {
    return this.playAction('run')
  }

  playRunBack() {
    return this.playAction('runBack')
  }

  playRunLeft() {
    return this.playAction('runLeft')
  }

  playRunRight() {
    return this.playAction('runRight')
  }

  playJump() {
    return this.playAction('jump')
  }

  playAttack(mode: 'slash' | 'shoot' = 'slash', duration?: number) {
    const action = mode === 'shoot' ? 'shoot' : 'attack'
    const binding = this.character.animations[action]
    const clip = binding.clips.map((name) => this.getAnimationClip(name)).find((candidate) => candidate !== undefined)
    const timeScale = duration && clip ? clip.duration / duration : 1

    return this.playAction(action, { timeScale, restart: true })
  }

  playMeleeAttack(strong: boolean, comboIndex: number, unarmed = false) {
    if (unarmed) {
      const name = strong ? 'UAL1_Kick' : comboIndex % 2 ? 'UAL1_Punch_Cross' : 'UAL1_Punch_Jab'
      const clip = this.getAnimationClip(name)

      if (clip) {
        this.playAnimation(clip, { loop: false, clampWhenFinished: true, restart: true })
        return undefined
      }
    }

    const prefix = strong ? 'Heavy' : 'Light'
    const letter = ['A', 'B', 'C'][comboIndex % 3]
    const attack = `UAL2_Sword_${prefix}_${letter}`
    const recovery =
      prefix === 'Light' && letter === 'C' ? 'UAL2_SwordLight_C_Rec' : `UAL2_Sword_${prefix}_${letter}_Rec`
    const clip = this.getAnimationClip(attack)

    if (clip) {
      this.playAnimation(clip, {
        loop: false,
        clampWhenFinished: true,
        restart: true,
      })
      return recovery
    }

    this.playAttack('slash')
    return recovery
  }

  playSwordRecovery(name: string) {
    const clip = this.getAnimationClip(name)
    return clip
      ? this.playAnimation(clip, { loop: false, clampWhenFinished: true, restart: true })
      : this.playAction('idle')
  }

  playRoll(duration?: number) {
    const binding = this.character.animations.roll
    const clip = binding.clips.map((name) => this.getAnimationClip(name)).find((candidate) => candidate !== undefined)
    // At 1x the clip runs much longer than the roll's movement window, so it
    // reads sluggish; fitting the entire clip into the window reads frantic.
    // Settle between the natural and fitted playback rates.
    const fittedScale = duration && clip ? clip.duration / duration : 1
    const timeScale = (1 + fittedScale) / 2

    return this.playAction('roll', { timeScale })
  }

  playInteract(loopSeconds = 0.5) {
    const binding = this.character.animations.interact
    const clip = binding.clips.map((name) => this.getAnimationClip(name)).find((candidate) => candidate !== undefined)

    if (!clip) {
      return this.playAction('interact')
    }

    const loopName = `${clip.name}:use-loop`

    if (!this.interactLoopClip || this.interactLoopClip.name !== loopName) {
      const fps = 30
      const endFrame = Math.max(1, Math.min(Math.round(clip.duration * fps) - 1, Math.round(loopSeconds * fps)))
      this.interactLoopClip = THREE.AnimationUtils.subclip(clip, loopName, 0, endFrame, fps)
    }

    return this.playAnimation(this.interactLoopClip, { loop: true })
  }

  playDeath() {
    const binding = this.character.animations.death
    const clips = binding.clips
      .map((name) => this.getAnimationClip(name))
      .filter((clip): clip is THREE.AnimationClip => clip !== undefined)
    const clip = clips[Math.floor(Math.random() * clips.length)]
    return clip ? this.playAnimation(clip, binding) : this.playAction('death')
  }

  playHit() {
    return this.playAction('hit')
  }

  // Kept as semantic aliases so the scene does not care whether a model has a
  // dedicated "holding" idle or walk clip.
  playIdleHold() {
    return this.playIdle()
  }

  playWalkHold() {
    return this.playWalk()
  }

  playAction(action: PlayerAction, overrides: AnimationOptions = {}) {
    const binding = this.character.animations[action]
    const options = { ...binding, ...overrides }

    for (const clip of binding.clips) {
      if (this.playAnimation(clip, options)) {
        return true
      }
    }

    return this.playAnimationMatching(action === 'jump' ? 'run' : action, options)
  }
}
