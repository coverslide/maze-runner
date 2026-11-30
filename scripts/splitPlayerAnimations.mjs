import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourceDir = path.join(root, 'asset-source/characters')
const outputDir = path.join(root, 'public/assets/characters')
const variants = ['male', 'female']
const animationsOnly = process.argv.includes('--animations-only')
const runtimeAnimationNames = new Set([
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
])

const readSource = async (variant) => {
  const filename = path.join(sourceDir, `player-${variant}.gltf`)
  const document = JSON.parse(await readFile(filename, 'utf8'))
  const buffers = document.buffers.map((buffer) => {
    if (!buffer.uri?.startsWith('data:')) {
      throw new Error(`${filename} has a non-embedded buffer`)
    }

    return Buffer.from(buffer.uri.slice(buffer.uri.indexOf(',') + 1), 'base64')
  })

  return { document, buffers }
}

const inverseBindMatrices = (document, buffers) => {
  const accessorId = document.skins?.[0]?.inverseBindMatrices
  const accessor = document.accessors?.[accessorId]
  if (!accessor || accessor.componentType !== 5126 || accessor.type !== 'MAT4') {
    throw new Error('Player source is missing float MAT4 inverse bind matrices')
  }

  const view = document.bufferViews[accessor.bufferView]
  const bytes = buffers[view.buffer]
  const stride = view.byteStride ?? 64
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
  return Array.from({ length: accessor.count * 16 }, (_, index) => {
    const matrix = Math.floor(index / 16)
    const component = index % 16
    return bytes.readFloatLE(start + matrix * stride + component * 4)
  })
}

const assertSameBindPose = (target, targetBuffers, reference, referenceBuffers) => {
  const targetMatrices = inverseBindMatrices(target, targetBuffers)
  const referenceMatrices = inverseBindMatrices(reference, referenceBuffers)
  if (
    targetMatrices.length !== referenceMatrices.length ||
    targetMatrices.some((value, index) => Math.abs(value - referenceMatrices[index]) > 1e-5)
  ) {
    throw new Error('Male and female player inverse bind matrices do not match')
  }
}

const applyCharacterPalette = (document) => {
  const colors = new Map([
    ['Skin', [0.6, 0.36, 0.25, 1]],
    ['Face', [0.002, 0.002, 0.002, 1]],
  ])
  for (const material of document.materials ?? []) {
    const color = colors.get(material.name)
    if (color) material.pbrMetallicRoughness.baseColorFactor = color
  }
  for (const name of colors.keys()) {
    if (!document.materials?.some((material) => material.name === name)) {
      throw new Error(`Player source is missing the ${name} material`)
    }
  }
}

const align4 = (value) => (value + 3) & ~3

