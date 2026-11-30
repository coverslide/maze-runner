import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import type { TestTerrain } from '../../arenas/terrain'
import { disposeObject3D, groundHeightAt } from './geometry'

describe('groundHeightAt', () => {
  it('uses terrain height when available', () => {
    const terrain = { heightAt: (x: number, z: number) => x + z } as TestTerrain
    expect(groundHeightAt(terrain, 2, 3)).toBe(5)
  })

  it('falls back when terrain is absent', () => {
    expect(groundHeightAt(undefined, 2, 3, 7)).toBe(7)
  })
})

describe('disposeObject3D', () => {
  it('disposes mesh geometry and all materials', () => {
    const group = new THREE.Group()
    const geometry = new THREE.BufferGeometry()
    const meshMaterial = new THREE.MeshBasicMaterial()
    const spriteMaterial = new THREE.SpriteMaterial()
    const mesh = new THREE.Mesh(geometry, meshMaterial)
    const sprite = new THREE.Sprite(spriteMaterial)
    group.add(mesh, sprite)

    const geometrySpy = vi.spyOn(geometry, 'dispose')
    const meshMaterialSpy = vi.spyOn(meshMaterial, 'dispose')
    const spriteMaterialSpy = vi.spyOn(spriteMaterial, 'dispose')

    disposeObject3D(group)

    expect(geometrySpy).toHaveBeenCalledOnce()
    expect(meshMaterialSpy).toHaveBeenCalledOnce()
    expect(spriteMaterialSpy).toHaveBeenCalledOnce()
  })

  it('can preserve shared geometry while still disposing materials', () => {
    const group = new THREE.Group()
    const geometry = new THREE.BufferGeometry()
    const material = new THREE.MeshBasicMaterial()
    group.add(new THREE.Mesh(geometry, material))

    const geometrySpy = vi.spyOn(geometry, 'dispose')
    const materialSpy = vi.spyOn(material, 'dispose')

    disposeObject3D(group, false)

    expect(geometrySpy).not.toHaveBeenCalled()
    expect(materialSpy).toHaveBeenCalledOnce()
  })
})
