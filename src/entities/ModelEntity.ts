import { THREE } from '@enable3d/phaser-extension'
import type { GameScene3D } from '../scenes/GameScene3D'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { AnimatedEntity } from './AnimatedEntity'
import { loadGLTF } from './loadGLTF'

// One shared cache for every entity's source model, keyed by path.
const templates = new Map<string, GLTF>()
const HAND_PATTERNS = [/^wrist[._]?r$/i, /^fist[._]?r$/i, /^hand[._]?r$/i]

/**
 * Base class for anything backed by a GLB model. Each concrete entity declares
 * the model it is built from (and whether it is skinned); loading and cloning
 * are handled once here.
 */
export abstract class ModelEntity extends AnimatedEntity {
  /** GLB this entity is built from. */
  static modelPath = ''
  /** Skinned/rigged models must be cloned with SkeletonUtils. */
  static skinned = false

  private heldItem: THREE.Object3D | undefined
  private heldItemTip: THREE.Vector3 | undefined
  private heldItemInner: THREE.Vector3 | undefined
  private heldHoldAngle: number | undefined
  private heldHoldRoll = 0
  private heldHoldPending = false

  /** Loads a model into the shared cache (idempotent). */
  static async loadTemplate(modelPath: string): Promise<GLTF> {
    if (!templates.has(modelPath)) {
      templates.set(modelPath, await loadGLTF(modelPath))
    }

    return templates.get(modelPath) as GLTF
  }

  /** Loads this entity's model into the shared cache (idempotent). */
  static async prepare(): Promise<GLTF> {
    return this.loadTemplate(this.modelPath)
  }

  /** Clones a prepared model into a new, unplaced entity. */
  static spawn(scene: GameScene3D): ModelEntity {
    const template = templates.get(this.modelPath)

    if (!template) {
      throw new Error(`${this.name} model "${this.modelPath}" has not been prepared yet`)
    }

    const Ctor = this as unknown as new (
      scene: GameScene3D,
      object: THREE.Object3D,
      animations: THREE.AnimationClip[],
    ) => ModelEntity
    const object = this.skinned ? cloneSkeleton(template.scene) : template.scene.clone(true)

    return new Ctor(scene, object, template.animations)
  }

  /** Prepares (if needed) and spawns in one step. */
  static async load(scene: GameScene3D): Promise<ModelEntity> {
    await this.prepare()
    return this.spawn(scene)
  }

  protected constructor(scene: GameScene3D, object: THREE.Object3D, animations: THREE.AnimationClip[] = []) {
    super(scene, object, animations)
  }

  /** Hides the held weapon while both hands are busy with an interaction. */
  setHeldItemVisible(visible: boolean) {
    if (this.heldItem) {
      this.heldItem.visible = visible
    }
  }

  /**
   * Parents a model to the right hand, scaled to `length` world units. Returns
   * false when the character has no recognizable hand bone.
   */
  attachToHand(
    item: THREE.Object3D,
    length: number,
    options: {
      rotation?: [number, number, number]
      offset?: [number, number, number]
      holdAngle?: number
      holdRoll?: number
    } = {},
  ) {
    this.detachFromHand()
    const bone = this.findHandBone()

    if (!bone) {
      return false
    }

    this.heldItem = item
    bone.add(item)

    // Character rigs are often scaled, so normalize the item to a real world
    // length instead of inheriting the bone's scale.
    this.container.updateWorldMatrix(true, true)
    const size = new THREE.Box3().setFromObject(item).getSize(new THREE.Vector3())
    const largest = Math.max(size.x, size.y, size.z) || 1
    item.scale.multiplyScalar(length / largest)

    if (options.rotation) {
      item.rotation.set(...options.rotation)
    }

    if (options.offset) {
      // Hand-bone local space: +Y generally points toward the fingers. Weapon
      // offsets use this to pull the grip out of the forearm and into the palm.
      item.position.set(...options.offset)
    }

    this.heldHoldAngle = options.holdAngle
    this.heldHoldRoll = options.holdRoll ?? 0
    this.heldHoldPending = options.holdAngle !== undefined
    this.heldItemTip = this.findHeldItemTip(item, bone)
    this.heldItemInner = this.heldItemTip?.clone().multiplyScalar(0.9)

    return true
  }

