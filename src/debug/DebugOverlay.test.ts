import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { DebugOverlay } from './DebugOverlay'

describe('DebugOverlay', () => {
  it('does not build geometry while disabled', () => {
    const scene = new THREE.Scene()
    const overlay = new DebugOverlay(scene)

    overlay.begin()
    overlay.box(0, 0, 0, 1, 1, 1)
    overlay.commit()

    expect(scene.children).toHaveLength(0)
  })

  it('builds visible line sets and hides colours that disappear', () => {
    const scene = new THREE.Scene()
    const overlay = new DebugOverlay(scene)
    overlay.setEnabled(true)

    overlay.begin()
    overlay.box(0, 0, 0, 1, 1, 1, '#ff0000')
    overlay.commit()

    const red = scene.children[0] as THREE.LineSegments
    expect(red).toBeInstanceOf(THREE.LineSegments)
    expect(red.visible).toBe(true)
    expect(red.geometry.getAttribute('position').count).toBe(24)

    overlay.begin()
    overlay.line(0, 0, 0, 1, 1, 1, '#00ff00')
    overlay.commit()

    const green = scene.children[1] as THREE.LineSegments
    expect(red.visible).toBe(false)
    expect(green.visible).toBe(true)
    expect(green.geometry.getAttribute('position').count).toBe(2)
  })

  it('hides and disposes its line sets', () => {
    const scene = new THREE.Scene()
    const overlay = new DebugOverlay(scene)
    overlay.setEnabled(true)

    overlay.begin()
    overlay.cylinder(0, 0, 1, 2, 0, '#ffffff', 8)
    overlay.commit()

    expect(scene.children).toHaveLength(1)

    overlay.setEnabled(false)
    expect(scene.children[0]?.visible).toBe(false)

    overlay.dispose()
    expect(scene.children).toHaveLength(0)
  })
})
