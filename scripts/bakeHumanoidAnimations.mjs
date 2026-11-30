import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { retargetClip } from 'three/examples/jsm/utils/SkeletonUtils.js'

globalThis.ProgressEvent ??= class ProgressEvent extends Event {
  constructor(type, init = {}) {
    super(type)
    Object.assign(this, init)
  }
}

const repoDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const libraryPath = join(repoDir, 'asset-source/universal-animation-library.glb')
const modelRoot = join(repoDir, 'public/assets/characters')
const libraryClips = [
  'UAL1_Death01',
  'UAL1_Death02',
  'UAL2_Sword_Light_A',
  'UAL2_Sword_Light_A_Rec',
  'UAL2_Sword_Light_B',
  'UAL2_Sword_Light_B_Rec',
  'UAL2_Sword_Light_C',
  'UAL2_SwordLight_C_Rec',
  'UAL2_Sword_Light_Combo',
  'UAL2_Sword_Light_D',
  'UAL2_Sword_Regular_A',
  'UAL2_Sword_Regular_A_Rec',
  'UAL2_Sword_Regular_B',
  'UAL2_Sword_Regular_B_Rec',
  'UAL2_Sword_Regular_C',
  'UAL2_Sword_Regular_Combo',
  'UAL2_Sword_Heavy_A',
  'UAL2_Sword_Heavy_A_Rec',
  'UAL2_Sword_Heavy_B',
  'UAL2_Sword_Heavy_B_Rec',
  'UAL2_Sword_Heavy_C',
  'UAL2_Sword_Heavy_C_Rec',
  'UAL2_Sword_Heavy_Combo',
  'UAL2_Sword_Heavy_D',
  'UAL2_Sword_Block',
  'UAL2_Shield_OneShot',
  'UAL2_Idle_Shield',
  'UAL2_Sprint_Shield',
]

const boneNames = {
  Root: 'Root',
  Bone: 'Root',
  Hips: 'Hips',
  Abdomen: 'Spine',
  Torso: 'Chest',
  Chest: 'UpperChest',
  Neck: 'Neck',
  Head: 'Head',
  'Shoulder.L': 'LeftShoulder',
  'UpperArm.L': 'LeftUpperArm',
  'LowerArm.L': 'LeftLowerArm',
  'Wrist.L': 'LeftHand',
  'Shoulder.R': 'RightShoulder',
  'UpperArm.R': 'RightUpperArm',
  'LowerArm.R': 'RightLowerArm',
  'Wrist.R': 'RightHand',
  'UpperLeg.L': 'LeftUpperLeg',
  'LowerLeg.L': 'LeftLowerLeg',
  'Foot.L': 'LeftFoot',
  'PT.L': 'LeftToes',
  'UpperLeg.R': 'RightUpperLeg',
  'LowerLeg.R': 'RightLowerLeg',
  'Foot.R': 'RightFoot',
  'PT.R': 'RightToes',
}

// The character files use undotted Quaternius bone names, unlike the older
// dotted names handled by the original runtime retargeter.
for (const side of ['L', 'R']) {
  const direction = side === 'L' ? 'Left' : 'Right'

  for (const [target, source] of [
    ['Shoulder', 'Shoulder'],
    ['UpperArm', 'UpperArm'],
    ['LowerArm', 'LowerArm'],
    ['Wrist', 'Hand'],
    ['UpperLeg', 'UpperLeg'],
    ['LowerLeg', 'LowerLeg'],
    ['Foot', 'Foot'],
    ['PT', 'Toes'],
  ]) {
    boneNames[`${target}${side}`] = `${direction}${source}`
  }

  for (const [target, source] of [
    ['Index', 'Index'],
    ['Middle', 'Middle'],
    ['Ring', 'Ring'],
    ['Pinky', 'Little'],
  ]) {
    for (const [segment, sourceSegment] of [
      [1, 'Proximal'],
      [2, 'Intermediate'],
      [3, 'Distal'],
    ]) {
      boneNames[`${target}${segment}${side}`] = `${direction}${source}${sourceSegment}`
    }
  }

  for (const [segment, sourceSegment] of [
    [1, 'Metacarpal'],
    [2, 'Proximal'],
    [3, 'Distal'],
  ]) {
    boneNames[`Thumb${segment}${side}`] = `${direction}Thumb${sourceSegment}`
  }
}

