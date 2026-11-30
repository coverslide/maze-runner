import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'

globalThis.ProgressEvent ??= class ProgressEvent extends Event {
  constructor(type, init = {}) {
    super(type)
    Object.assign(this, init)
  }
}

const runtimeClips = [
  'Idle',
  'Walk',
  'Run',
  'RecieveHit',
  'UAL1_Death01',
  'UAL1_Death02',
  'UAL2_Bow_Shoot',
  'UAL2_Sword_Light_A',
  'UAL2_Sword_Light_B',
  'UAL2_Sword_Light_C',
  'UAL2_Sword_Regular_A',
  'UAL2_Sword_Regular_B',
  'UAL2_Sword_Regular_C',
  'UAL2_Sword_Heavy_A',
  'UAL2_Sword_Heavy_B',
  'UAL2_Sword_Heavy_C',
]

describe('casual player animation rigs', () => {
  it('plays direct source clips on both models without death-pose scaling', async () => {
    const root = resolve(process.cwd(), 'public/assets/characters')
    const loader = new GLTFLoader()
    const [library, male, female] = await Promise.all([
      loadGlb(loader, `${root}/player-animations.glb`),
      loadGlb(loader, `${root}/player-male.glb`),
      loadGlb(loader, `${root}/player-female.glb`),
    ])
    expect(library.animations.map((clip) => clip.name)).toEqual(expect.arrayContaining(runtimeClips))

    for (const model of [male, female]) {
      const rig = cloneSkeleton(model.scene)
      const bones = new Map()
      rig.traverse((node) => {
        if (node.isBone) bones.set(node.name, node)
      })
      const restScales = new Map([...bones].map(([name, bone]) => [name, bone.scale.clone()]))
      const mixer = new THREE.AnimationMixer(rig)

      for (const name of runtimeClips) {
        const clip = library.animations.find((candidate) => candidate.name === name)
        expect(clip, name).toBeDefined()
        for (const track of clip.tracks) {
          const match = track.name.match(/^([^.]+)\.(position|quaternion|scale)$/)
          expect(match, track.name).not.toBeNull()
          expect(bones.has(match[1]), track.name).toBe(true)
          expect(track.values.every(Number.isFinite), track.name).toBe(true)
          if (name.startsWith('UAL1_Death') && match[2] === 'scale') {
            const expected = restScales.get(match[1]).toArray()
            for (let index = 0; index < track.values.length; index++) {
              expect(track.values[index]).toBeCloseTo(expected[index % 3], 4)
            }
          }
        }

        mixer.stopAllAction()
        mixer.clipAction(clip).reset().play()
        const samples = name.startsWith('UAL1_Death') ? 8 : 1
        for (let sample = 0; sample <= samples; sample++) {
          mixer.setTime((clip.duration * sample) / samples)
          rig.updateMatrixWorld(true)
          for (const [boneName, bone] of bones) {
            expect(
              [...bone.position, ...bone.quaternion, ...bone.scale].every(Number.isFinite),
              `${name}:${boneName}`,
            ).toBe(true)
            if (name.startsWith('UAL1_Death')) {
              expect(bone.scale.distanceTo(restScales.get(boneName)), `${name}:${boneName} scale`).toBeLessThan(1e-4)
            }
          }
        }
      }
    }
  })
})

async function loadGlb(loader, path) {
  const bytes = await readFile(path)
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
}
