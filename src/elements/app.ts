import CustomElement from '@coverslide/customelement'
import * as Phaser from 'phaser'
import { Canvas, enable3d } from '@enable3d/phaser-extension'
import type { GameScene3D } from '../scenes/GameScene3D'
import { MazeMenuScene, MazeRunScene } from '../scenes/MazeScene'
import { setLoadingProgress, showLoadingError } from '../ui/loading'

let game: Phaser.Game | undefined
let disposed = false
let resizeObserver: ResizeObserver | undefined
let resizeWatchFrame = 0
let resizeWatchUntil = 0
let lastViewportWidth = 0
let lastViewportHeight = 0
let lastPixelRatio = 0

const BOOT_SCREEN_ID = 'boot-screen'

/** Fades out the inline pre-bundle splash once the app can paint its own. */
const dismissBootScreen = () => {
  const bootScreen = document.getElementById(BOOT_SCREEN_ID)

  if (!bootScreen) {
    return
  }

  bootScreen.classList.add('is-hidden')
  window.setTimeout(() => bootScreen.remove(), 260)
}

const measureViewport = () => {
  const parent = document.getElementById('scene')
  const rect = parent?.getBoundingClientRect()
  const mobile = window.matchMedia?.('(pointer: coarse)').matches === true

  return {
    width: Math.max(1, rect?.width || window.innerWidth),
    height: Math.max(1, rect?.height || window.innerHeight),
    dpr: Math.max(1, Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2)),
  }
}

const resizeScenes = () => {
  if (!game) {
    return
  }

  const { width, height, dpr } = measureViewport()
  lastViewportWidth = width
  lastViewportHeight = height
  lastPixelRatio = dpr
  game.scale.resize(width, height)
  game.scene.getScenes(true).forEach((scene) => {
    const scene3D = scene as GameScene3D
    if (!scene3D.third) return
    scene3D.third.renderer.setPixelRatio(dpr)
    scene3D.setSize(width, height)
  })
}

/**
 * Reflow can finish a frame or several frames after the resize event. Watch the
 * real element size for one second and run the same full recalculation whenever
 * it changes again.
 */
const watchResize = () => {
  if (!game) {
    return
  }

  const now = performance.now()
  const { width, height, dpr } = measureViewport()

  if (width !== lastViewportWidth || height !== lastViewportHeight || dpr !== lastPixelRatio) {
    resizeScenes()
    resizeWatchUntil = now + 1000
  }

  if (now < resizeWatchUntil) {
    resizeWatchFrame = requestAnimationFrame(watchResize)
  }
}

const onResize = () => {
  cancelAnimationFrame(resizeWatchFrame)
  resizeScenes()
  resizeWatchUntil = performance.now() + 1000
  resizeWatchFrame = requestAnimationFrame(watchResize)
}

const preventDefault = (event: Event) => event.preventDefault()

const onWheel = (event: WheelEvent) => {
  // Ctrl/Cmd + wheel is browser zoom; keep it out of the game viewport.
  if (event.ctrlKey || event.metaKey) {
    event.preventDefault()
  }
}

const onKeyDown = (event: KeyboardEvent) => {
  if ((event.ctrlKey || event.metaKey) && ['+', '-', '=', '0'].includes(event.key)) {
    event.preventDefault()
  }
}

const mount = () => {
  // The inline boot screen covered the bundle download. Hand off to the
  // in-app bar while physics and the first menu models load.
  setLoadingProgress(0.05, 'Preparing the maze…')
  dismissBootScreen()

  // Maze Runner does not use rigid-body physics, so start enable3d directly
  // without downloading or initializing Ammo.
  enable3d(() => {
    if (disposed) {
      return
    }

    try {
      setLoadingProgress(0.3, 'Loading Maze Runner…')
      const { width, height } = measureViewport()
      game = new Phaser.Game({
        type: Phaser.WEBGL,
        parent: 'scene',
        width,
        height,
        transparent: true,
        scale: { mode: Phaser.Scale.RESIZE, width, height },
        scene: [MazeMenuScene, MazeRunScene],
        ...Canvas({ parent: 'scene', antialias: false }),
      })
      resizeScenes()
      setLoadingProgress(0.4, 'Building the maze…')

      window.addEventListener('resize', onResize)
      window.addEventListener('orientationchange', onResize)
      window.visualViewport?.addEventListener('resize', onResize)
      document.addEventListener('fullscreenchange', onResize)

      // Catch container changes that do not emit a window resize (fullscreen,
      // mobile browser chrome, CSS-driven layout changes).
      const parent = document.getElementById('scene')

      if (parent && typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(onResize)
        resizeObserver.observe(parent)
      }

      // Disable browser pinch zoom and zoom shortcuts.
      document.addEventListener('gesturestart', preventDefault, { passive: false })
      document.addEventListener('gesturechange', preventDefault, { passive: false })
      document.addEventListener('gestureend', preventDefault, { passive: false })
      window.addEventListener('wheel', onWheel, { passive: false })
      window.addEventListener('keydown', onKeyDown)
    } catch (error) {
      showLoadingError(error)
    }
  })
}

const unmount = () => {
  disposed = true
  cancelAnimationFrame(resizeWatchFrame)

  window.removeEventListener('resize', onResize)
  window.removeEventListener('orientationchange', onResize)
  window.visualViewport?.removeEventListener('resize', onResize)
  document.removeEventListener('fullscreenchange', onResize)
  document.removeEventListener('gesturestart', preventDefault)
  document.removeEventListener('gesturechange', preventDefault)
  document.removeEventListener('gestureend', preventDefault)
  window.removeEventListener('wheel', onWheel)
  window.removeEventListener('keydown', onKeyDown)
  resizeObserver?.disconnect()

  game?.destroy(true)
  game = undefined
  document.getElementById('enable3d-three-canvas')?.remove()
  document.getElementById('enable3d-phaser-canvas')?.remove()
}

class MazeRunnerApp extends CustomElement {
  static localName = 'maze-runner-app'
  static template = `
<main class="scene-shell">
    <div id="scene" class="scene-container" aria-label="Maze Runner 3D game view"></div>
    <div id="loading-screen" class="loading-screen" aria-hidden="true" role="status">
      <div class="loading-screen__panel">
        <strong class="loading-screen__title">MAZE RUNNER</strong>
        <span id="loading-screen-label" class="loading-screen__label">Preparing the maze...</span>
        <span
          id="loading-screen-bar"
          class="loading-screen__bar"
          role="progressbar"
          aria-label="Loading progress"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <span id="loading-screen-fill" class="loading-screen__fill"></span>
        </span>
        <p id="loading-screen-error" class="loading-screen__error" hidden></p>
        <button id="loading-screen-retry" class="loading-screen__retry" type="button" hidden>Reload</button>
      </div>
    </div>
</main>
  `

  private initialized = false

  connectedCallback(): void {
    if (this.initialized) {
      return
    }

    this.initialized = true
    super.connectedCallback()
    mount()
  }

  disconnectedCallback(): void {
    unmount()
  }
}

CustomElement.registerElements([MazeRunnerApp])

export default MazeRunnerApp
