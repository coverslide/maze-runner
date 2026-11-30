import * as THREE from 'three'

let particleTexture: THREE.Texture | undefined
let focusTexture: THREE.Texture | undefined

/** Soft radial sprite used for particles, glows, embers and pickup halos. */
export function getParticleTexture() {
  if (particleTexture) {
    return particleTexture
  }

  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 32
  const ctx = canvas.getContext('2d')

  if (ctx) {
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(0.45, 'rgba(255, 255, 255, 0.85)')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 32, 32)
  }

  particleTexture = new THREE.CanvasTexture(canvas)
  particleTexture.colorSpace = THREE.SRGBColorSpace
  return particleTexture
}

/** Ring marker drawn over a focused enemy. */
export function getFocusTexture() {
  if (focusTexture) {
    return focusTexture
  }

  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')

  if (ctx) {
    ctx.beginPath()
    ctx.arc(32, 32, 18, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(8, 12, 18, 0.9)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(32, 32, 12, 0, Math.PI * 2)
    ctx.fillStyle = '#ffd166'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(28, 27, 4, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
    ctx.fill()
  }

  focusTexture = new THREE.CanvasTexture(canvas)
  focusTexture.colorSpace = THREE.SRGBColorSpace
  return focusTexture
}