  /**
   * Bows and staves are re-aimed every frame instead of baking a pose from
   * whatever hand rotation happened to be active at pickup time. Otherwise a
   * bow bought mid-swing keeps a different grip than the same bow attached
   * from idle.
   */
  updateHeldItem() {
    const item = this.heldItem
    const holdAngle = this.heldHoldAngle
    const bone = item?.parent

    if (!item || !bone || holdAngle === undefined) {
      return
    }

    const yaw = this.container.rotation.y
    const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    const longAxis = new THREE.Vector3(
      forward.x * Math.cos(holdAngle),
      Math.sin(holdAngle),
      forward.z * Math.cos(holdAngle),
    ).normalize()
    const normal = forward.clone().addScaledVector(longAxis, -forward.dot(longAxis))

    if (normal.lengthSq() < 0.0001) {
      normal.set(0, -1, 0)
    }

    normal.normalize()

    const baseSide = new THREE.Vector3().crossVectors(longAxis, normal).normalize()
    const rollCos = Math.cos(this.heldHoldRoll)
    const rollSin = Math.sin(this.heldHoldRoll)
    const side = baseSide.clone().multiplyScalar(rollCos).addScaledVector(normal, rollSin)
    const rolledNormal = normal.clone().multiplyScalar(rollCos).addScaledVector(baseSide, -rollSin)
    const worldRotation = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(side, longAxis, rolledNormal),
    )
    const boneRotation = bone.getWorldQuaternion(new THREE.Quaternion())
    item.quaternion.copy(boneRotation.invert().multiply(worldRotation))

    if (this.heldHoldPending) {
      this.heldHoldPending = false
      this.heldItemTip = this.findHeldItemTip(item, bone)
      this.heldItemInner = this.heldItemTip?.clone().multiplyScalar(0.9)
    }
  }

  /**
   * Current world-space endpoints of the held weapon: the point that travels
   * farthest from the grip and a point closer to the grip, used as the ribbon
   * width. Returns false when nothing is held.
   */
  getWeaponTrailPoints(tip: THREE.Vector3, inner: THREE.Vector3) {
    const item = this.heldItem
    const localTip = this.heldItemTip
    const localInner = this.heldItemInner

    if (!item || !localTip || !localInner) {
      return false
    }

    item.updateWorldMatrix(true, false)
    tip.copy(localTip).applyMatrix4(item.matrixWorld)
    inner.copy(localInner).applyMatrix4(item.matrixWorld)
    return true
  }

  detachFromHand() {
    this.heldItem?.removeFromParent()
    this.heldItem = undefined
    this.heldItemTip = undefined
    this.heldItemInner = undefined
    this.heldHoldAngle = undefined
    this.heldHoldRoll = 0
    this.heldHoldPending = false
  }

  /**
   * The tip is the bounding-box corner farthest from the hand. Using the
   * attached model's world box makes this work for swords, axes and scythes
   * without hard-coding an axis per weapon model.
   */
  private findHeldItemTip(item: THREE.Object3D, bone: THREE.Object3D) {
    item.updateWorldMatrix(true, true)
    const bounds = new THREE.Box3().setFromObject(item)

    if (bounds.isEmpty()) {
      return undefined
    }

    const hand = bone.getWorldPosition(new THREE.Vector3())
    let farthest = -1
    let point = new THREE.Vector3()

    for (const x of [bounds.min.x, bounds.max.x]) {
      for (const y of [bounds.min.y, bounds.max.y]) {
        for (const z of [bounds.min.z, bounds.max.z]) {
          const corner = new THREE.Vector3(x, y, z)
          const distance = corner.distanceToSquared(hand)

          if (distance > farthest) {
            farthest = distance
            point = corner
          }
        }
      }
    }

    return item.worldToLocal(point)
  }

  private findHandBone() {
    let found: THREE.Object3D | undefined
    this.object.traverse((child) => {
      if (!found && HAND_PATTERNS.some((pattern) => pattern.test(child.name))) {
        found = child
      }
    })

    return found
  }
}
