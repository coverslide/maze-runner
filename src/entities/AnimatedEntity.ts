import { THREE } from '@enable3d/phaser-extension'
import type { GameScene3D } from '../scenes/GameScene3D'

export interface AnimationOptions {
  loop?: boolean
  clampWhenFinished?: boolean
  fade?: number
  /** Playback rate multiplier. Defaults to 1. */
  timeScale?: number
  /** Restart the clip even if it is already the active one-shot action. */
  restart?: boolean
  /** Start one-shot clips from the final frame (for reverse playback). */
  startAtEnd?: boolean
}

export abstract class AnimatedEntity {
  readonly object: THREE.Object3D
  readonly container: THREE.Group
  private readonly animations: THREE.AnimationClip[]
  private readonly scene: GameScene3D
  private mixer: THREE.AnimationMixer | undefined
  private activeAction: THREE.AnimationAction | undefined
  private activeName: string | undefined
  private fadeTargets: Array<{
    mesh: THREE.Mesh
    originals: THREE.Material | THREE.Material[]
    clones: THREE.Material[]
  }> = []
  private opacity = 1

  protected constructor(scene: GameScene3D, object: THREE.Object3D, animations: THREE.AnimationClip[] = []) {
    this.scene = scene
    this.object = object
    this.animations = animations
    this.container = new THREE.Group()
    this.container.add(object)
    this.configureShadows()
  }

  get position() {
    return this.container.position
  }

  get rotationY() {
    return this.container.rotation.y
  }

  get animationNames() {
    return this.animations.map((animation) => animation.name)
  }

  getAnimationClip(name: string) {
    return (
      this.animations.find((animation) => animation.name === name) ??
      this.animations.find((animation) => animation.name.endsWith(`|${name}`))
    )
  }

  get currentAnimation() {
    return this.activeName
  }

  addToScene() {
    this.scene.third.scene.add(this.container)
  }

  removeFromScene() {
    this.activeAction?.stop()
    this.setOpacity(1)
    this.scene.third.scene.remove(this.container)
  }

  /**
   * Fades this entity's materials without touching other clones of the same
   * model. Materials are cloned lazily the first time a fade is needed and the
   * originals are restored at full opacity.
   */
  setOpacity(value: number) {
    const opacity = Math.min(Math.max(value, 0), 1)

    if (opacity >= 0.999) {
      if (this.opacity >= 0.999) {
        return
      }

      for (const target of this.fadeTargets) {
        target.mesh.material = target.originals

        for (const material of target.clones) {
          material.dispose()
        }
      }

      this.fadeTargets = []
      this.opacity = 1
      return
    }

    if (!this.fadeTargets.length) {
      this.object.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) {
          return
        }

        const originals = child.material
        const source = Array.isArray(originals) ? originals : [originals]
        const clones = source.map((material) => material.clone())
        child.material = Array.isArray(originals) ? clones : clones[0]
        this.fadeTargets.push({ mesh: child, originals, clones })
      })
    }

    for (const target of this.fadeTargets) {
      for (const material of target.clones) {
        material.transparent = true
        material.opacity = opacity
        material.depthWrite = opacity > 0.9
        material.needsUpdate = true
      }
    }

    this.opacity = opacity
  }

  /** Scales the model so its largest dimension matches and centers it on the container origin. */
  centerOnOrigin(maxDimension: number) {
    this.applyScale(maxDimension)
    const center = this.measure().getCenter(new THREE.Vector3())
    this.object.position.sub(center)
  }

  /** Scales the model so its largest dimension matches and rests its base on y = 0. */
  groundOnOrigin(maxDimension: number) {
    this.applyScale(maxDimension)
    const bounds = this.measure()
    const center = bounds.getCenter(new THREE.Vector3())
    this.object.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z))
  }

  setPosition(x: number, z: number, y = 0) {
    this.container.position.set(x, y, z)
  }

  faceAngle(angle: number) {
    this.container.rotation.y = angle
  }

  facePoint(x: number, z: number) {
    this.faceAngle(Math.atan2(x - this.container.position.x, z - this.container.position.z))
  }

  playIdle() {
    return this.playAnimationMatching('idle')
  }

  playWalk() {
    return this.playAnimationMatching('walk')
  }

  playAnimationMatching(token: string, options?: AnimationOptions) {
    const needle = token.toLowerCase()
    const clip = this.animations.find((animation) => animation.name.toLowerCase().includes(needle))
    return clip ? this.playAnimation(clip.name, options) : false
  }

  playAnimation(nameOrClip: string | THREE.AnimationClip, options: AnimationOptions = {}) {
    // Imported character packs often prefix clips with the armature name,
    // e.g. "CharacterArmature|Idle". Match the semantic suffix as a fallback.
    const clip = typeof nameOrClip === 'string' ? this.getAnimationClip(nameOrClip) : nameOrClip

    if (!clip) {
      return false
    }

    const name = clip.name

    if (!options.restart && this.activeName === name && this.activeAction?.isRunning()) {
      return true
    }

    this.mixer ??= this.scene.third.animationMixers.create(this.object)

    const fade = options.fade ?? 0.15
    const action = this.mixer.clipAction(clip)
    action.reset()

    if (options.startAtEnd) {
      action.time = clip.duration
    }

    action.setLoop(options.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, options.loop === false ? 1 : Infinity)
    action.clampWhenFinished = options.clampWhenFinished ?? false
    action.enabled = true
    action.setEffectiveTimeScale(options.timeScale ?? 1)
    action.setEffectiveWeight(1)

    if (this.activeAction && this.activeAction !== action) {
      this.activeAction.fadeOut(fade)
      action.fadeIn(fade)
    }

    action.play()
    this.activeAction = action
    this.activeName = name
    return true
  }

  stopAnimation() {
    this.activeAction?.stop()
    this.activeAction = undefined
    this.activeName = undefined
  }

  private applyScale(maxDimension: number) {
    this.object.updateMatrixWorld(true)
    const size = new THREE.Box3().setFromObject(this.object).getSize(new THREE.Vector3())
    const largest = Math.max(size.x, size.y, size.z) || 1
    this.object.scale.multiplyScalar(maxDimension / largest)
  }

  private measure() {
    this.object.updateMatrixWorld(true)
    return new THREE.Box3().setFromObject(this.object)
  }

  private configureShadows() {
    this.object.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true
        child.receiveShadow = true
      }
    })
  }
}