const makeGlb = (document, sourceBuffers, purpose) => {
  const accessors = new Set()

  if (purpose === 'animations') {
    document.animations = (document.animations ?? []).filter((animation) => runtimeAnimationNames.has(animation.name))
    for (const animation of document.animations) {
      for (const sampler of animation.samplers) {
        accessors.add(sampler.input)
        accessors.add(sampler.output)
      }
    }
  } else {
    for (const mesh of document.meshes ?? []) {
      for (const primitive of mesh.primitives) {
        Object.values(primitive.attributes).forEach((accessor) => accessors.add(accessor))
        if (primitive.indices !== undefined) accessors.add(primitive.indices)
        for (const target of primitive.targets ?? []) {
          Object.values(target).forEach((accessor) => accessors.add(accessor))
        }
      }
    }

    for (const skin of document.skins ?? []) {
      if (skin.inverseBindMatrices !== undefined) accessors.add(skin.inverseBindMatrices)
    }
  }

  const viewIds = new Set()
  for (const accessorId of accessors) {
    const accessor = document.accessors[accessorId]
    if (!accessor) throw new Error(`Missing accessor ${accessorId}`)
    if (accessor.bufferView !== undefined) viewIds.add(accessor.bufferView)
    if (accessor.sparse) {
      viewIds.add(accessor.sparse.indices.bufferView)
      viewIds.add(accessor.sparse.values.bufferView)
    }
  }

  const orderedViews = [...viewIds].sort((a, b) => a - b)
  const viewMap = new Map()
  let byteLength = 0
  for (const oldId of orderedViews) {
    byteLength = align4(byteLength)
    viewMap.set(oldId, { id: viewMap.size, offset: byteLength })
    byteLength += document.bufferViews[oldId].byteLength
  }

  const binary = Buffer.alloc(align4(byteLength))
  for (const oldId of orderedViews) {
    const view = document.bufferViews[oldId]
    const mapped = viewMap.get(oldId)
    const source = sourceBuffers[view.buffer]
    const sourceOffset = view.byteOffset ?? 0
    source.copy(binary, mapped.offset, sourceOffset, sourceOffset + view.byteLength)
  }

  const accessorMap = new Map([...accessors].sort((a, b) => a - b).map((id, index) => [id, index]))
  const result = structuredClone(document)
  result.buffers = [{ byteLength }]
  result.bufferViews = orderedViews.map((oldId) => {
    const view = structuredClone(document.bufferViews[oldId])
    const mapped = viewMap.get(oldId)
    view.buffer = 0
    view.byteOffset = mapped.offset
    return view
  })
  result.accessors = [...accessorMap.keys()].map((oldId) => {
    const accessor = structuredClone(document.accessors[oldId])
    if (accessor.bufferView !== undefined) accessor.bufferView = viewMap.get(accessor.bufferView).id
    if (accessor.sparse) {
      accessor.sparse.indices.bufferView = viewMap.get(accessor.sparse.indices.bufferView).id
      accessor.sparse.values.bufferView = viewMap.get(accessor.sparse.values.bufferView).id
    }
    return accessor
  })

  if (purpose === 'animations') {
    result.nodes = result.nodes.map((node) => {
      delete node.mesh
      delete node.skin
      delete node.weights
      return node
    })
    delete result.meshes
    delete result.materials
    delete result.skins
    result.animations = result.animations.map((animation) => ({
      ...animation,
      samplers: animation.samplers.map((sampler) => ({
        ...sampler,
        input: accessorMap.get(sampler.input),
        output: accessorMap.get(sampler.output),
      })),
    }))
  } else {
    delete result.animations
    result.meshes = result.meshes.map((mesh) => ({
      ...mesh,
      primitives: mesh.primitives.map((primitive) => ({
        ...primitive,
        attributes: Object.fromEntries(
          Object.entries(primitive.attributes).map(([name, accessor]) => [name, accessorMap.get(accessor)]),
        ),
        ...(primitive.indices !== undefined ? { indices: accessorMap.get(primitive.indices) } : {}),
        ...(primitive.targets
          ? {
              targets: primitive.targets.map((target) =>
                Object.fromEntries(Object.entries(target).map(([name, accessor]) => [name, accessorMap.get(accessor)])),
              ),
            }
          : {}),
      })),
    }))
    result.skins = result.skins.map((skin) => ({
      ...skin,
      ...(skin.inverseBindMatrices !== undefined
        ? { inverseBindMatrices: accessorMap.get(skin.inverseBindMatrices) }
        : {}),
    }))
  }

  return encodeGlb(result, binary)
}

const encodeGlb = (document, binary) => {
  const json = Buffer.from(JSON.stringify(document), 'utf8')
  const jsonLength = align4(json.length)
  const binLength = align4(binary.length)
  const totalLength = 12 + 8 + jsonLength + 8 + binLength
  const glb = Buffer.alloc(totalLength)
  let offset = 0
  glb.writeUInt32LE(0x46546c67, offset)
  glb.writeUInt32LE(2, offset + 4)
  glb.writeUInt32LE(totalLength, offset + 8)
  offset += 12
  glb.writeUInt32LE(jsonLength, offset)
  glb.writeUInt32LE(0x4e4f534a, offset + 4)
  json.copy(glb, offset + 8)
  glb.fill(0x20, offset + 8 + json.length, offset + 8 + jsonLength)
  offset += 8 + jsonLength
  glb.writeUInt32LE(binLength, offset)
  glb.writeUInt32LE(0x004e4942, offset + 4)
  binary.copy(glb, offset + 8)
  return glb
}

await mkdir(outputDir, { recursive: true })
const sourceVariants = animationsOnly ? ['male'] : variants
const sources = Object.fromEntries(
  await Promise.all(sourceVariants.map(async (variant) => [variant, await readSource(variant)])),
)
const male = sources.male.document

const missingRuntimeAnimations = [...runtimeAnimationNames].filter(
  (name) => !male.animations.some((animation) => animation.name === name),
)
if (missingRuntimeAnimations.length) {
  throw new Error(`Casual male source is missing runtime animations: ${missingRuntimeAnimations.join(', ')}`)
}

if (!animationsOnly) {
  const female = sources.female.document
  if (JSON.stringify(male.skins[0].joints) !== JSON.stringify(female.skins[0].joints)) {
    throw new Error('Player variants do not share the same rig joints')
  }
  assertSameBindPose(male, sources.male.buffers, female, sources.female.buffers)

  for (const variant of variants) {
    const { document, buffers } = sources[variant]
    applyCharacterPalette(document)
    await writeFile(path.join(outputDir, `player-${variant}.glb`), makeGlb(document, buffers, 'mesh'))
  }
}

const animationsOutput = path.join(outputDir, 'player-animations.glb')
await writeFile(animationsOutput, makeGlb(male, sources.male.buffers, 'animations'))
