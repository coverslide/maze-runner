import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { segmentIntersectsSolid, XRayOverlay } from './xray'

describe('x-ray occlusion sampling', () => {
  it('detects a solid wall between the camera and a target', () => {
    const blocked = segmentIntersectsSolid(
      { x: 0, y: 0, z: 0 },
      { x: 10, y: 0, z: 0 },
      ({ x }) => Math.abs(x - 5) - 0.5,
    )
    expect(blocked).toBe(true)
  })

  it('does not mark an open line as occluded', () => {
    const blocked = segmentIntersectsSolid({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, () => 1)
    expect(blocked).toBe(false)
  })

  it('uses a depth-independent ghost material only while occluded', () => {
    const original = new THREE.MeshStandardMaterial({ color: 0xffffff })
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), original)
    const overlay = new XRayOverlay(mesh, 0x49e9ff)

    overlay.setVisible(true)
    expect(mesh.material).not.toBe(original)
    const ghostMaterial = mesh.material as unknown as THREE.MeshBasicMaterial
    expect(ghostMaterial.depthTest).toBe(false)
    expect(ghostMaterial.depthWrite).toBe(false)

    overlay.setVisible(false)
    expect(mesh.material).toBe(original)
    overlay.dispose()
    mesh.geometry.dispose()
    original.dispose()
  })
})