const run = async () => {
  const args = process.argv.slice(2)
  const modelFlag = args.indexOf('--model')
  const outputFlag = args.indexOf('--output')
  const selectedModel = modelFlag >= 0 ? args[modelFlag + 1] : undefined
  const outputPath = outputFlag >= 0 ? resolve(args[outputFlag + 1]) : undefined
  const forceRebake = args.includes('--force')
  const loader = new GLTFLoader()
  const libraryBytes = await readFile(libraryPath)
  const library = await loader.parseAsync(
    libraryBytes.buffer.slice(libraryBytes.byteOffset, libraryBytes.byteOffset + libraryBytes.byteLength),
    '',
  )
  const sourceMeshes = []
  library.scene.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh) sourceMeshes.push(node)
  })
  const source = sourceMeshes[0]
  if (!source) throw new Error('The UAL file has no skinned mesh to retarget from')

  const clips = libraryClips.map((name) => {
    const clip = library.animations.find((candidate) => candidate.name === name)
    if (!clip) throw new Error(`UAL animation not found: ${name}`)
    return clip
  })

  const models = selectedModel
    ? [resolve(modelRoot, selectedModel)]
    : await Promise.all(
        ['men', 'women'].map(async (sex) =>
          (await readdir(join(modelRoot, sex)))
            .filter((name) => name.endsWith('.gltf'))
            .map((name) => join(modelRoot, sex, name)),
        ),
      ).then((sets) => sets.flat())

  for (const path of models) {
    const relativePath = path.slice(modelRoot.length + 1)
    const rawSourceText = await readFile(path, 'utf8')
    const document = JSON.parse(rawSourceText)
    const targetGltf = await loader.parseAsync(rawSourceText, '')
    const targetMeshes = []
    targetGltf.scene.traverse((node) => {
      if (node instanceof THREE.SkinnedMesh) targetMeshes.push(node)
    })
    const target = targetMeshes[0]
    if (!target) throw new Error(`${relativePath} has no skinned mesh`)
    const retargetRig = connectFootHierarchyForRetarget(targetGltf.scene, target)

    const availableSourceBones = new Set(source.skeleton.bones.map((bone) => bone.name))
    const names = {}
    for (const bone of target.skeleton.bones) {
      const sourceName = boneNames[bone.name]
      if (sourceName && availableSourceBones.has(sourceName)) names[bone.name] = sourceName
    }
    if (!names.UpperArmL || !names.UpperArmR) {
      throw new Error(`${relativePath} is missing mapped arm bones`)
    }

    const nodeIndices = new Map(
      target.skeleton.bones.map((bone) => [bone.name, targetGltf.parser.associations.get(bone)?.nodes]),
    )
    const nodeForBone = (name) => {
      const index = nodeIndices.get(name)
      if (!Number.isInteger(index)) throw new Error(`${relativePath}: no glTF node for bone ${name}`)
      return index
    }

    const sourceBuffers = document.buffers ?? []
    if (!sourceBuffers.length || sourceBuffers.some((buffer) => !buffer.uri?.startsWith('data:'))) {
      throw new Error(`${relativePath}: expected embedded glTF buffers`)
    }
    const bufferBytes = sourceBuffers.map((buffer) => {
      const uri = buffer.uri
      const bytes = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64')
      if (bytes.byteLength !== buffer.byteLength) {
        throw new Error(`${relativePath}: embedded glTF buffer length does not match its metadata`)
      }
      return bytes
    })
    const bufferOffsets = []
    let mergedLength = 0
    for (const bytes of bufferBytes) {
      mergedLength = (mergedLength + 3) & ~3
      bufferOffsets.push(mergedLength)
      mergedLength += bytes.byteLength
    }
    const binary = Buffer.alloc(mergedLength)
    bufferBytes.forEach((bytes, index) => bytes.copy(binary, bufferOffsets[index]))
    for (const view of document.bufferViews ?? []) {
      const bufferIndex = view.buffer ?? 0
      view.byteOffset = bufferOffsets[bufferIndex] + (view.byteOffset ?? 0)
      view.buffer = 0
    }
    const originalBufferLength = binary.byteLength
    document.buffers = [
      {
        byteLength: originalBufferLength,
        uri: `data:application/octet-stream;base64,${binary.toString('base64')}`,
      },
    ]
    const sourceText = JSON.stringify(document)
    const uri = document.buffers[0].uri
    const comma = uri.indexOf(',')

    const newBufferViews = []
    const newAccessors = []
    const newAnimations = []
    const payloads = []
    const timeAccessors = new Map()
    const existingNames = new Set((document.animations ?? []).map((animation) => animation.name))
    let offset = binary.byteLength
    const appendFloatAccessor = (values, type) => {
      while (offset % 4) offset++
      const bytes = Buffer.from(values.buffer, values.byteOffset, values.byteLength)
      const byteOffset = offset
      offset += bytes.byteLength
      payloads.push({ byteOffset, bytes })
      newBufferViews.push({ buffer: 0, byteOffset, byteLength: bytes.byteLength })

      const size = type === 'SCALAR' ? 1 : Number(type.slice(3))
      const min = Array(size).fill(Infinity)
      const max = Array(size).fill(-Infinity)
      for (let index = 0; index < values.length; index++) {
        const component = index % size
        min[component] = Math.min(min[component], values[index])
        max[component] = Math.max(max[component], values[index])
      }

      const accessorIndex = (document.accessors?.length ?? 0) + newAccessors.length
      newAccessors.push({
        bufferView: (document.bufferViews?.length ?? 0) + newBufferViews.length - 1,
        componentType: 5126,
        count: values.length / size,
        max,
        min,
        type,
      })

      return accessorIndex
    }

    for (const clip of clips) {
      if (existingNames.has(clip.name) && !forceRebake) continue

      restoreBonePose(retargetRig.restPose)
      targetGltf.scene.updateMatrixWorld(true)
      const retargeted = retargetClip(target, source, clip, {
        names,
        hip: 'Hips',
        preserveBoneMatrix: true,
      })
      restoreBonePose(retargetRig.restPose)
      targetGltf.scene.updateMatrixWorld(true)
      flattenFootTracks(targetGltf.scene, target, retargeted, retargetRig)
      const samplers = []
      const channels = []

      for (const track of retargeted.tracks) {
        const match = track.name.match(/^\.bones\[([^\]]+)\]\.(position|quaternion)$/)
        if (!match) throw new Error(`${clip.name}: unsupported retargeted track ${track.name}`)
        const [, boneName, property] = match
        const timeBytes = Buffer.from(track.times.buffer, track.times.byteOffset, track.times.byteLength)
        const timeKey = createHash('sha1').update(timeBytes).digest('hex')
        let input = timeAccessors.get(timeKey)
        if (input === undefined) {
          input = appendFloatAccessor(track.times, 'SCALAR')
          timeAccessors.set(timeKey, input)
        }
        const output = appendFloatAccessor(track.values, property === 'position' ? 'VEC3' : 'VEC4')
        const sampler = samplers.length
        samplers.push({ input, interpolation: 'LINEAR', output })
        channels.push({
          sampler,
          target: {
            node: nodeForBone(boneName),
            path: property === 'position' ? 'translation' : 'rotation',
          },
        })
      }

      if (
        !channels.some((channel) => channel.target.node === nodeForBone('UpperArmL')) ||
        !channels.some((channel) => channel.target.node === nodeForBone('UpperArmR'))
      ) {
        throw new Error(`${relativePath}: ${clip.name} did not retarget both arms`)
      }

      newAnimations.push({ channels, name: clip.name, samplers })
    }

    if (newAnimations.length === 0) {
      console.log(`${relativePath}: all ${clips.length} clips already exist`)
      continue
    }

    const appended = Buffer.alloc(offset - binary.byteLength)
    for (const payload of payloads) {
      payload.bytes.copy(appended, payload.byteOffset - binary.byteLength)
    }

    const outputDocument = document
    outputDocument.buffers[0].byteLength = offset
    const additions = {
      accessors: newAccessors,
      animations: newAnimations,
      bufferViews: newBufferViews,
    }
    let outputText = sourceText
    outputText = replaceBufferLength(outputText, originalBufferLength, offset)
    outputText = outputText.replace(
      JSON.stringify(uri),
      JSON.stringify(`${uri.slice(0, comma + 1)}${Buffer.concat([binary, appended]).toString('base64')}`),
    )
    outputText = appendArray(outputText, 'bufferViews', additions.bufferViews)
    outputText = appendArray(outputText, 'accessors', additions.accessors)
    if (forceRebake) {
      const replacedNames = new Set(libraryClips)
      const retained = (document.animations ?? []).filter((animation) => !replacedNames.has(animation.name))
      outputText = replaceArray(outputText, 'animations', [...retained, ...additions.animations])
    } else {
      outputText = appendArray(outputText, 'animations', additions.animations)
    }

    if (outputPath && models.length === 1) {
      await writeFile(outputPath, outputText)
    } else {
      await writeFile(path, outputText)
    }
    console.log(`${relativePath}: baked ${newAnimations.length} clips (${names.UpperArmL}, ${names.UpperArmR})`)
  }
}

function connectFootHierarchyForRetarget(scene, target) {
  const bones = new Map(target.skeleton.bones.map((bone) => [bone.name, bone]))
  const pairs = [
    ['LowerLegL', 'FootL', 'PTL'],
    ['LowerLegR', 'FootR', 'PTR'],
  ]
  const flattened = []
  for (const [legName, footName, toeName] of pairs) {
    const leg = bones.get(legName)
    const foot = bones.get(footName)
    const toe = bones.get(toeName)
    if (!leg || !foot || !toe) continue
    flattened.push({ foot, toe })
    scene.updateMatrixWorld(true)
    if (foot.parent !== leg) leg.attach(foot)
    if (toe.parent !== foot) foot.attach(toe)
  }
  scene.updateMatrixWorld(true)
  return {
    flattened,
    restPose: target.skeleton.bones.map((bone) => ({
      bone,
      position: bone.position.clone(),
      quaternion: bone.quaternion.clone(),
      scale: bone.scale.clone(),
    })),
  }
}

function restoreBonePose(restPose) {
  for (const { bone, position, quaternion, scale } of restPose) {
    bone.position.copy(position)
    bone.quaternion.copy(quaternion)
    bone.scale.copy(scale)
  }
}

function flattenFootTracks(scene, target, clip, retargetRig) {
  const bones = target.skeleton.bones
  const root = bones.find((bone) => bone.name === 'Root' || bone.name === 'Bone')
  if (!root) throw new Error(`${clip.name}: missing Root/Bone bone`)
  const bindings = clip.tracks.map((track) => {
    const match = track.name.match(/^\.bones\[([^\]]+)\]\.(position|quaternion|scale)$/)
    if (!match) throw new Error(`${clip.name}: unsupported retargeted track ${track.name}`)
    const bone = bones.find((candidate) => candidate.name === match[1])
    if (!bone) throw new Error(`${clip.name}: no target bone ${match[1]}`)
    return { track, bone, property: match[2], interpolant: track.createInterpolant() }
  })
  const times = [...new Set(bindings.flatMap(({ track }) => Array.from(track.times)))].sort((a, b) => a - b)
  if (times.length < 2) throw new Error(`${clip.name}: insufficient keyframes for foot compensation`)
  const flatBones = retargetRig.flattened.flatMap(({ foot, toe }) => [foot, toe])
  const values = new Map(flatBones.map((bone) => [bone, { positions: [], quaternions: [] }]))
  if (flatBones.length === 0) return
  const rootInverse = new THREE.Matrix4()
  const position = new THREE.Vector3()
  const quaternion = new THREE.Quaternion()
  const scale = new THREE.Vector3()

  for (const time of times) {
    restoreBonePose(retargetRig.restPose)
    for (const { bone, property, interpolant } of bindings) {
      const sample = interpolant.evaluate(time)
      if (property === 'position') bone.position.fromArray(sample)
      else if (property === 'quaternion') bone.quaternion.fromArray(sample)
      else bone.scale.fromArray(sample)
    }

    scene.updateMatrixWorld(true)
    rootInverse.copy(root.matrixWorld).invert()
    for (const bone of flatBones) {
      const localForFlatRig = rootInverse.clone().multiply(bone.matrixWorld)
      localForFlatRig.decompose(position, quaternion, scale)
      const sample = values.get(bone)
      sample.positions.push(position.x, position.y, position.z)
      sample.quaternions.push(quaternion.x, quaternion.y, quaternion.z, quaternion.w)
    }
  }

  const flatNames = new Set(flatBones.map((bone) => bone.name))
  clip.tracks = clip.tracks.filter((track) => {
    const match = track.name.match(/^\.bones\[([^\]]+)\]\./)
    return !match || !flatNames.has(match[1])
  })
  for (const [bone, sample] of values) {
    clip.tracks.push(
      new THREE.VectorKeyframeTrack(`.bones[${bone.name}].position`, times, sample.positions),
      new THREE.QuaternionKeyframeTrack(`.bones[${bone.name}].quaternion`, times, sample.quaternions),
    )
  }
  restoreBonePose(retargetRig.restPose)
  scene.updateMatrixWorld(true)
}

function replaceBufferLength(text, previous, next) {
  const buffers = text.indexOf('"buffers"')
  const match = /("byteLength"\s*:\s*)\d+/.exec(text.slice(buffers))
  if (!match || Number(match[0].match(/\d+$/)?.[0]) !== previous) {
    throw new Error('Could not locate the original glTF buffer length')
  }
  const start = buffers + match.index
  return `${text.slice(0, start)}${match[1]}${next}${text.slice(start + match[0].length)}`
}

function appendArray(text, property, entries) {
  const key = new RegExp(`"${property}"\\s*:\\s*\\[`).exec(text)
  if (!key) throw new Error(`Could not locate the glTF ${property} array`)
  const open = key.index + key[0].lastIndexOf('[')
  let depth = 0
  let inString = false
  let escaped = false
  let close = -1
  for (let index = open; index < text.length; index++) {
    const character = text[index]
    if (inString) {
      if (escaped) escaped = false
      else if (character === '\\') escaped = true
      else if (character === '"') inString = false
      continue
    }
    if (character === '"') inString = true
    else if (character === '[') depth++
    else if (character === ']' && --depth === 0) {
      close = index
      break
    }
  }
  if (close < 0) throw new Error(`Could not find the end of glTF ${property}`)

  let insert = close
  while (/\s/.test(text[insert - 1] ?? '')) insert--
  const parentIndent = /^\s*/.exec(text.slice(text.lastIndexOf('\n', open) + 1, open))?.[0] ?? ''
  const childIndent = `${parentIndent}    `
  const block = entries
    .map((entry) =>
      JSON.stringify(entry, null, 4)
        .split('\n')
        .map((line) => `${childIndent}${line}`)
        .join('\n'),
    )
    .join(',\n')
  return `${text.slice(0, insert)},\n${block}\n${parentIndent}${text.slice(close)}`
}

function replaceArray(text, property, entries) {
  const key = new RegExp(`"${property}"\\s*:\\s*\\[`).exec(text)
  if (!key) throw new Error(`Could not locate the glTF ${property} array`)
  const open = key.index + key[0].lastIndexOf('[')
  let depth = 0
  let inString = false
  let escaped = false
  let close = -1
  for (let index = open; index < text.length; index++) {
    const character = text[index]
    if (inString) {
      if (escaped) escaped = false
      else if (character === '\\') escaped = true
      else if (character === '"') inString = false
      continue
    }
    if (character === '"') inString = true
    else if (character === '[') depth++
    else if (character === ']' && --depth === 0) {
      close = index
      break
    }
  }
  if (close < 0) throw new Error(`Could not find the end of glTF ${property}`)

  const parentIndent = /^\s*/.exec(text.slice(text.lastIndexOf('\n', open) + 1, open))?.[0] ?? ''
  const childIndent = `${parentIndent}    `
  const block = entries
    .map((entry) =>
      JSON.stringify(entry, null, 4)
        .split('\n')
        .map((line) => `${childIndent}${line}`)
        .join('\n'),
    )
    .join(',\n')
  return `${text.slice(0, open + 1)}\n${block}\n${parentIndent}${text.slice(close)}`
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
